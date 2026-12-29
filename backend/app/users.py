import secrets
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, field_validator

from app.access import DEPARTMENTS
from app.auth import (
    get_current_user,
    recent_attempts,
    remove_user,
    require_admin,
    save_password,
)
from app.db import get_connection

router = APIRouter(tags=["people"])


class UserUpdate(BaseModel):
    role: Literal["student", "staff", "admin"]
    department: str | None

    @field_validator("department")
    @classmethod
    def known_department(cls, value):
        if value is not None and value not in DEPARTMENTS:
            raise ValueError("Unknown department")
        return value


@router.get("/departments")
def list_departments(user: dict = Depends(get_current_user)):
    return DEPARTMENTS


@router.get("/users")
def list_users(user: dict = Depends(require_admin)):
    with get_connection() as conn:
        rows = conn.execute(
            "SELECT id, name, email, role, department FROM users ORDER BY id"
        ).fetchall()
    keys = ("id", "name", "email", "role", "department")
    return [dict(zip(keys, row)) for row in rows]


@router.patch("/users/{user_id}", status_code=204)
def update_user(user_id: int, data: UserUpdate, user: dict = Depends(require_admin)):
    # Stops an admin locking themselves out by mistake.
    if user_id == user["id"] and data.role != "admin":
        raise HTTPException(400, "You can't remove your own admin role")
    with get_connection() as conn:
        changed = conn.execute(
            "UPDATE users SET role = %s, department = %s WHERE id = %s",
            (data.role, data.department, user_id),
        ).rowcount
    if not changed:
        raise HTTPException(404, "Person not found")


@router.post("/users/{user_id}/reset-password")
def reset_password(user_id: int, user: dict = Depends(require_admin)):
    """Sets a random temporary password and shows it to the admin once."""
    if user_id == user["id"]:
        raise HTTPException(400, "Change your own password in Account settings")
    temporary = secrets.token_urlsafe(9)
    if save_password(user_id, temporary) is None:
        raise HTTPException(404, "Person not found")
    with get_connection() as conn:
        row = conn.execute("SELECT email FROM users WHERE id = %s", (user_id,)).fetchone()
    if row:
        recent_attempts.pop(row[0], None)  # ends any wrong-password wait
    return {"temporary_password": temporary}


@router.delete("/users/{user_id}", status_code=204)
def delete_user(user_id: int, user: dict = Depends(require_admin)):
    if user_id == user["id"]:
        raise HTTPException(400, "You can't delete your own account")
    if not remove_user(user_id):
        raise HTTPException(404, "Person not found")
