# Security Policy

## Supported Versions

| Version | Supported |
| :--- | :--- |
| `0.1.x` (`main`) | Yes |

## Reporting a Vulnerability

Please **do not** open a public GitHub issue for security vulnerabilities.

Instead, report vulnerabilities privately via **GitHub Security Advisories** ("Report a vulnerability" in the repository's **Security** tab), or email the maintainer directly if listed on the GitHub profile.

Please include:
- Affected component (`packages/tracker`, `apps/collector`, Docker setup, or SQL migrations)
- Steps to reproduce or proof-of-concept payload
- Impact assessment (e.g. origin bypass, SQL injection, auth bypass, PII leak)

We aim to acknowledge reports within 72 hours and coordinate a fix before public disclosure.

## Security & Privacy Architecture

Okur Analytics enforces several defense-in-depth boundaries by design:

- **Strict origin allowlist:** `POST /api/e` rejects missing/forged origins, preview domains, and `localhost` unless explicitly configured.
- **No stored IPs or cookies:** Visitor hashes are computed via `SHA-256(daily_salt + site + IP + UA)` and previous UTC days' salts are deleted automatically.
- **Read-only dashboard role:** `okur_reader` has `SELECT` grants on `sites`, `pageviews`, and `events` only — never `salts`.
- **Dashboard isolation:** `/dashboard` returns 404 in Vercel production unless `OKUR_DASHBOARD_PASSWORD` is explicitly configured (protected by timing-safe password checks and signed `HttpOnly` cookies).
- **Login throttling:** 10 failed logins from one client block further attempts for 15 minutes (tracked per server process), and changing `OKUR_DASHBOARD_PASSWORD` signs out every session.
- **Upsert-only GitOps sync:** `pnpm site:sync` never deletes database sites omitted from `okur.yml`, preventing accidental `ON DELETE CASCADE` history loss.
