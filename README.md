# Copperstone Electric LLC

## Business Impact

Replaced a fragile WordPress site with a secure, production-grade full-stack application — eliminating single points of failure and giving the business owner full control over content without touching code. The automated CI/CD pipeline ensures every update goes live with **zero manual deployment steps and zero downtime**.

---

## Tech Stack

- **Frontend** — React (Vite), deployed to GitHub Pages
- **Backend / Auth** — Supabase (JWT Auth + MFA enforcement, Row-Level Security)
- **Database** — PostgreSQL (via Supabase), versioned schema migrations
- **Storage** — Supabase Storage Buckets (images, assets)
- **CI/CD** — GitHub Actions (automated build → deploy on every push to `main`)
- **Admin Dashboard** — Custom React UI for managing projects & site content

---

## Technologies

| Layer | Technology | Role |
|---|---|---|
| Frontend | ![React](https://img.shields.io/badge/React-20232A?style=flat&logo=react&logoColor=61DAFB) | UI & Admin Dashboard |
| Build | ![Vite](https://img.shields.io/badge/Vite-646CFF?style=flat&logo=vite&logoColor=white) | Fast builds, env injection |
| Backend | ![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?style=flat&logo=supabase&logoColor=white) | Auth, API, Storage |
| Database | ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat&logo=postgresql&logoColor=white) | Versioned schema, RLS policies |
| CI/CD | ![GitHub Actions](https://img.shields.io/badge/GitHub_Actions-2088FF?style=flat&logo=github-actions&logoColor=white) | Automated build & deploy |
| Hosting | ![GitHub Pages](https://img.shields.io/badge/GitHub_Pages-222222?style=flat&logo=github&logoColor=white) | High-availability static hosting |

---

## System Architecture & CI/CD Pipeline

```mermaid
flowchart LR
    A([Admin]) -->|Email + MFA Code| B[JWT Auth\nSupabase]
    B -->|Verified Session| C[React Admin\nDashboard]

    C -->|Read / Write Content| D[(PostgreSQL\nDatabase)]
    C -->|Upload / Manage Assets| E[(Supabase\nStorage Buckets)]

    F([Developer Push\nto main]) --> G[GitHub Actions\nCI/CD Pipeline]
    G -->|npm install + build| H[Vite Production\nBuild]
    H -->|Deploy dist/| I[GitHub Pages\nLive Site]

    D -.->|Content feeds| I
    E -.->|Assets served to| I
```

---

## Security Highlights

- JWT sessions with enforced **email confirmation codes** (no password-only login)
- Admin access gated by an `admin_users` allowlist in the database
- **Row-Level Security** policies on all Supabase tables
- Secrets injected at build time via GitHub Actions — never committed to the repo
