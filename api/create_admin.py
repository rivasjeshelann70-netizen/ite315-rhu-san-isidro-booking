"""Create an administrator using an interactive prompt; no default password is seeded."""

from __future__ import annotations

import getpass
import os

from argon2 import PasswordHasher
from sqlalchemy import create_engine, text

from dotenv import load_dotenv

load_dotenv()
url = os.getenv("DATABASE_URL")
if not url:
    raise SystemExit("Set DATABASE_URL in api/.env first.")

username = input("Administrator username: ").strip().lower()
full_name = input("Administrator full name: ").strip()
password = getpass.getpass("Password (12+ characters): ")
confirmation = getpass.getpass("Confirm password: ")
if len(username) < 3 or not full_name:
    raise SystemExit("Username must have at least 3 characters and full name cannot be blank.")
if len(password) < 12 or password != confirmation:
    raise SystemExit("Password must be at least 12 characters and both entries must match.")

engine = create_engine(url, pool_pre_ping=True)
password_hash = PasswordHasher().hash(password)
try:
    with engine.begin() as connection:
        connection.execute(
            text(
                "INSERT INTO admin_users (username, password_hash, full_name, role) "
                "VALUES (:username, :password_hash, :full_name, 'Head Rural Health Midwife')"
            ),
            {"username": username, "password_hash": password_hash, "full_name": full_name},
        )
except Exception as exc:
    raise SystemExit(f"Could not create administrator; username may already exist. ({type(exc).__name__})") from exc
finally:
    engine.dispose()
print(f"Created administrator '{username}'. Store the password securely.")
