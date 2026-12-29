# Appendix A — API Test Matrix and Fix Record

## Test environment

Use a disposable local MySQL database initialized with `database/schema.sql` and `database/seed.sql`. Start FastAPI and the React client using the root README. Provision a test administrator via `api/create_admin.py`. Import `postman/RHU-Sanisidro-ITE315.postman_collection.json` and `postman/local.postman_environment.json`; set the environment's API URL and test-admin credentials locally. Never run restore tests against a live or valuable database.

## Test matrix

| ID | Feature / route | Input / precondition | Expected result | Evidence |
| --- | --- | --- | --- | --- |
| T01 | `GET /api/health` | MySQL running | 200; database connected | Postman #1 |
| T02 | `GET /api/resources` | Seeded public content | 200; published guides, tips, immunizations, FAQs, clinic info | Postman #2 |
| T03 | `GET /api/slots?month=&year=` | Valid month/year | 200; remaining counts do not go below zero | Postman #3 |
| T04 | `POST /api/auth/signup` | New test email and password | 201; Argon2id hash stored; bearer token returned | Postman #4 |
| T05 | `POST /api/bookings` | Authenticated patient; future date; matching account details | 201; pending booking returned; user foreign key set | Postman #5 |
| T06 | `GET /api/bookings/mine` | Valid patient token | 200; only caller's appointments returned | Postman #6 |
| T07 | `POST /api/contact` | Valid name/email/message | 201; inquiry stored as Unread | Postman #7 |
| T08 | `POST /api/auth/admin-login` | Provisioned admin | 200; admin token; role cannot be client-selected | Postman #8 |
| T09 | `GET /api/admin/overview` | Admin token | 200; counts/records returned | Postman #9 |
| T10 | `PATCH /api/admin/bookings/{id}/status` | Admin token and valid state transition | 200; booking status updated; unauthenticated request gives 401 | Postman #10 |
| T11 | `GET /api/admin/backup` | Admin token | 200; full versioned JSON backup | Postman #11 |
| T12 | `PATCH /api/admin/inquiries/{id}/status` and `DELETE /api/admin/inquiries/{id}` | Admin token; valid record | 200 / 204; missing ID returns 404 | Manual / Postman runner |
| T13 | `POST/PUT/DELETE /api/admin/resources`, `/tips`, `/immunizations`, `/faqs` | Admin token; valid Pydantic fields | 201 / 200 / 204; invalid fields 422; missing edit/delete record 404 | Manual / Postman runner |
| T14 | `PUT /api/admin/slots`, nurse endpoints, clinic settings | Admin token | 200/201; capacities validated; deactivated nurse cannot be assigned | Manual / Postman runner |
| T15 | `POST /api/admin/restore` | Admin token and disposable test DB | 422 without explicit confirmation/wrong schema; 200 with valid backup; transaction remains consistent | Manual only, disposable DB |
| T16 | Authorization/RBAC/ownership | Missing, invalid, patient, read-only, admin tokens | 401 missing/invalid; 403 wrong role; another patient's booking is 404; invalid state conflict 409 | Manual / automated |

## Fix record — concurrent capacity overbooking

**Issue:** A booking could query a date that had no `clinic_date_slots` row, independently assume the default capacity, and allow concurrent requests to exceed the limit because no shared row existed to lock.

**Fix:** Booking creation first inserts the date's default capacity row with `INSERT IGNORE`, then locks that unique date row using `SELECT ... FOR UPDATE`, counts Pending/Confirmed bookings, and inserts the appointment in the same transaction. Conflicting or full-slot submissions return 409. This depends on InnoDB and the unique `slot_date` key in the provided schema.

**Re-test:** Submit two bookings simultaneously for the final available shift capacity in a disposable database. Verify no more than the configured number of bookings are Pending/Confirmed and subsequent attempts return 409.

## Status / scope notes

The collection has exactly 11 requests. T12–T16 extend those base checks so assessors can test status and mutation routes not each represented as an individual collection request. Do not report test execution unless the test was run and recorded by the team.
