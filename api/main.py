"""FastAPI service for the RHU San Isidro web application."""

from __future__ import annotations

import os
import secrets
from pathlib import Path
from calendar import monthrange
from datetime import date, datetime, timedelta, timezone
from typing import Annotated, Any

from fastapi import Body, Depends, FastAPI, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from dotenv import load_dotenv
from jose import JWTError, jwt
import bcrypt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine
from fastapi.responses import Response

load_dotenv(Path(__file__).with_name(".env"))

DATABASE_URL = os.getenv("DATABASE_URL", "")
SECRET_KEY = os.getenv("SECRET_KEY", "")
JWT_ALGORITHM = "HS256"
TOKEN_EXPIRE_HOURS = 12

if not DATABASE_URL.startswith("mysql+pymysql://"):
    raise RuntimeError("Set a MySQL PyMySQL DATABASE_URL in api/.env before importing the FastAPI service.")
engine: Engine = create_engine(DATABASE_URL, pool_pre_ping=True, pool_recycle=1800)
bearer_scheme = HTTPBearer(auto_error=False)
password_hasher = PasswordHasher()


def _hash_password(password: str) -> str:
    return password_hasher.hash(password)


def _verify_password(password: str, stored_hash: str) -> bool:
    if stored_hash.startswith("$argon2"):
        try:
            return password_hasher.verify(stored_hash, password)
        except (VerificationError, InvalidHashError):
            return False
    if stored_hash.startswith(("$2a$", "$2b$", "$2y$")):
        try:
            return bcrypt.checkpw(password.encode("utf-8"), stored_hash.encode("utf-8"))
        except ValueError:
            return False
    return False

app = FastAPI(title="RHU San Isidro API", version="1.0.0")


@app.on_event("startup")
def validate_security_configuration() -> None:
    if len(SECRET_KEY) < 32 or SECRET_KEY.startswith("replace-"):
        raise RuntimeError("Set a random SECRET_KEY of at least 32 characters in api/.env before starting FastAPI.")


allowed_origins = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
    ).split(",")
    if origin.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)


