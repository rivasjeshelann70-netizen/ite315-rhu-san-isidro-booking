# RHU San Isidro ERD

```mermaid
erDiagram
  USERS ||--o| PATIENTS : owns
  USERS ||--o{ APPOINTMENTS : requests
  PATIENTS ||--o{ APPOINTMENTS : attends
  USERS ||--o{ ACTIVITY_LOGS : performs
  CLINIC_DATE_SLOTS ||..o{ APPOINTMENTS : capacity_by_date
  CLINIC_NURSES ||..o{ CLINIC_DATE_SLOTS : assigned_by_name
  ADMIN_USERS ||..o{ ACTIVITY_LOGS : performs
  HEALTH_RESOURCES {
    int id PK
    varchar title
    text description
    text content
    varchar category
    boolean is_published
  }
  HEALTH_TIPS {
    int id PK
    varchar title
    text content
    boolean is_active
  }
  HEALTH_IMMUNIZATIONS {
    int id PK
    varchar vaccine
    varchar recommended_week
    text purpose
    boolean is_active
  }
  FAQS {
    int id PK
    varchar question
    text answer
    boolean is_published
    int sort_order
  }
  MESSAGES {
    int id PK
    varchar full_name
    varchar email
    text message
    enum status
  }
  CLINIC_SETTINGS {
    varchar setting_key PK
    text setting_value
  }
  CHECKUP_SCHEDULES {
    int id PK
    varchar day_name UK
    varchar time_window
    int max_capacity
  }
  CLINIC_DATE_SLOTS {
    int id PK
    date slot_date UK
    int morning_slots
    int afternoon_slots
    enum schedule_status
    varchar assigned_nurse
  }
  CLINIC_NURSES {
    int id PK
    varchar nurse_name UK
    boolean is_active
  }
  USERS {
    int id PK
    varchar email UK
    varchar password_hash
  }
  ADMIN_USERS {
    int id PK
    varchar username UK
    varchar password_hash
    varchar role
  }
  PATIENTS {
    int id PK
    int user_id FK
    varchar patient_code UK
    varchar email
  }
  APPOINTMENTS {
    int id PK
    int user_id FK
    int patient_id FK
    date appointment_date
    enum status
  }
  ACTIVITY_LOGS {
    bigint id PK
    int user_id FK
    varchar actor_type
    varchar action
  }
```

Dashed relationships indicate associations maintained by matching date/provider values rather than a database foreign key. A patient can also have guest-originated appointment records with a null account reference; the current REST booking endpoint requires a signed-in patient account.
