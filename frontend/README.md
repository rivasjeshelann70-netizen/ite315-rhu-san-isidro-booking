# React frontend

This is the new React/Vite public-site frontend. It talks to the FastAPI service rather than PHP endpoints. The existing PHP site remains untouched during the migration.

## Run locally on Windows

Start the FastAPI service first (instructions in `../api/README.md`), then from this folder:

```powershell
npm install
Copy-Item .env.example .env
npm run dev
```

Open the Vite URL shown in the terminal, normally `http://localhost:5173`. Set `VITE_API_BASE_URL` in `.env` if FastAPI runs at a different URL. Build a production bundle with `npm run build`.

The initial frontend includes the public landing page, appointment requests with slot availability, patient sign-in/account creation, health resources, contact form, and a read-only staff overview. Appointment status editing, admin CRUD, backup/restore, clinic CMS, FAQ management, and other PHP admin workflows are not migrated yet. Keep the existing PHP admin available until those workflows have been ported and tested.
