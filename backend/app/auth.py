import os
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


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


@router.post("/register", status_code=201)
def register(data: RegisterRequest):
    try:
        with get_connection() as conn:
            conn.execute(
                "INSERT INTO users (email, password_hash, role) VALUES (%s, %s, 'student')",
                (data.email.lower(), hasher.hash(data.password)),
            )
    except UniqueViolation:
        raise HTTPException(409, "Email already registered")
    return {"message": "Account created"}


@router.post("/login")
def login(form: OAuth2PasswordRequestForm = Depends()):
    with get_connection() as conn:
        user = conn.execute(
            "SELECT id, password_hash FROM users WHERE email = %s",
            (form.username.lower(),),
        ).fetchone()
    if user is None or not hasher.verify(form.password, user[1]):
        raise HTTPException(401, "Wrong email or password")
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
            "SELECT id, email, role FROM users WHERE id = %s", (user_id,)
        ).fetchone()
    if user is None:
        raise HTTPException(401, "User not found")
    return {"id": user[0], "email": user[1], "role": user[2]}


@router.get("/me")
def me(user: dict = Depends(get_current_user)):
    return user