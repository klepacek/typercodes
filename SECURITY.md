# Security Policy

## Supported Versions

Only the latest deployed release on the `main` branch (`typer.codes`) receives security updates.

| Version | Supported |
| --- | --- |
| `v2.0.x` | Yes |
| `< v2.0.0` | No |

## Security Controls

- **Passwords & sessions:** Web Crypto PBKDF2-SHA256 with unique random salts and constant-time comparison; session tokens stored only as SHA-256 digests in HTTP-only `SameSite=Lax` cookies.
- **Password resets:** Single-use, 30-minute expiry tokens stored as SHA-256 hashes; completing a reset or changing password revokes prior sessions.
- **Admin protection:** Returns `404` to unauthorized visitors, supports optional `ADMIN_ALLOWED_USERNAMES` allowlisting, logs failed attempts to an audit table, and uses shorter admin session TTLs.
- **Abuse & network protections:** Persistent D1 sliding-window rate limiting, Origin/Referer and Fetch Metadata CSRF verification, CSP/HSTS/`no-store` headers on sensitive routes, and strict HTTPS host allowlisting for custom GitHub imports (`github.com` / `raw.githubusercontent.com`).

## Reporting a Vulnerability

Please **do not** open a public GitHub issue for security vulnerabilities.

Instead, report issues privately via either:
- [GitHub Security Advisories](https://github.com/klepacek/typercodes/security/advisories/new)
- Email: `vojtechklep@gmail.com`

Include reproduction steps, affected route/endpoint, and impact if known. We will acknowledge reports as quickly as possible and coordinate a fix before public disclosure.
