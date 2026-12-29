import hashlib
import os
import time
from datetime import datetime, timedelta, timezone

import jwt
from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from psycopg.errors import UniqueViolation
from pwdlib import PasswordHash
from pydantic import BaseModel, EmailStr, Field

from app.db import get_connection

router = APIRouter(prefix="/auth", tags=["auth"])
hasher = PasswordHash.recommended()
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="auth/login")
JWT_SECRET = os.environ["JWT_SECRET"]
MAX_ATTEMPTS = 5  # wrong passwords allowed for one email...
WAIT_SECONDS = 5 * 60  # ...in this many seconds
recent_attempts: dict[str, list[float]] = {}


def record_attempt(email: str):
    """Slows down password guessing. Resets when the server restarts."""
    now = time.monotonic()
    if len(recent_attempts) > 10_000:
        recent_attempts.clear()
    attempts = [t for t in recent_attempts.get(email, []) if now - t < WAIT_SECONDS]
    recent_attempts[email] = attempts
    if len(attempts) >= MAX_ATTEMPTS:
        raise HTTPException(429, "Too many wrong passwords, try again in 5 minutes")
    attempts.append(now)


class RegisterRequest(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class PasswordChange(BaseModel):
    current_password: str = Field(max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


class AccountDelete(BaseModel):
    password: str = Field(max_length=128)


def fingerprint(password_hash: str) -> str:
    """Goes in each token, so changing a password logs out older logins."""
    return hashlib.sha256(password_hash.encode()).hexdigest()[:16]


def make_token(user_id: int, password_hash: str) -> dict:
    expires = datetime.now(timezone.utc) + timedelta(hours=1)
    claims = {"sub": str(user_id), "exp": expires, "pwd": fingerprint(password_hash)}
    token = jwt.encode(claims, JWT_SECRET, algorithm="HS256")
    return {"access_token": token, "token_type": "bearer"}


@router.post("/register", status_code=201)
def register(data: RegisterRequest):
    try:
        with get_connection() as conn:
            conn.execute(
                "INSERT INTO users (name, email, password_hash, role) "
                "VALUES (%s, %s, %s, 'student')",
                (data.name.strip(), data.email.lower(), hasher.hash(data.password)),
            )
    except UniqueViolation:
        raise HTTPException(409, "Email already registered")
    return {"message": "Account created"}


@router.post("/login")
def login(form: OAuth2PasswordRequestForm = Depends()):
    email = form.username.lower()
    record_attempt(email)
    with get_connection() as conn:
        user = conn.execute(
            "SELECT id, password_hash FROM users WHERE email = %s",
            (email,),
        ).fetchone()
    if user is None or not hasher.verify(form.password, user[1]):
        raise HTTPException(401, "Wrong email or password")
    recent_attempts.pop(email, None)
    return make_token(user[0], user[1])


def get_current_user(token: str = Depends(oauth2_scheme)):
    try:
        claims = jwt.decode(token, JWT_SECRET, algorithms=["HS256"])
        user_id, token_fingerprint = int(claims["sub"]), claims["pwd"]
    except (jwt.InvalidTokenError, KeyError, ValueError):
        raise HTTPException(401, "Invalid or expired token")
    with get_connection() as conn:
        user = conn.execute(
            "SELECT id, email, role, name, department, password_hash FROM users WHERE id = %s",
            (user_id,),
        ).fetchone()
    if user is None:
        raise HTTPException(401, "User not found")
    if fingerprint(user[5]) != token_fingerprint:
        raise HTTPException(401, "Password changed, log in again")
    return dict(zip(("id", "email", "role", "name", "department"), user))


def require_admin(user: dict = Depends(get_current_user)):
    if user["role"] != "admin":
        raise HTTPException(403, "Admins only")
    return user


@router.get("/me")
def me(user: dict = Depends(get_current_user)):
    return user


def check_password(user: dict, password: str):
    """Asks for the password again before a sensitive change."""
    record_attempt(user["email"])
    with get_connection() as conn:
        row = conn.execute(
            "SELECT password_hash FROM users WHERE id = %s", (user["id"],)
        ).fetchone()
    # 400, not 401: the person is logged in, only this password is wrong.
    if row is None or not hasher.verify(password, row[0]):
        raise HTTPException(400, "Your current password is wrong")
    recent_attempts.pop(user["email"], None)


def save_password(user_id: int, password: str) -> str | None:
    """Returns the new hash, or None if the user doesn't exist."""
    password_hash = hasher.hash(password)
    with get_connection() as conn:
        changed = conn.execute(
            "UPDATE users SET password_hash = %s WHERE id = %s", (password_hash, user_id)
        ).rowcount
    return password_hash if changed else None


@router.post("/password")
def change_password(data: PasswordChange, user: dict = Depends(get_current_user)):
    check_password(user, data.current_password)
    password_hash = save_password(user["id"], data.new_password)
    if password_hash is None:
        raise HTTPException(404, "User not found")
    return make_token(user["id"], password_hash)


@router.post("/delete-account", status_code=204)
def delete_account(data: AccountDelete, user: dict = Depends(get_current_user)):
    # This way there is always at least one admin left.
    if user["role"] == "admin":
        raise HTTPException(400, "Administrators can't delete their own account")
    check_password(user, data.password)
    remove_user(user["id"])


def remove_user(user_id: int) -> bool:
    with get_connection() as conn:
        # Documents stay when the person who uploaded them is deleted.
        conn.execute("UPDATE documents SET uploaded_by = NULL WHERE uploaded_by = %s", (user_id,))
        return conn.execute("DELETE FROM users WHERE id = %s", (user_id,)).rowcount > 0
