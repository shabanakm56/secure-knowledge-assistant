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
    expires = datetime.now(timezone.utc) + timedelta(hours=1)
    token = jwt.encode({"sub": str(user[0]), "exp": expires}, JWT_SECRET, algorithm="HS256")
    return {"access_token": token, "token_type": "bearer"}


def get_current_user(token: str = Depends(oauth2_scheme)):
    try:
        user_id = int(jwt.decode(token, JWT_SECRET, algorithms=["HS256"])["sub"])
    except (jwt.InvalidTokenError, KeyError, ValueError):
        raise HTTPException(401, "Invalid or expired token")
    with get_connection() as conn:
        user = conn.execute(
            "SELECT id, email, role, name, department FROM users WHERE id = %s", (user_id,)
        ).fetchone()
    if user is None:
        raise HTTPException(401, "User not found")
    return dict(zip(("id", "email", "role", "name", "department"), user))


def require_admin(user: dict = Depends(get_current_user)):
    if user["role"] != "admin":
        raise HTTPException(403, "Admins only")
    return user


@router.get("/me")
def me(user: dict = Depends(get_current_user)):
    return user