class Credentials(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class AdminCredentials(BaseModel):
    username: str = Field(min_length=1, max_length=100)
    password: str = Field(min_length=8, max_length=128)


class SignupRequest(Credentials):
    first_name: str = Field(min_length=1, max_length=100)
    last_name: str = Field(min_length=1, max_length=100)


class BookingRequest(BaseModel):
    first_name: str = Field(min_length=1, max_length=100)
    last_name: str = Field(min_length=1, max_length=100)
    email: EmailStr
    phone: str = Field(min_length=1, max_length=30)
    appointment_type: str = Field(min_length=1, max_length=100)
    appointment_date: date
    time_slot: str
    notes: str = Field(default="", max_length=5000)


class ContactRequest(BaseModel):
    full_name: str = Field(min_length=1, max_length=150)
    email: EmailStr
    phone: str = Field(default="", max_length=30)
    subject: str = Field(min_length=1, max_length=150)
    message: str = Field(min_length=10, max_length=10000)


class BookingStatusRequest(BaseModel):
    status: str = Field(pattern="^(Pending|Confirmed|Completed|Cancelled)$")


class ContactStatusRequest(BaseModel):
    status: str = Field(pattern="^(Unread|Resolved)$")


class SlotRequest(BaseModel):
    slot_date: date
    morning_slots: int = Field(ge=0, le=500)
    afternoon_slots: int = Field(ge=0, le=500)
    schedule_status: str = Field(default="Open", pattern="^(Open|Full|Closed)$")
    assigned_nurse: str | None = Field(default=None, max_length=255)


class NurseRequest(BaseModel):
    nurse_name: str = Field(min_length=2, max_length=255)
    is_active: bool = True


class RestoreRequest(BaseModel):
    confirm_replace: bool
    backup: dict[str, Any]


class ResourceRequest(BaseModel):
    title: str = Field(min_length=2, max_length=180)
    description: str = Field(min_length=2, max_length=5000)
    content: str = Field(min_length=2, max_length=20000)
    category: str = Field(default="General", min_length=2, max_length=100)
    is_published: bool = True


class TipRequest(BaseModel):
    title: str = Field(min_length=2, max_length=120)
    content: str = Field(min_length=2, max_length=5000)
    is_active: bool = True


class ImmunizationRequest(BaseModel):
    vaccine: str = Field(min_length=2, max_length=150)
    recommended_week: str = Field(min_length=2, max_length=120)
    purpose: str = Field(min_length=2, max_length=5000)
    is_active: bool = True


class FAQRequest(BaseModel):
    question: str = Field(min_length=3, max_length=255)
    answer: str = Field(min_length=2, max_length=10000)
    is_published: bool = True
    sort_order: int = Field(default=0, ge=0, le=10000)


class ClinicSettingsRequest(BaseModel):
    hotline: str = Field(max_length=50)
    emergency: str = Field(max_length=50)
    email: EmailStr
    address: str = Field(max_length=255)
    hours: str = Field(max_length=255)


class AdminPasswordRequest(BaseModel):
    current_password: str = Field(min_length=8, max_length=128)
    new_password: str = Field(min_length=12, max_length=128)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: dict[str, Any]


class BookingResponse(BaseModel):
    ok: bool = True
    message: str
    booking_id: int


def _token_for(subject: str, role: str, extra: dict[str, Any] | None = None) -> str:
    now = datetime.now(timezone.utc)
    claims: dict[str, Any] = {
        "sub": subject,
        "role": role,
        "iat": now,
        "exp": now + timedelta(hours=TOKEN_EXPIRE_HOURS),
    }
    if extra:
        claims.update(extra)
    return jwt.encode(claims, SECRET_KEY, algorithm=JWT_ALGORITHM)


def _claims(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
) -> dict[str, Any] | None:
    if credentials is None:
        return None
    try:
        return jwt.decode(credentials.credentials, SECRET_KEY, algorithms=[JWT_ALGORITHM])
    except JWTError as exc:
        raise HTTPException(status_code=401, detail="Invalid or expired access token.") from exc


def _current_user(claims: Annotated[dict[str, Any] | None, Depends(_claims)]) -> dict[str, Any]:
    if not claims or claims.get("role") != "user":
        raise HTTPException(status_code=401, detail="Sign in is required.")
    with engine.connect() as connection:
        exists = connection.execute(
            text("SELECT id FROM users WHERE id = :user_id"), {"user_id": int(claims["sub"])}
        ).first()
    if not exists:
        raise HTTPException(status_code=401, detail="Account is no longer active.")
    return claims


def _current_admin(claims: Annotated[dict[str, Any] | None, Depends(_claims)]) -> dict[str, Any]:
    if not claims:
        raise HTTPException(status_code=401, detail="Administrator sign-in is required.")
    if claims.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Administrator access is required.")
    with engine.connect() as connection:
        admin = connection.execute(
            text("SELECT id, role FROM admin_users WHERE id = :admin_id"),
            {"admin_id": int(claims["sub"])},
        ).mappings().first()
    if not admin:
        raise HTTPException(status_code=401, detail="Administrator account is no longer active.")
    claims["admin_role"] = admin["role"]
    return claims


def _current_admin_writer(
    admin: Annotated[dict[str, Any], Depends(_current_admin)],
) -> dict[str, Any]:
    role = str(admin.get("admin_role", "")).strip().lower()
    if role not in {"head rural health midwife", "administrator", "admin", "clinic administrator"}:
        raise HTTPException(status_code=403, detail="This administrator role cannot modify clinic records.")
    return admin


def _log_activity(connection: Any, action: str, details: str, user_id: int | None = None) -> None:
    actor_type = "admin" if user_id is None and action.startswith("admin_") else (
        "user" if user_id is not None else "guest"
    )
    connection.execute(
        text(
            "INSERT INTO activity_logs (user_id, actor_type, action, details, ip_address) "
            "VALUES (:user_id, :actor_type, :action, :details, NULL)"
        ),
        {
            "user_id": user_id,
            "actor_type": actor_type,
            "action": action,
            "details": details[:255],
        },
    )


@app.get("/api/health")
def health_check() -> dict[str, str]:
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
        return {"status": "ok", "database": "connected"}
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Database connection failed.") from exc


@app.post("/api/auth/signup", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def signup(payload: SignupRequest) -> dict[str, Any]:
    email = str(payload.email).lower()
    hashed = _hash_password(payload.password)
    try:
        with engine.begin() as connection:
            existing = connection.execute(
                text("SELECT id FROM users WHERE email = :email LIMIT 1"), {"email": email}
            ).mappings().first()
            if existing:
                raise HTTPException(status_code=409, detail="An account with this email already exists.")

            result = connection.execute(
                text(
                    "INSERT INTO users (first_name, last_name, email, password_hash) "
                    "VALUES (:first_name, :last_name, :email, :password_hash)"
                ),
                {
                    "first_name": payload.first_name.strip(),
                    "last_name": payload.last_name.strip(),
                    "email": email,
                    "password_hash": hashed,
                },
            )
            user_id = int(result.lastrowid)
            connection.execute(
                text(
                    "INSERT INTO patients "
                    "(user_id, patient_code, first_name, last_name, email, risk_status) "
                    "VALUES (:user_id, :patient_code, :first_name, :last_name, :email, 'Low Risk')"
                ),
                {
                    "user_id": user_id,
                    "patient_code": f"PT-{user_id:07d}",
                    "first_name": payload.first_name.strip(),
                    "last_name": payload.last_name.strip(),
                    "email": email,
                },
            )
            _log_activity(connection, "account_created", "New patient account created", user_id)
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail="Unable to create the account.") from exc

    user = {"id": user_id, "first_name": payload.first_name.strip(), "last_name": payload.last_name.strip(), "email": email}
    return {
        "access_token": _token_for(
            str(user_id), "user", {"email": email, "first_name": user["first_name"], "last_name": user["last_name"]}
        ),
        "user": user,
    }


@app.post("/api/auth/login", response_model=TokenResponse)
def login(payload: Credentials) -> dict[str, Any]:
    email = str(payload.email).lower()
    with engine.connect() as connection:
        user = connection.execute(
            text("SELECT id, first_name, last_name, email, password_hash FROM users WHERE email = :email LIMIT 1"),
            {"email": email},
        ).mappings().first()
    if not user or not _verify_password(payload.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password.")

    if not user["password_hash"].startswith("$argon2"):
        with engine.begin() as connection:
            connection.execute(
                text("UPDATE users SET password_hash = :password_hash WHERE id = :user_id"),
                {"password_hash": _hash_password(payload.password), "user_id": user["id"]},
            )

    user_data = {key: user[key] for key in ("id", "first_name", "last_name", "email")}
    with engine.begin() as connection:
        _log_activity(connection, "login", "User signed in", int(user["id"]))
    return {
        "access_token": _token_for(
            str(user["id"]), "user", {"email": email, "first_name": user["first_name"], "last_name": user["last_name"]}
        ),
        "user": user_data,
    }


@app.post("/api/auth/admin-login", response_model=TokenResponse)
def admin_login(payload: AdminCredentials) -> dict[str, Any]:
    username = payload.username.strip().lower()
    with engine.connect() as connection:
        admin = connection.execute(
            text(
                "SELECT id, username, full_name, role, password_hash "
                "FROM admin_users WHERE LOWER(username) = :username LIMIT 1"
            ),
            {"username": username},
        ).mappings().first()
    if not admin or not _verify_password(payload.password, admin["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid administrator credentials.")

    if not admin["password_hash"].startswith("$argon2"):
        with engine.begin() as connection:
            connection.execute(
                text("UPDATE admin_users SET password_hash = :password_hash WHERE id = :admin_id"),
                {"password_hash": _hash_password(payload.password), "admin_id": admin["id"]},
            )

    admin_data = {key: admin[key] for key in ("id", "username", "full_name", "role")}
    with engine.begin() as connection:
        _log_activity(connection, "admin_login", "Administrator signed in")
    return {
        "access_token": _token_for(str(admin["id"]), "admin", {"admin_role": admin["role"]}),
        "user": admin_data,
    }


@app.get("/api/resources")
def get_resources() -> dict[str, Any]:
    try:
        with engine.connect() as connection:
            resources = connection.execute(
                text(
                    "SELECT id, title, description, content, category, updated_at "
                    "FROM health_resources WHERE is_published = 1 ORDER BY id"
                )
            ).mappings().all()
            tips = connection.execute(
                text("SELECT id, title, content FROM health_tips WHERE is_active = 1 ORDER BY id")
            ).mappings().all()
            immunizations = connection.execute(
                text(
                    "SELECT id, vaccine, recommended_week, purpose FROM health_immunizations "
                    "WHERE is_active = 1 ORDER BY id"
                )
            ).mappings().all()
            faqs = connection.execute(
                text("SELECT id, question, answer FROM faqs WHERE is_published = 1 ORDER BY sort_order, id")
            ).mappings().all()
            settings = connection.execute(
                text("SELECT setting_key, setting_value FROM clinic_settings")
            ).mappings().all()
        return {
            "ok": True,
            "resources": [dict(row) for row in resources],
            "tips": [dict(row) for row in tips],
            "immunizations": [dict(row) for row in immunizations],
            "faqs": [dict(row) for row in faqs],
            "clinic_info": {row["setting_key"]: row["setting_value"] for row in settings},
        }
    except Exception as exc:
        raise HTTPException(status_code=500, detail="Unable to load health resources.") from exc


@app.get("/api/slots")
def get_slots(
    month: Annotated[int, Query(ge=1, le=12)],
    year: Annotated[int, Query(ge=2020, le=2100)],
) -> dict[str, Any]:
    start = date(year, month, 1)
    end = date(year, month, monthrange(year, month)[1])
    query = text(
        "SELECT s.slot_date, s.morning_slots AS morning_capacity, "
        "s.afternoon_slots AS afternoon_capacity, s.schedule_status, s.assigned_nurse, "
        "SUM(CASE WHEN a.time_slot LIKE 'Morning%' AND a.status IN ('Pending','Confirmed') "
        "THEN 1 ELSE 0 END) AS morning_booked, "
        "SUM(CASE WHEN a.time_slot LIKE 'Afternoon%' AND a.status IN ('Pending','Confirmed') "
        "THEN 1 ELSE 0 END) AS afternoon_booked "
        "FROM clinic_date_slots s LEFT JOIN appointments a ON a.appointment_date = s.slot_date "
        "WHERE s.slot_date BETWEEN :start AND :end GROUP BY s.id ORDER BY s.slot_date"
    )
    with engine.connect() as connection:
        rows = connection.execute(query, {"start": start, "end": end}).mappings().all()

    slots = []
    for row in rows:
        data = dict(row)
        morning_booked = int(data["morning_booked"] or 0)
        afternoon_booked = int(data["afternoon_booked"] or 0)
        closed = data["schedule_status"] in {"Closed", "Full"}
        data["morning_booked"] = morning_booked
        data["afternoon_booked"] = afternoon_booked
        data["morning_slots"] = 0 if closed else max(0, int(data["morning_capacity"]) - morning_booked)
        data["afternoon_slots"] = 0 if closed else max(0, int(data["afternoon_capacity"]) - afternoon_booked)
        slots.append(data)
    return {"ok": True, "slots": slots}


@app.post("/api/bookings", response_model=BookingResponse, status_code=status.HTTP_201_CREATED)
def create_booking(
    payload: BookingRequest,
    claims: Annotated[dict[str, Any], Depends(_current_user)],
) -> dict[str, Any]:
    if payload.appointment_date < date.today():
        raise HTTPException(status_code=422, detail="Choose today or a future appointment date.")
    allowed_slots = {"Morning (8:00 AM - 12:00 PM)", "Afternoon (1:00 PM - 4:00 PM)"}
    if payload.time_slot not in allowed_slots:
        raise HTTPException(status_code=422, detail="Choose a valid morning or afternoon time slot.")

    user_id = int(claims["sub"])
    email = str(payload.email).lower()
    if claims.get("email", "").lower() != email:
        raise HTTPException(status_code=403, detail="Booking contact email must match the signed-in account.")
    if (
        claims.get("first_name", "").casefold() != payload.first_name.strip().casefold()
        or claims.get("last_name", "").casefold() != payload.last_name.strip().casefold()
    ):
        raise HTTPException(status_code=403, detail="Booking name must match the signed-in account.")
    shift = "Morning" if payload.time_slot.startswith("Morning") else "Afternoon"

    try:
        with engine.begin() as connection:
            connection.execute(
                text(
                    "INSERT IGNORE INTO clinic_date_slots "
                    "(slot_date, morning_slots, afternoon_slots, schedule_status) "
                    "VALUES (:slot_date, 5, 5, 'Open')"
                ),
                {"slot_date": payload.appointment_date},
            )
            schedule = connection.execute(
                text(
                    "SELECT morning_slots, afternoon_slots, schedule_status "
                    "FROM clinic_date_slots WHERE slot_date = :slot_date FOR UPDATE"
                ),
                {"slot_date": payload.appointment_date},
            ).mappings().first()
            if schedule and schedule["schedule_status"] in {"Full", "Closed"}:
                raise HTTPException(status_code=409, detail="This date is no longer available.")

            booked = connection.execute(
                text(
                    "SELECT COUNT(*) FROM appointments WHERE appointment_date = :slot_date "
                    "AND time_slot LIKE :shift AND status IN ('Pending','Confirmed')"
                ),
                {"slot_date": payload.appointment_date, "shift": f"{shift}%"},
            ).scalar_one()
            capacity = (
                int(schedule["morning_slots"] if shift == "Morning" else schedule["afternoon_slots"])
                if schedule
                else 5
            )
            if capacity - int(booked) < 1:
                raise HTTPException(status_code=409, detail="That time slot is full.")

            duplicate = connection.execute(
                text(
                    "SELECT id FROM appointments WHERE email = :email AND appointment_date = :slot_date "
                    "AND time_slot = :time_slot AND status IN ('Pending','Confirmed') LIMIT 1"
                ),
                {"email": email, "slot_date": payload.appointment_date, "time_slot": payload.time_slot},
            ).first()
            if duplicate:
                raise HTTPException(status_code=409, detail="You already have a booking for this date and time.")

            patient = connection.execute(
                text("SELECT id FROM patients WHERE email = :email LIMIT 1"), {"email": email}
            ).mappings().first()
            patient_id = int(patient["id"]) if patient else None
            if patient_id and user_id:
                patient_owner = connection.execute(
                    text("SELECT user_id FROM patients WHERE id = :patient_id"), {"patient_id": patient_id}
                ).mappings().first()
                if patient_owner and patient_owner["user_id"] not in (None, user_id):
                    raise HTTPException(status_code=403, detail="This patient record belongs to another account.")
            if not patient_id:
                patient_code = f"PT-{datetime.now():%y%m%d%H%M%S}{secrets.randbelow(90) + 10}"
                patient_result = connection.execute(
                    text(
                        "INSERT INTO patients (user_id, patient_code, first_name, last_name, email, phone, risk_status) "
                        "VALUES (:user_id, :patient_code, :first_name, :last_name, :email, :phone, 'Low Risk')"
                    ),
                    {
                        "user_id": user_id,
                        "patient_code": patient_code,
                        "first_name": payload.first_name.strip(),
                        "last_name": payload.last_name.strip(),
                        "email": email,
                        "phone": payload.phone.strip(),
                    },
                )
                patient_id = int(patient_result.lastrowid)

            result = connection.execute(
                text(
                    "INSERT INTO appointments "
                    "(user_id, patient_id, first_name, last_name, email, phone, appointment_type, "
                    "appointment_date, time_slot, notes, status) "
                    "VALUES (:user_id, :patient_id, :first_name, :last_name, :email, :phone, :appointment_type, "
                    ":appointment_date, :time_slot, :notes, 'Pending')"
                ),
                {
                    "user_id": user_id,
                    "patient_id": patient_id,
                    "first_name": payload.first_name.strip(),
                    "last_name": payload.last_name.strip(),
                    "email": email,
                    "phone": payload.phone.strip(),
                    "appointment_type": payload.appointment_type.strip(),
                    "appointment_date": payload.appointment_date,
                    "time_slot": payload.time_slot,
                    "notes": payload.notes.strip() or None,
                },
            )
            booking_id = int(result.lastrowid)
            _log_activity(
                connection,
                "booking_created",
                f"New booking request BK-{payload.appointment_date.year}-{booking_id:03d}",
                user_id,
            )
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail="Unable to save appointment.") from exc

    return {"message": "Appointment request submitted successfully.", "booking_id": booking_id}


@app.post("/api/contact", status_code=status.HTTP_201_CREATED)
def create_contact_message(payload: ContactRequest) -> dict[str, Any]:
    try:
        with engine.begin() as connection:
            result = connection.execute(
                text(
                    "INSERT INTO messages (full_name, email, phone, subject, message, status) "
                    "VALUES (:full_name, :email, :phone, :subject, :message, 'Unread')"
                ),
                {
                    "full_name": payload.full_name.strip(),
                    "email": str(payload.email).lower(),
                    "phone": payload.phone.strip(),
                    "subject": payload.subject.strip(),
                    "message": payload.message.strip(),
                },
            )
            _log_activity(connection, "contact_message_sent", "New contact form inquiry")
        return {"ok": True, "message": "Message sent successfully.", "message_id": int(result.lastrowid)}
    except Exception as exc:
        raise HTTPException(status_code=500, detail="Unable to save the message.") from exc


@app.get("/api/bookings/mine")
def get_my_bookings(user: Annotated[dict[str, Any], Depends(_current_user)]) -> dict[str, Any]:
    with engine.connect() as connection:
        rows = connection.execute(
            text(
                "SELECT id, appointment_type, appointment_date, time_slot, notes, status, created_at "
                "FROM appointments WHERE user_id = :user_id ORDER BY appointment_date DESC, id DESC"
            ),
            {"user_id": int(user["sub"])},
        ).mappings().all()
    return {"ok": True, "bookings": [dict(row) for row in rows]}


@app.patch("/api/bookings/{booking_id}/cancel")
def cancel_my_booking(
    booking_id: int,
    user: Annotated[dict[str, Any], Depends(_current_user)],
) -> dict[str, Any]:
    with engine.begin() as connection:
        booking = connection.execute(
            text("SELECT status FROM appointments WHERE id = :id AND user_id = :user_id FOR UPDATE"),
            {"id": booking_id, "user_id": int(user["sub"])},
        ).mappings().first()
        if not booking:
            raise HTTPException(status_code=404, detail="Booking not found.")
        if booking["status"] not in {"Pending", "Confirmed"}:
            raise HTTPException(status_code=409, detail="This booking can no longer be cancelled online.")
        connection.execute(
            text("UPDATE appointments SET status = 'Cancelled' WHERE id = :id"), {"id": booking_id}
        )
        _log_activity(connection, "booking_cancelled", f"Patient cancelled booking #{booking_id}", int(user["sub"]))
    return {"ok": True, "message": "Booking cancelled."}


@app.get("/api/admin/overview")
def admin_overview(_: Annotated[dict[str, Any], Depends(_current_admin)]) -> dict[str, Any]:
    queries = {
        "appointments": "SELECT id, first_name, last_name, email, phone, appointment_type, appointment_date, time_slot, status, created_at FROM appointments ORDER BY appointment_date DESC, id DESC LIMIT 200",
        "patients": "SELECT id, patient_code, first_name, last_name, email, phone, gestational_weeks, risk_status FROM patients ORDER BY id DESC LIMIT 200",
        "messages": "SELECT id, full_name, email, phone, subject, message, status, created_at FROM messages ORDER BY id DESC LIMIT 200",
        "resources": "SELECT id, title, description, content, category, is_published, updated_at FROM health_resources ORDER BY id DESC",
        "tips": "SELECT id, title, content, is_active FROM health_tips ORDER BY id DESC",
        "immunizations": "SELECT id, vaccine, recommended_week, purpose, is_active FROM health_immunizations ORDER BY id DESC",
        "faqs": "SELECT id, question, answer, is_published, sort_order FROM faqs ORDER BY sort_order, id",
        "nurses": "SELECT id, nurse_name, is_active FROM clinic_nurses ORDER BY nurse_name",
        "slots": "SELECT id, slot_date, morning_slots AS morning_capacity, afternoon_slots AS afternoon_capacity, schedule_status, assigned_nurse FROM clinic_date_slots ORDER BY slot_date DESC LIMIT 300",
        "settings": "SELECT setting_key, setting_value FROM clinic_settings ORDER BY setting_key",
    }
    with engine.connect() as connection:
        data = {key: [dict(row) for row in connection.execute(text(query)).mappings().all()] for key, query in queries.items()}
        data["settings"] = {
            row["setting_key"]: row["setting_value"] for row in data["settings"]
        }
        data["stats"] = {
            "bookings_today": connection.execute(
                text("SELECT COUNT(*) FROM appointments WHERE appointment_date = CURDATE()")
            ).scalar_one(),
            "pending_approvals": connection.execute(
                text("SELECT COUNT(*) FROM appointments WHERE status = 'Pending'")
            ).scalar_one(),
            "patients": connection.execute(text("SELECT COUNT(*) FROM patients")).scalar_one(),
            "unread_inquiries": connection.execute(
                text("SELECT COUNT(*) FROM messages WHERE status = 'Unread'")
            ).scalar_one(),
        }
    return {"ok": True, **data}


@app.patch("/api/admin/bookings/{booking_id}/status")
def update_booking_status(
    booking_id: int,
    payload: BookingStatusRequest,
    admin: Annotated[dict[str, Any], Depends(_current_admin_writer)],
) -> dict[str, Any]:
    with engine.begin() as connection:
        booking = connection.execute(
            text("SELECT id, appointment_date, status FROM appointments WHERE id = :id FOR UPDATE"),
            {"id": booking_id},
        ).mappings().first()
        if not booking:
            raise HTTPException(status_code=404, detail="Booking not found.")
        if booking["status"] == "Cancelled" and payload.status in {"Confirmed", "Completed"}:
            raise HTTPException(status_code=409, detail="Cancelled bookings cannot be reopened.")
        connection.execute(
            text("UPDATE appointments SET status = :status WHERE id = :id"),
            {"status": payload.status, "id": booking_id},
        )
        _log_activity(connection, "admin_booking_status_changed", f"Booking #{booking_id} changed to {payload.status}")
    return {"ok": True, "id": booking_id, "status": payload.status}


@app.patch("/api/admin/inquiries/{inquiry_id}/status")
def update_inquiry_status(
    inquiry_id: int,
    payload: ContactStatusRequest,
    admin: Annotated[dict[str, Any], Depends(_current_admin_writer)],
) -> dict[str, Any]:
    with engine.begin() as connection:
        inquiry = connection.execute(
            text("SELECT id FROM messages WHERE id = :id"), {"id": inquiry_id}
        ).first()
        if not inquiry:
            raise HTTPException(status_code=404, detail="Inquiry not found.")
        connection.execute(
            text("UPDATE messages SET status = :status WHERE id = :id"),
            {"status": payload.status, "id": inquiry_id},
        )
        _log_activity(connection, "admin_inquiry_status_changed", f"Inquiry #{inquiry_id} changed to {payload.status}")
    return {"ok": True, "id": inquiry_id, "status": payload.status}


@app.delete("/api/admin/inquiries/{inquiry_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_inquiry(
    inquiry_id: int,
    _: Annotated[dict[str, Any], Depends(_current_admin_writer)],
) -> Response:
    with engine.begin() as connection:
        result = connection.execute(text("DELETE FROM messages WHERE id = :id"), {"id": inquiry_id})
        if result.rowcount == 0:
            raise HTTPException(status_code=404, detail="Inquiry not found.")
        _log_activity(connection, "admin_inquiry_deleted", f"Inquiry #{inquiry_id} deleted")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


def _cms_insert(table: str, values: dict[str, Any], admin: dict[str, Any]) -> int:
    columns = tuple(values)
    statement = text(
        f"INSERT INTO {table} ({', '.join(columns)}) "
        f"VALUES ({', '.join(':' + column for column in columns)})"
    )
    with engine.begin() as connection:
        result = connection.execute(statement, values)
        _log_activity(connection, "admin_cms_created", f"Created {table} record #{result.lastrowid}")
        return int(result.lastrowid)


def _cms_update(table: str, record_id: int, values: dict[str, Any]) -> None:
    assignments = ", ".join(f"{column} = :{column}" for column in values)
    with engine.begin() as connection:
        exists = connection.execute(
            text(f"SELECT id FROM {table} WHERE id = :id"), {"id": record_id}
        ).first()
        if not exists:
            raise HTTPException(status_code=404, detail="CMS record not found.")
        connection.execute(
            text(f"UPDATE {table} SET {assignments} WHERE id = :id"),
            {**values, "id": record_id},
        )
        _log_activity(connection, "admin_cms_updated", f"Updated {table} record #{record_id}")


def _cms_delete(table: str, record_id: int) -> None:
    with engine.begin() as connection:
        result = connection.execute(text(f"DELETE FROM {table} WHERE id = :id"), {"id": record_id})
        if result.rowcount == 0:
            raise HTTPException(status_code=404, detail="CMS record not found.")
        _log_activity(connection, "admin_cms_deleted", f"Deleted {table} record #{record_id}")


@app.post("/api/admin/resources", status_code=status.HTTP_201_CREATED)
def create_resource(payload: ResourceRequest, _: Annotated[dict[str, Any], Depends(_current_admin_writer)]) -> dict[str, Any]:
    record_id = _cms_insert("health_resources", payload.model_dump(), {})
    return {"ok": True, "id": record_id}


@app.put("/api/admin/resources/{record_id}")
def edit_resource(record_id: int, payload: ResourceRequest, _: Annotated[dict[str, Any], Depends(_current_admin_writer)]) -> dict[str, Any]:
    _cms_update("health_resources", record_id, payload.model_dump())
    return {"ok": True, "id": record_id}


@app.delete("/api/admin/resources/{record_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_resource(record_id: int, _: Annotated[dict[str, Any], Depends(_current_admin_writer)]) -> Response:
    _cms_delete("health_resources", record_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@app.post("/api/admin/tips", status_code=status.HTTP_201_CREATED)
def create_tip(payload: TipRequest, _: Annotated[dict[str, Any], Depends(_current_admin_writer)]) -> dict[str, Any]:
    return {"ok": True, "id": _cms_insert("health_tips", payload.model_dump(), {})}


@app.put("/api/admin/tips/{record_id}")
def edit_tip(record_id: int, payload: TipRequest, _: Annotated[dict[str, Any], Depends(_current_admin_writer)]) -> dict[str, Any]:
    _cms_update("health_tips", record_id, payload.model_dump())
    return {"ok": True, "id": record_id}


@app.delete("/api/admin/tips/{record_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_tip(record_id: int, _: Annotated[dict[str, Any], Depends(_current_admin_writer)]) -> Response:
    _cms_delete("health_tips", record_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@app.post("/api/admin/immunizations", status_code=status.HTTP_201_CREATED)
def create_immunization(payload: ImmunizationRequest, _: Annotated[dict[str, Any], Depends(_current_admin_writer)]) -> dict[str, Any]:
    return {"ok": True, "id": _cms_insert("health_immunizations", payload.model_dump(), {})}


@app.put("/api/admin/immunizations/{record_id}")
def edit_immunization(record_id: int, payload: ImmunizationRequest, _: Annotated[dict[str, Any], Depends(_current_admin_writer)]) -> dict[str, Any]:
    _cms_update("health_immunizations", record_id, payload.model_dump())
    return {"ok": True, "id": record_id}


@app.delete("/api/admin/immunizations/{record_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_immunization(record_id: int, _: Annotated[dict[str, Any], Depends(_current_admin_writer)]) -> Response:
    _cms_delete("health_immunizations", record_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@app.post("/api/admin/faqs", status_code=status.HTTP_201_CREATED)
def create_faq(payload: FAQRequest, _: Annotated[dict[str, Any], Depends(_current_admin_writer)]) -> dict[str, Any]:
    return {"ok": True, "id": _cms_insert("faqs", payload.model_dump(), {})}


@app.put("/api/admin/faqs/{record_id}")
def edit_faq(record_id: int, payload: FAQRequest, _: Annotated[dict[str, Any], Depends(_current_admin_writer)]) -> dict[str, Any]:
    _cms_update("faqs", record_id, payload.model_dump())
    return {"ok": True, "id": record_id}


@app.delete("/api/admin/faqs/{record_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_faq(record_id: int, _: Annotated[dict[str, Any], Depends(_current_admin_writer)]) -> Response:
    _cms_delete("faqs", record_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@app.put("/api/admin/slots")
def save_slot(payload: SlotRequest, _: Annotated[dict[str, Any], Depends(_current_admin_writer)]) -> dict[str, Any]:
    morning = 0 if payload.schedule_status in {"Closed", "Full"} else payload.morning_slots
    afternoon = 0 if payload.schedule_status in {"Closed", "Full"} else payload.afternoon_slots
    with engine.begin() as connection:
        connection.execute(
            text(
                "INSERT INTO clinic_date_slots "
                "(slot_date, morning_slots, afternoon_slots, schedule_status, assigned_nurse) "
                "VALUES (:slot_date, :morning, :afternoon, :schedule_status, :assigned_nurse) "
                "ON DUPLICATE KEY UPDATE morning_slots = VALUES(morning_slots), "
                "afternoon_slots = VALUES(afternoon_slots), schedule_status = VALUES(schedule_status), "
                "assigned_nurse = VALUES(assigned_nurse)"
            ),
            {
                "slot_date": payload.slot_date,
                "morning": morning,
                "afternoon": afternoon,
                "schedule_status": payload.schedule_status,
                "assigned_nurse": payload.assigned_nurse,
            },
        )
        _log_activity(connection, "admin_slot_saved", f"Saved schedule for {payload.slot_date}")
    return {"ok": True, "slot_date": payload.slot_date}


@app.post("/api/admin/nurses", status_code=status.HTTP_201_CREATED)
def create_nurse(payload: NurseRequest, _: Annotated[dict[str, Any], Depends(_current_admin_writer)]) -> dict[str, Any]:
    try:
        with engine.begin() as connection:
            result = connection.execute(
                text("INSERT INTO clinic_nurses (nurse_name, is_active) VALUES (:name, :active)"),
                {"name": payload.nurse_name.strip(), "active": payload.is_active},
            )
            _log_activity(connection, "admin_nurse_created", f"Created nurse #{result.lastrowid}")
            return {"ok": True, "id": int(result.lastrowid)}
    except Exception as exc:
        if "Duplicate" in str(exc):
            raise HTTPException(status_code=409, detail="That nurse already exists.") from exc
        raise


@app.put("/api/admin/clinic-settings")
def update_clinic_settings(
    payload: ClinicSettingsRequest,
    _: Annotated[dict[str, Any], Depends(_current_admin_writer)],
) -> dict[str, Any]:
    values = payload.model_dump()
    with engine.begin() as connection:
        for key, value in values.items():
            connection.execute(
                text(
                    "INSERT INTO clinic_settings (setting_key, setting_value) VALUES (:key, :value) "
                    "ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)"
                ),
                {"key": key, "value": str(value)},
            )
        _log_activity(connection, "admin_clinic_settings_updated", "Clinic information updated")
    return {"ok": True}


@app.post("/api/admin/password")
def change_admin_password(
    payload: AdminPasswordRequest,
    admin: Annotated[dict[str, Any], Depends(_current_admin_writer)],
) -> dict[str, Any]:
    admin_id = int(admin["sub"])
    with engine.begin() as connection:
        record = connection.execute(
            text("SELECT password_hash FROM admin_users WHERE id = :id FOR UPDATE"), {"id": admin_id}
        ).mappings().first()
        if not record or not _verify_password(payload.current_password, record["password_hash"]):
            raise HTTPException(status_code=401, detail="Current password is incorrect.")
        connection.execute(
            text("UPDATE admin_users SET password_hash = :password_hash WHERE id = :id"),
            {"password_hash": _hash_password(payload.new_password), "id": admin_id},
        )
        _log_activity(connection, "admin_password_changed", "Administrator password changed")
    return {"ok": True, "message": "Password changed. Sign in again to continue."}


@app.put("/api/admin/nurses/{nurse_id}")
def edit_nurse(nurse_id: int, payload: NurseRequest, _: Annotated[dict[str, Any], Depends(_current_admin_writer)]) -> dict[str, Any]:
    with engine.begin() as connection:
        result = connection.execute(
            text("UPDATE clinic_nurses SET nurse_name = :name, is_active = :active WHERE id = :id"),
            {"name": payload.nurse_name.strip(), "active": payload.is_active, "id": nurse_id},
        )
        if result.rowcount == 0 and not connection.execute(
            text("SELECT id FROM clinic_nurses WHERE id = :id"), {"id": nurse_id}
        ).first():
            raise HTTPException(status_code=404, detail="Nurse not found.")
        _log_activity(connection, "admin_nurse_updated", f"Updated nurse #{nurse_id}")
    return {"ok": True, "id": nurse_id}


@app.delete("/api/admin/nurses/{nurse_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_nurse(nurse_id: int, _: Annotated[dict[str, Any], Depends(_current_admin_writer)]) -> Response:
    with engine.begin() as connection:
        result = connection.execute(
            text("UPDATE clinic_nurses SET is_active = 0 WHERE id = :id"), {"id": nurse_id}
        )
        if result.rowcount == 0 and not connection.execute(
            text("SELECT id FROM clinic_nurses WHERE id = :id"), {"id": nurse_id}
        ).first():
            raise HTTPException(status_code=404, detail="Nurse not found.")
        _log_activity(connection, "admin_nurse_deactivated", f"Deactivated nurse #{nurse_id}")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


BACKUP_TABLES = (
    "admin_users", "users", "activity_logs", "patients", "appointments", "messages",
    "checkup_schedules", "health_resources", "health_tips", "health_immunizations", "faqs",
    "clinic_settings", "clinic_nurses", "clinic_date_slots",
)


@app.get("/api/admin/backup")
def create_backup(_: Annotated[dict[str, Any], Depends(_current_admin)]) -> dict[str, Any]:
    with engine.connect() as connection:
        backup_data = {
            table: [dict(row) for row in connection.execute(text(f"SELECT * FROM {table}")).mappings().all()]
            for table in BACKUP_TABLES
        }
    return {"format": "rhu-sanisidro-backup", "version": 1, "created_at": datetime.now(timezone.utc), "tables": backup_data}


@app.post("/api/admin/restore", status_code=status.HTTP_200_OK)
def restore_backup(
    payload: RestoreRequest,
    _: Annotated[dict[str, Any], Depends(_current_admin_writer)],
) -> dict[str, Any]:
    if not payload.confirm_replace:
        raise HTTPException(status_code=422, detail="Explicit confirm_replace=true is required.")
    if payload.backup.get("format") != "rhu-sanisidro-backup" or payload.backup.get("version") != 1:
        raise HTTPException(status_code=422, detail="Unsupported backup format or version.")
    tables = payload.backup.get("tables")
    if not isinstance(tables, dict) or set(tables) != set(BACKUP_TABLES):
        raise HTTPException(status_code=422, detail="Backup must contain the complete supported table set.")

    with engine.begin() as connection:
        connection.execute(text("SET FOREIGN_KEY_CHECKS = 0"))
        try:
            for table in reversed(BACKUP_TABLES):
                if not isinstance(tables[table], list):
                    raise HTTPException(status_code=422, detail=f"Invalid records for {table}.")
                connection.execute(text(f"DELETE FROM {table}"))
            for table in BACKUP_TABLES:
                for row in tables[table]:
                    if not isinstance(row, dict) or not row:
                        raise HTTPException(status_code=422, detail=f"Invalid record in {table}.")
                    # Column names are verified against the live MySQL schema before interpolation.
                    schema_columns = connection.execute(
                        text("SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = :table"),
                        {"table": table},
                    ).scalars().all()
                    if not set(row).issubset(schema_columns):
                        raise HTTPException(status_code=422, detail=f"Unexpected field in {table} backup record.")
                    columns = tuple(row)
                    statement = text(
                        f"INSERT INTO {table} ({', '.join(columns)}) "
                        f"VALUES ({', '.join(':' + column for column in columns)})"
                    )
                    connection.execute(statement, row)
        finally:
            connection.execute(text("SET FOREIGN_KEY_CHECKS = 1"))
        _log_activity(connection, "admin_database_restored", "Administrator restored a database backup")
    return {"ok": True, "message": "Backup restored."}
