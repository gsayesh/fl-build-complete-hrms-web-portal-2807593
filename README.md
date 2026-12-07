# Career Buddha HRMS Portal

A complete HRMS web portal for HR teams, supervisors and employees, in the Career Buddha look (orange and deep brown on cream). It has a public website with lead capture and a role-based portal covering employee records, leave, attendance with supervisor manual check-in, payslips, performance reviews, dashboards and MIS reports.

The same front end runs in two modes:

| Mode | What it is | Data |
|---|---|---|
| **demo** (default) | Static site. Open `index.html` or host it on GitHub Pages | Sample data kept in the visitor's browser |
| **server** | The portal talks to the PHP API in `/server` | MySQL / MariaDB (SQLite for a local trial) |

## Try the demo

Open `index.html` in a browser (or serve the folder with any static server). Demo logins, password `demo123` for all:

| Role | Login | What you see |
|---|---|---|
| Employee | `CB1024` (Amit Roy) | Dashboard, attendance check-in, leave, payslips, performance, goals, documents |
| Supervisor | `CB1007` (Kavita Menon) | Team dashboard, **manual check-in**, leave approvals, team reviews and targets, plus own space |
| HR Admin | `hradmin` | Employees, attendance, leave, payroll run, PMS, MIS reports, leads, announcements, settings |

The user menu (top right) switches between the three roles and resets the sample data.

## Install with PHP and MySQL

Needs PHP 8.1+ with PDO (`pdo_mysql`) and MySQL 5.7+ / MariaDB 10.3+. Works on shared hosting (cPanel): no Composer, no rewrite rules.

1. Upload the contents of this folder to the web root.
2. Create a database and a database user.
3. Copy `server/config.sample.php` to `server/config.php` and set `dsn`, `user`, `pass`.
4. From a terminal (or cPanel Terminal): `php server/database/install.php --demo --admin-password=YourStrongPassword`
   - creates the 17 tables and the `hradmin` login
   - `--demo` loads the 124-employee sample data set (leave it out for an empty system)
5. In `assets/js/config.js` set `mode: 'server'`.

For a quick local trial without MySQL, skip steps 2–3 (the sample config uses SQLite) and run:

```
php server/database/install.php --demo
php -S localhost:8000
```

then open `http://localhost:8000/index.html?mode=server`.

## What is in the folder

```
index.html                 single-page portal shell
assets/css/app.css         design system: tokens, components, responsive and print styles
assets/js/core.js          utilities, icons, UI kit, SVG charts, router
assets/js/api.js           data layer: ROUTES table (the API contract) + demo adapter + HTTP adapter
assets/js/seed.js          sample data generator for demo mode
assets/js/views-*.js       screens: public site, employee, supervisor, HR
assets/js/app.js           shell, role menus, route guard
assets/img/                logo (SVG), favicon
assets/fonts/              Plus Jakarta Sans (self-hosted, SIL Open Font License)
server/public/index.php    API front controller
server/src/lib.php         PDO, session, CSRF, router, HR rules (leave balance, attendance status, payroll)
server/src/api.php         the REST endpoints
server/database/           schema.sql, install.php, demo-data.json
shots/                     every screen as PNG, captured from the running build
pages/, entries/           the 14 numbered presentation pages, cover and overview board
```

Adding a module means one view file, its routes in `api.js`, and matching handlers in `server/src/api.php`.

## Roles and security

- Access is decided by role and reporting line. Anyone with direct reports gets the supervisor menu for their own team only; members of Human Resources (and `hradmin`) get the HR role.
- Every rule is enforced in the API, not only hidden in the menu: a supervisor cannot record attendance, approve leave or rate a review outside their team, and pay data is returned only to HR and the employee.
- Passwords are stored with `password_hash`; sessions use HTTP-only, SameSite cookies and are regenerated on login; state-changing requests need a CSRF token; all SQL uses prepared statements.
- Manual check-ins, leave decisions, payroll runs and record changes are written to the audit trail (Settings → Audit trail).
- `server/.htaccess` blocks everything except `server/public/index.php`. On nginx, deny `/server/` except that file.

## How the main workflows behave

- **Attendance**: employees check in and out in the portal. Supervisors record a manual check-in with a reason for their own team; the entry is tagged *Manual* with their name. Leave, holidays, weekly offs and absences are derived, so the register never disagrees with the leave system.
- **Leave**: apply → reporting manager approves or rejects with a note → balance and attendance update, and approved days show on the employee's calendar ahead of time. Weekends and holidays inside a request are not counted. New joiners get a pro-rated entitlement.
- **Payroll**: Generate builds payslips from each salary structure, attendance and approved leave (loss-of-pay days are computed), Review, then Publish. Employees see published payslips only and can print them to A4 / save as PDF.
- **Performance**: quarterly cycle with self-assessment, manager rating on four criteria and a published score.
- **Leads**: the website's "Talk to Our Team" form creates a lead in the HR pipeline (New → Contacted → Qualified → Proposal → Won / Lost).

## What was tested

- Browser run of every screen for all three roles at 1440 px and 390 px in demo mode (102 page loads): no script errors, no horizontal overflow, route guards block cross-role URLs.
- Every table checked at 1280, 1366 and 1536 px wide (150 screen loads): none needs horizontal scrolling on a laptop.
- Scripted workflows: check-in, leave (the balance check refuses an over-limit request; then apply → supervisor approves → balance and attendance calendar update), manual check-in, approve / reject, review rating, add employee, payroll generate and publish, lead capture and pipeline move.
- The same browser run against the PHP API in server mode (PHP 8.3 with SQLite): every screen loads, the workflows above complete and the server returned no 5xx errors.
- The PHP API was compared with the demo data layer on 45 read endpoints: 35 return identical data; the other 10 differ only in the order of rows that tie on the sort key, or in optional fields.
- **Not yet run on a MySQL server.** `schema.sql` and the queries use a portable SQL subset, so issues are unlikely, but the first MySQL install should be treated as a test.

## Making it yours

- **Logo**: `assets/img/logo.svg` and `logo-light.svg` are a vector redraw from the reference image. Replace both files with the original artwork.
- **Colours**: the CSS variables at the top of `assets/css/app.css`.
- **Website copy, mandates, client sectors**: `assets/js/views-public.js` (sample text) and the `mandates` table.
- **Leave types, holidays, shift timings, financial-year start**: Settings in the portal, or the `leave_types`, `holidays` and `settings` tables.
- All employee names, figures and enquiries in the demo are fictional sample data.

## Fonts and colours

| Font | Used for | Licence |
|---|---|---|
| Plus Jakarta Sans (400–800) | The whole interface; self-hosted in `assets/fonts/` | SIL Open Font License |
| Gelasio Bold Italic | The "career Buddha" wordmark in the redrawn logo (converted to outlines, so no font file is needed) | SIL Open Font License |

| Colour | Hex | CSS variable |
|---|---|---|
| Career orange | `#F26A1B` | `--o500` |
| Rust (links, active states) | `#C9410E` | `--o700` |
| Deep brown (sidebar) | `#3A2016` | `--b800` |
| Cream (page background) | `#FBF6F1` | `--bg` |
| Success green | `#16A34A` | `--good` |

## Sensible next steps

Email notifications, document upload storage, password reset by email, client login for mandate tracking, biometric device import, and PF / TDS rules matched to your payroll consultant's sheet (the current TDS is a flat rate per salary band).
