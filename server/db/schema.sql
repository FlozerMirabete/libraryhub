-- Library module schema. Safe to run on every start (IF NOT EXISTS / OR REPLACE).
-- studentId values come from the Registrar module; Library stores them but never owns the student.

CREATE TABLE IF NOT EXISTS users (
  id             SERIAL PRIMARY KEY,
  username       VARCHAR(32)  NOT NULL UNIQUE,
  password_hash  TEXT         NOT NULL,
  full_name      VARCHAR(100) NOT NULL DEFAULT '',
  role           VARCHAR(12)  NOT NULL CHECK (role IN ('ADMIN','LIBRARIAN','SERVICE')),
  is_active      BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at     TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS library_records (
  id               SERIAL PRIMARY KEY,
  student_id       VARCHAR(20) NOT NULL UNIQUE,
  student_verified BOOLEAN     NOT NULL DEFAULT FALSE,  -- TRUE once Registrar confirmed the student
  manual_hold      BOOLEAN     NOT NULL DEFAULT FALSE,  -- librarian placed a hold on clearance
  hold_note        VARCHAR(200),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS borrowings (
  id          SERIAL PRIMARY KEY,
  book_id     VARCHAR(30)  NOT NULL,
  title       VARCHAR(200) NOT NULL,
  student_id  VARCHAR(20)  NOT NULL REFERENCES library_records(student_id) ON DELETE RESTRICT,
  borrow_date DATE         NOT NULL DEFAULT CURRENT_DATE,
  due_date    DATE         NOT NULL,
  return_date DATE,
  book_status VARCHAR(10)  NOT NULL CHECK (book_status IN ('AVAILABLE','BORROWED','RETURNED','LOST','DAMAGED')),
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS book_damages (
  id             SERIAL PRIMARY KEY,
  book_id        VARCHAR(30)   NOT NULL,
  student_id     VARCHAR(20)   NOT NULL REFERENCES library_records(student_id) ON DELETE RESTRICT,
  damage_type    VARCHAR(10)   NOT NULL CHECK (damage_type IN ('LOST','DAMAGED')),
  description    VARCHAR(500)  NOT NULL DEFAULT '',
  penalty_amount NUMERIC(10,2) NOT NULL CHECK (penalty_amount > 0),
  status         VARCHAR(10)   NOT NULL DEFAULT 'UNRESOLVED' CHECK (status IN ('UNRESOLVED','RESOLVED')),
  created_at     TIMESTAMPTZ   NOT NULL DEFAULT now(),
  resolved_at    TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS penalties (
  id             SERIAL PRIMARY KEY,
  damage_id      INTEGER       NOT NULL REFERENCES book_damages(id) ON DELETE CASCADE,
  book_id        VARCHAR(30)   NOT NULL,
  student_id     VARCHAR(20)   NOT NULL REFERENCES library_records(student_id) ON DELETE RESTRICT,
  penalty_type   VARCHAR(10)   NOT NULL CHECK (penalty_type IN ('LOST','DAMAGED')),
  amount         NUMERIC(10,2) NOT NULL CHECK (amount > 0),
  payment_status VARCHAR(10)   NOT NULL DEFAULT 'UNPAID' CHECK (payment_status IN ('UNPAID','PAID')),
  paid_at        TIMESTAMPTZ,
  created_at     TIMESTAMPTZ   NOT NULL DEFAULT now()
);

-- Indexes for the lookups the API does most (by student, by status, by book).
CREATE INDEX IF NOT EXISTS idx_borrowings_student ON borrowings(student_id);
CREATE INDEX IF NOT EXISTS idx_borrowings_book    ON borrowings(book_id, book_status);
CREATE INDEX IF NOT EXISTS idx_damages_student    ON book_damages(student_id, status);
CREATE INDEX IF NOT EXISTS idx_penalties_student  ON penalties(student_id, payment_status);

-- Clearance is DERIVED, never stored: a student is NOT_CLEARED when there is a manual hold,
-- an UNRESOLVED lost/damaged issue, or an UNPAID penalty. This makes the rule impossible to bypass.
CREATE OR REPLACE VIEW library_clearance AS
SELECT
  lr.id, lr.student_id, lr.student_verified, lr.manual_hold, lr.hold_note, lr.updated_at,
  (SELECT COUNT(*) FROM book_damages d WHERE d.student_id = lr.student_id AND d.status = 'UNRESOLVED')::int AS open_issues,
  (SELECT COALESCE(SUM(p.amount), 0) FROM penalties p WHERE p.student_id = lr.student_id AND p.payment_status = 'UNPAID') AS unpaid_total,
  CASE
    WHEN lr.manual_hold
      OR EXISTS (SELECT 1 FROM book_damages d WHERE d.student_id = lr.student_id AND d.status = 'UNRESOLVED')
      OR EXISTS (SELECT 1 FROM penalties p WHERE p.student_id = lr.student_id AND p.payment_status = 'UNPAID')
    THEN 'NOT_CLEARED' ELSE 'CLEARED'
  END AS status
FROM library_records lr;
