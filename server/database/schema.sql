-- Career Buddha HRMS — database schema (MySQL 5.7+ / MariaDB 10.3+).
-- Written in a portable subset so the same file also runs on SQLite for local development
-- (install.php strips the ENGINE clause). Dates are DATE, months are CHAR(7) 'YYYY-MM',
-- money is whole rupees in INT. IDs are application-generated so data moves cleanly between systems.

CREATE TABLE settings (
  name        VARCHAR(40)  NOT NULL PRIMARY KEY,
  value       TEXT         NOT NULL                    -- JSON
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE leave_types (
  code          VARCHAR(6)  NOT NULL PRIMARY KEY,
  name          VARCHAR(60) NOT NULL,
  days_per_year INT         NOT NULL,
  sort_order    INT         NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE holidays (
  holiday_date DATE        NOT NULL PRIMARY KEY,
  name         VARCHAR(80) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE employees (
  id                 VARCHAR(12)  NOT NULL PRIMARY KEY,   -- e.g. CB1024
  name               VARCHAR(120) NOT NULL,
  gender             CHAR(1)      NOT NULL DEFAULT 'F',
  dept               VARCHAR(60)  NOT NULL,
  designation        VARCHAR(80)  NOT NULL,
  grade              VARCHAR(4)   NOT NULL DEFAULT 'AC',
  manager_id         VARCHAR(12)  NULL,
  email              VARCHAR(160) NOT NULL,
  phone              VARCHAR(30)  NOT NULL DEFAULT '',
  joined_on          DATE         NOT NULL,
  status             VARCHAR(12)  NOT NULL DEFAULT 'Active',   -- Active | Inactive
  emp_type           VARCHAR(12)  NOT NULL DEFAULT 'Permanent',
  location           VARCHAR(60)  NOT NULL DEFAULT 'Bengaluru',
  dob                VARCHAR(10)  NOT NULL DEFAULT '',
  pan                VARCHAR(12)  NOT NULL DEFAULT '',
  uan                VARCHAR(16)  NOT NULL DEFAULT '',
  bank_name          VARCHAR(60)  NOT NULL DEFAULT '',
  bank_account       VARCHAR(30)  NOT NULL DEFAULT '',
  bank_ifsc          VARCHAR(16)  NOT NULL DEFAULT '',
  address            VARCHAR(255) NOT NULL DEFAULT '',
  emergency_name     VARCHAR(120) NOT NULL DEFAULT '',
  emergency_relation VARCHAR(30)  NOT NULL DEFAULT '',
  emergency_phone    VARCHAR(30)  NOT NULL DEFAULT '',
  basic              INT          NOT NULL DEFAULT 0,          -- monthly salary structure
  hra                INT          NOT NULL DEFAULT 0,
  special            INT          NOT NULL DEFAULT 0,
  incentive          INT          NOT NULL DEFAULT 0,
  tds_rate           DECIMAL(4,1) NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE UNIQUE INDEX ux_employees_email ON employees (email);
CREATE INDEX ix_employees_manager ON employees (manager_id);
CREATE INDEX ix_employees_dept ON employees (dept);

CREATE TABLE users (
  id            VARCHAR(12)  NOT NULL PRIMARY KEY,
  employee_id   VARCHAR(12)  NULL,                             -- NULL for a pure admin login
  login         VARCHAR(160) NOT NULL,                         -- employee id or admin login, lower case
  name          VARCHAR(120) NOT NULL,
  role          VARCHAR(12)  NOT NULL DEFAULT 'employee',      -- employee | hr  (supervisor is derived from reporting lines)
  password_hash VARCHAR(255) NOT NULL,
  active        TINYINT      NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE UNIQUE INDEX ux_users_login ON users (login);

CREATE TABLE attendance (
  employee_id VARCHAR(12)  NOT NULL,
  work_date   DATE         NOT NULL,
  check_in    CHAR(5)      NOT NULL,                           -- HH:MM
  check_out   CHAR(5)      NULL,
  source      VARCHAR(8)   NOT NULL DEFAULT 'portal',          -- portal | manual
  recorded_by VARCHAR(12)  NULL,                               -- supervisor / HR who made a manual entry
  note        VARCHAR(255) NULL,
  PRIMARY KEY (employee_id, work_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE INDEX ix_attendance_date ON attendance (work_date);

CREATE TABLE leave_requests (
  id          VARCHAR(12)  NOT NULL PRIMARY KEY,
  employee_id VARCHAR(12)  NOT NULL,
  leave_type  VARCHAR(6)   NOT NULL,
  from_date   DATE         NOT NULL,
  to_date     DATE         NOT NULL,
  days        INT          NOT NULL,
  reason      VARCHAR(255) NOT NULL,
  status      VARCHAR(12)  NOT NULL DEFAULT 'Pending',         -- Pending | Approved | Rejected | Cancelled
  applied_on  DATE         NOT NULL,
  approver_id VARCHAR(12)  NULL,
  decided_on  DATE         NULL,
  decided_by  VARCHAR(120) NULL,
  comment     VARCHAR(255) NOT NULL DEFAULT ''
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE INDEX ix_leave_employee ON leave_requests (employee_id, status);
CREATE INDEX ix_leave_dates ON leave_requests (from_date, to_date);

CREATE TABLE payroll_runs (
  pay_month    CHAR(7)      NOT NULL PRIMARY KEY,
  status       VARCHAR(12)  NOT NULL,                          -- Draft | Published
  processed_on DATE         NOT NULL,
  processed_by VARCHAR(120) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE payslips (
  employee_id VARCHAR(12) NOT NULL,
  pay_month   CHAR(7)     NOT NULL,
  basic       INT NOT NULL, hra INT NOT NULL, special INT NOT NULL, incentive INT NOT NULL,
  gross       INT NOT NULL,
  pf          INT NOT NULL, pt INT NOT NULL, tds INT NOT NULL, lop INT NOT NULL DEFAULT 0,
  deductions  INT NOT NULL,
  net         INT NOT NULL,
  paid_days   INT NOT NULL,
  lop_days    INT NOT NULL DEFAULT 0,
  status      VARCHAR(12) NOT NULL DEFAULT 'Draft',            -- Draft | Published
  PRIMARY KEY (employee_id, pay_month)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE INDEX ix_payslips_month ON payslips (pay_month);

CREATE TABLE reviews (
  id               VARCHAR(12) NOT NULL PRIMARY KEY,
  employee_id      VARCHAR(12) NOT NULL,
  cycle            VARCHAR(10) NOT NULL,                       -- e.g. FY26-Q3
  reviewer_id      VARCHAR(12) NULL,
  status           VARCHAR(16) NOT NULL,                       -- Self Review | Manager Review | Completed
  score_delivery   INT NULL, score_compliance INT NULL, score_collab INT NULL, score_quality INT NULL,
  overall          INT NULL,
  self_note        TEXT NULL,
  manager_note     TEXT NULL,
  reviewed_on      DATE NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE UNIQUE INDEX ux_reviews_emp_cycle ON reviews (employee_id, cycle);

CREATE TABLE goals (
  id          VARCHAR(12)  NOT NULL PRIMARY KEY,
  employee_id VARCHAR(12)  NOT NULL,
  goal_month  CHAR(7)      NOT NULL,
  title       VARCHAR(120) NOT NULL,
  unit        VARCHAR(4)   NOT NULL DEFAULT '',
  target      INT          NOT NULL,
  achieved    INT          NOT NULL DEFAULT 0,
  kind        VARCHAR(10)  NOT NULL DEFAULT 'kpi'              -- revenue | kpi
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE INDEX ix_goals_month ON goals (goal_month, kind);
CREATE INDEX ix_goals_employee ON goals (employee_id);

CREATE TABLE announcements (
  id        VARCHAR(16)  NOT NULL PRIMARY KEY,
  title     VARCHAR(160) NOT NULL,
  body      TEXT         NOT NULL,
  category  VARCHAR(30)  NOT NULL DEFAULT 'General',
  posted_on DATE         NOT NULL,
  posted_by VARCHAR(120) NOT NULL,
  audience  VARCHAR(60)  NOT NULL DEFAULT 'All',
  pinned    TINYINT      NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE leads (
  id         VARCHAR(12)  NOT NULL PRIMARY KEY,
  name       VARCHAR(120) NOT NULL,
  company    VARCHAR(120) NOT NULL DEFAULT '',
  email      VARCHAR(160) NOT NULL,
  phone      VARCHAR(30)  NOT NULL,
  service    VARCHAR(60)  NOT NULL DEFAULT 'General enquiry',
  message    TEXT         NULL,
  source     VARCHAR(80)  NOT NULL DEFAULT 'Website form',
  status     VARCHAR(12)  NOT NULL DEFAULT 'New',              -- New | Contacted | Qualified | Proposal | Won | Lost
  owner      VARCHAR(120) NOT NULL DEFAULT '',
  created_on DATE         NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE INDEX ix_leads_status ON leads (status);

CREATE TABLE lead_notes (
  id       VARCHAR(24)  NOT NULL PRIMARY KEY,
  lead_id  VARCHAR(12)  NOT NULL,
  noted_on DATE         NOT NULL,
  noted_by VARCHAR(120) NOT NULL,
  note     VARCHAR(255) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE INDEX ix_lead_notes_lead ON lead_notes (lead_id);

CREATE TABLE mandates (
  id           VARCHAR(12)  NOT NULL PRIMARY KEY,
  title        VARCHAR(120) NOT NULL,
  sector       VARCHAR(40)  NOT NULL,
  location     VARCHAR(60)  NOT NULL,
  experience   VARCHAR(20)  NOT NULL,
  openings     INT          NOT NULL DEFAULT 1,
  mandate_type VARCHAR(20)  NOT NULL DEFAULT 'Permanent'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE tickets (
  id          VARCHAR(12)  NOT NULL PRIMARY KEY,
  employee_id VARCHAR(12)  NULL,
  subject     VARCHAR(160) NOT NULL,
  category    VARCHAR(30)  NOT NULL DEFAULT 'General',
  status      VARCHAR(12)  NOT NULL DEFAULT 'Open',
  raised_on   DATE         NOT NULL,
  message     TEXT         NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE audit_log (
  id        VARCHAR(24)  NOT NULL PRIMARY KEY,
  logged_at CHAR(16)     NOT NULL,                             -- YYYY-MM-DD HH:MM
  user_name VARCHAR(120) NOT NULL,
  action    VARCHAR(80)  NOT NULL,
  detail    VARCHAR(255) NOT NULL DEFAULT ''
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE INDEX ix_audit_time ON audit_log (logged_at);
