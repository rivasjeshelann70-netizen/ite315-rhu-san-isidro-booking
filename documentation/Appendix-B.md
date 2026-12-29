# Appendix B — System Implementation and Security Summary

## System components

The React/Vite frontend communicates with FastAPI using JSON over HTTP. FastAPI validates requests using Pydantic, enforces authorization and ownership, and executes parameterized SQLAlchemy statements against MySQL. The browser receives no database credentials and contains no SQL. CORS allows only the configured UI origin(s).

## Authentication and authorization

Patient and administrator passwords are stored with Argon2id. Existing valid PHP bcrypt hashes are verified for compatibility and upgraded to Argon2id after a successful login. API tokens are signed JWT Bearer tokens with a fixed expiry; the server checks the token role and re-queries the subject's account on protected requests. Admin write endpoints also verify the live admin role. Patient booking history and cancellation queries scope by authenticated user ID; mismatched booking identity receives 403, and another account's booking is concealed as 404.

The intended response categories are: 401 unauthenticated/expired/invalid credentials; 403 authenticated but disallowed role/identity; 404 record absent or outside the caller's ownership; 409 duplicate/conflicting state/capacity; and 422 invalid fields or unsupported transitions.

## Persistence and data validation

Payloads use typed Pydantic models, email/date/status/capacity constraints, length limits, and allowlisted fields. Query values are passed separately as bound parameters. SQL identifiers used by CMS and backup code come only from fixed internal lists and schema introspection; request data is never used directly as a table or column identifier.

## Workflows

- Appointment requests validate patient identity, slot capacity and duplicate active appointment state in a single database transaction.
- The public availability route exposes remaining capacity without private patient details.
- Admins approve/complete/cancel bookings and mark or delete inquiries through protected API routes.
- Admins maintain published education guides, health tips, immunizations, FAQs, clinic availability, providers, and contact settings.
- Admin backup returns a versioned JSON snapshot; restore requires explicit confirmation, validates the full table set/columns, and uses a database transaction. Use only on a disposable test database.

## UI and accessibility

React provides responsive public and staff views, a horizontally scrollable staff navigation to prevent narrow-screen overlap, editable nurse and clinic schedule controls, and labeled forms. Tips are rendered from one API source to avoid duplicate static/database content. Google sign-in is not advertised because OAuth is not configured. The legacy PHP screens are reference-only and are not the supported React/FastAPI application.

## Limitations / future work

This ITE 315 implementation is a classroom project, not a production medical-record product. Before any real clinical deployment: complete privacy/security review; set HTTPS and a dedicated least-privilege DB user; rotate signing credentials; add CSRF/rate limiting and audit retention controls; add operational monitoring and tested encrypted backups; review authorization for all staff roles; perform load, accessibility, and penetration tests; and conduct clinical review of health content. The JSON restore endpoint should be constrained to authenticated, audited, offline maintenance in a deployed system.
