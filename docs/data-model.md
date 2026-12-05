# Data Design

```mermaid
erDiagram
  library_records ||--o{ borrowings : "student_id"
  library_records ||--o{ book_damages : "student_id"
  library_records ||--o{ penalties : "student_id"
  book_damages ||--|| penalties : "damage_id"
  users {
    int id PK
    varchar username UK
    text password_hash
    varchar role "ADMIN|LIBRARIAN|SERVICE"
    boolean is_active
  }
  library_records {
    int id PK
    varchar student_id UK "from Registrar"
    boolean student_verified
    boolean manual_hold
  }
  borrowings {
    int id PK
    varchar book_id
    varchar student_id FK
    date due_date
    varchar book_status
  }
  book_damages {
    int id PK
    varchar student_id FK
    varchar damage_type "LOST|DAMAGED"
    numeric penalty_amount
    varchar status "UNRESOLVED|RESOLVED"
  }
  penalties {
    int id PK
    int damage_id FK
    varchar student_id FK
    numeric amount
    varchar payment_status "UNPAID|PAID"
  }
```
Full DDL: `server/db/schema.sql`. View `library_clearance` derives `status`, `open_issues`, `unpaid_total`.

- `student_id` is a key owned by the **Registrar**; Library keeps it as text and never copies student details.
- `ON DELETE RESTRICT` on student links: a student with history cannot be deleted (API returns 409). `penalties.damage_id` cascades.
- CHECK constraints repeat the API rules (status lists, amount > 0), so bad data cannot get in even around the API.
- Indexes: `student_id` on each child table, `(book_id, book_status)` on borrowings.
- Not in the model: books catalogue and Finance payments (out of Library's scope for this term).
