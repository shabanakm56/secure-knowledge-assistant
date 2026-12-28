"""Changes a user's password.

Run from the backend folder:  python set_password.py admin@example.com
"""

import sys
from getpass import getpass

from app.auth import hasher
from app.db import get_connection

if len(sys.argv) != 2:
    sys.exit("Usage: python set_password.py EMAIL")
email = sys.argv[1].lower()

password = getpass("New password (nothing shows while you type): ")
if len(password) < 12:
    sys.exit("Stopped: use at least 12 characters.")
if getpass("Type it again: ") != password:
    sys.exit("Stopped: the passwords don't match.")

with get_connection() as conn:
    changed = conn.execute(
        "UPDATE users SET password_hash = %s WHERE email = %s",
        (hasher.hash(password), email),
    ).rowcount
print("Password changed." if changed else f"No user found with email {email}.")
