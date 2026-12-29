<<<<<<< HEAD
# RHU San Isidro Pregnancy Healthcare Booking & Admin Portal

**ITE 315 | FastAPI + MySQL + React**

This project uses React/Vite as a browser client, FastAPI as the only application API, and MySQL as the only application database. Browser code never connects to MySQL and must not contain SQL, DB credentials, or private signing secrets. Older PHP pages/API files are retained only as migration/reference material; the supported React build does not use them.

## Project structure

- `frontend/` — React/Vite public site and staff portal.
- `api/` — FastAPI routes, Pydantic models, SQLAlchemy parameterized statements, environment examples, and admin provisioning script.
- `database/schema.sql` — MySQL schema.
- `database/seed.sql` — synthetic non-identifying starter CMS content; no admin account/password.
- `database/ERD.md` — database relationship diagram.
- `postman/` — Postman collection and local environment template, with 11 workflow/security test requests.
- `documentation/` — ITE 315 Appendices, test matrix/fix record, and FastAPI approval note template.
- `MEMBERS.md` — team member contribution form.

## Run on Windows with XAMPP

1. Start MySQL in XAMPP. Import `database/schema.sql`, then `database/seed.sql` into MySQL (phpMyAdmin or MySQL client).
2. In `api/`, make a virtual environment and install `requirements.txt`. Copy `.env.example` to `.env`; set a random `SECRET_KEY` of at least 32 characters and the correct `DATABASE_URL`. `.env` is gitignored.
3. From `api/`, start the service: `python -m uvicorn main:app --reload --host 127.0.0.1 --port 8000`.
4. Create an administrator interactively from `api/` with `python create_admin.py`. No known/default admin password is seeded.
5. In `frontend/`, run `npm install`, copy `.env.example` to `.env` if API URL differs, then `npm run dev`.
6. Browse `http://localhost:5173/`. API docs: `http://127.0.0.1:8000/docs`.

Read [API setup and security](api/README.md) and [Appendix A](documentation/Appendix-A.md) before assessment. The supplied local `.env` in an individual's machine is not part of source control.

## API coverage

Public endpoints: health check, published resources/tips/immunizations/FAQs/clinic info, monthly availability, and public contact submission. Patient bearer-token endpoints: signup/login, create/list/cancel own bookings. Admin bearer-token endpoints: overview, approval/status actions, inquiry management, resources/tips/immunizations/FAQs CRUD, slots, nurse directory, clinic settings, password rotation, and JSON backup/restore. Admin writes are rechecked against the MySQL admin record and permitted roles on every request.

## ITE 315 / FastAPI approval note

The architecture adopts FastAPI for the REST service and MySQL for persistence. The approval note in `documentation/FASTAPI-APPROVAL.md` is a submission template for the course instructor/adviser; it does not claim external approval until it is signed.

## Academic and privacy notes

The included seed data is synthetic and generic. Use only fictional records for demonstrations. Do not commit patient data, real backups, API keys, database passwords, or `.env` files. The backup/restore API contains sensitive personal records and must only be exercised against a disposable local test database during class evaluation. This starter is not represented as a production medical-record system; production use needs privacy review, HTTPS, backups, monitoring, hardened deployment, and operational controls.
=======
# ite315-rhu-san-isidro-booking
name-jeshel ann d. rivas
>>>>>>> 34152ecbfce633f7cc6de51898d999f7de59cc31
