-- =========================
-- USERS TABLE
-- =========================
CREATE TABLE users (
    user_id        BIGSERIAL PRIMARY KEY,
    aadhaar_id     VARCHAR(12) NOT NULL UNIQUE,
    pan            VARCHAR(10) UNIQUE,
    full_name      TEXT NOT NULL,
    gender         VARCHAR(10),
    date_of_birth  DATE,
    address        TEXT,
    phone_number   VARCHAR(15),
    email          TEXT UNIQUE,
    created_at     TIMESTAMPTZ DEFAULT now(),
    updated_at     TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_users_aadhaar_id
    ON users (aadhaar_id);


-- =========================
-- EMPLOYEES TABLE
-- =========================
CREATE TABLE employees (
    employee_id    BIGSERIAL PRIMARY KEY,
    aadhaar_id     VARCHAR(12) NOT NULL,
    salary         NUMERIC(12,2) NOT NULL CHECK (salary >= 0),
    designation    TEXT,
    department     TEXT,
    date_of_joining DATE,
    employment_type VARCHAR(20),
    created_at     TIMESTAMPTZ DEFAULT now(),
    updated_at     TIMESTAMPTZ DEFAULT now(),

    CONSTRAINT fk_employees_users
        FOREIGN KEY (aadhaar_id)
        REFERENCES users (aadhaar_id)
        ON UPDATE CASCADE
        ON DELETE CASCADE
);

CREATE INDEX idx_employees_aadhaar_id
    ON employees (aadhaar_id);

CREATE INDEX idx_employees_salary
    ON employees (salary);
