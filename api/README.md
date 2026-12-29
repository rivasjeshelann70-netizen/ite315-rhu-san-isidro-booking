# FastAPI backend

FastAPI is being introduced alongside the existing PHP files. The Python service connects to the existing MySQL database `rhu_sanisidro`; it does not create or migrate tables. Keep the PHP pages and API files until the new frontend and all required admin workflows have been verified.

## Requirements

- Python 3.10 or newer
- XAMPP MySQL running
- The existing `database.sql` imported into MySQL

## Windows setup

From this `api` folder, create and activate a virtual environment, then install dependencies:

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Set `DATABASE_URL` and a unique `SECRET_KEY` in `.env`. For a default XAMPP MySQL install, the example URL uses `root`, a blank password, port `3306`, and database `rhu_sanisidro`. The service loads this `.env` file on startup.

Start the API from the project root:

```powershell
cd api
python -m uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

Interactive API documentation is at `http://127.0.0.1:8000/docs`; the database check is `http://127.0.0.1:8000/api/health`.

## Initial routes

- `POST /api/auth/signup` and `POST /api/auth/login` — patient accounts (bcrypt hashes remain compatible with the existing PHP account table).
- `POST /api/auth/admin-login` — administrator JWT.
- `GET /api/resources` — published health guides, tips, and immunizations.
- `GET /api/slots?month=1&year=2027` — clinic slot availability.
- `POST /api/bookings` — appointment requests; bearer token is optional.
- `POST /api/contact` — contact inquiries.
- `GET /api/admin/overview` — bearer-token protected summary for administrators.

The current admin route is read-only. Do not remove the PHP backend until admin CRUD, backup/restore, CMS, and all page workflows have been migrated and tested.

## Security notes

- Replace `SECRET_KEY` with a long random secret before use beyond local development. The development fallback in source is not suitable for production.
- Set `CORS_ORIGINS` to the exact deployed frontend origin(s).
- Use HTTPS in production and do not commit `.env` files or real database credentials.
- Protect the database backup/restore and admin operations; they are not migrated by this starter API.
