# ITE 315 FastAPI Architecture Approval Note

## Proposed architecture

The project backend is implemented as a Python FastAPI REST API. MySQL is the sole database. React/Vite is a browser client that calls the REST API; it does not connect to MySQL or hold database credentials. API request data is validated using Pydantic and database values are parameterized.

## Course approval

This document is a submission template, not evidence that approval has already been granted. Complete this section only after review by the instructor/adviser.

- Instructor/adviser: ______________________________________________
- Review date: __________________
- Decision:  ☐ Approved  ☐ Changes requested  ☐ Not approved
- Conditions / notes: ______________________________________________
  _________________________________________________________________
- Instructor/adviser signature: ____________________________________

## Student acknowledgement

We understand the project is for ITE 315 demonstration, use synthetic seed data only, and do not represent the prototype as a production clinical record system.

- Group representative: ____________________________________________
- Date: __________________
