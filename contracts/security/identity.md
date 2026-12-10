# BAQ Fusion identity and authorization contract (v1)

This contract is shared by Government (officials and administrators) and Citizen experiences. Administration is part of Government; there is no third portal. Public endpoints return only approved aggregated DTOs. Citizen identity never grants access to operational property, household, risk-detail, planning, simulation, optimization, monitoring, history, ML Lab, or field-visit APIs.

## Session API

- `POST /api/v1/auth/login`: email/password; generic `401` on any invalid, disabled, or unauthorized credential.
- `POST /api/v1/auth/logout`: revoke current session; require CSRF.
- `GET /api/v1/auth/session`: `200 { "user": {"id": "…", "email": "…", "portal": "government|citizen"}, "roles": ["…"], "permissions": ["resource:action", …] }`; `401` without a valid session.
- `POST /api/v1/auth/register`: public citizen registration only; role is always `citizen` and is never accepted from request input.

Browser authentication uses an opaque, random, server-side session in an `HttpOnly` cookie; never put session credentials in web storage. Cookies use `Secure` in HTTPS deployments, `SameSite=Lax`, and `Path=/`. State-changing cookie-authenticated requests require a session-bound `X-CSRF-Token`; reject missing/invalid tokens with `403`. Rotate session identifiers after login and privilege changes. Logout, expiry, account disablement, and administrator revocation invalidate sessions server-side.

## Authorization

Backend handlers use a shared dependency equivalent to `require_permission("risk:read")`; absence of identity is `401`, authenticated identity lacking permission is `403`. Deny by default and check resource ownership/scope where applicable. Frontend menus may use the session permission list for presentation only; they are not an authorization boundary.

Initial permission vocabulary: `territory:read`, `properties:read`, `risk:read`, `plans:read`, `simulation:execute`, `optimization:execute`, `monitoring:read`, `history:read`, `ml_lab:read`, `copilot:use`, `field_visits:read`, `field_visits:write`, `reports:read`, `reports:generate`, `users:manage`, `roles:manage`, `audit:read`. Role mapping is server-managed. Admin authority cannot be self-assigned; actors cannot grant authority they do not possess.

BAQ Copilot requires an official session and `copilot:use`. The server derives the tool permissions from that session and checks each invocation. The Copilot status and chat routes return 403 for citizen sessions and for official sessions without the required permission.

Administrative routes are `/api/v1/admin/users` (search and filters), `/api/v1/admin/users/{id}/active`, `/api/v1/admin/users/{id}/roles`, `/api/v1/admin/users/{id}/revoke-sessions`, and `/api/v1/admin/audit`. User operations require `users:manage`; role changes also require `roles:manage`; audit requires `audit:read`. Responses omit password hashes, session tokens and CSRF secrets. Administrative changes record actor, action, target and timestamp. Deactivation revokes all account sessions. The server prevents self-escalation and deactivation or demotion of the last active administrator.

## Transition from shared bearer

`BAQ_OFFICIAL_TOKEN` is legacy development-only and disabled when unset. Secure profile must not accept it. If a temporary compatibility profile is enabled, it must be explicit, loopback-only, and refused in production; it must not be accepted by public deployments. No client should rely on bearer authentication as the identity contract.

## Integration requirements

Dashboard, map, property and intelligence clients recover `/auth/session` on startup and use `credentials: "include"`. A `401` clears in-memory session state and directs the user to `/acceso`; a `403` opens the access-denied screen without retry loops. Cookie-authenticated mutations send `X-CSRF-Token`; the client serializes concurrent mutations and refreshes CSRF through `/auth/csrf` between them. Menus and route guards improve navigation only; FastAPI enforces every permission.

## Current backend integration details

Identity endpoints are mounted at `/api/v1/auth`: `POST /login`, `POST /register`, `GET /session`, `GET /csrf`, and `POST /logout`. Login and registration return `{ "csrf_token": "…" }` and set the `baq_session` HttpOnly cookie. `GET /session` returns `{ "user": {"id": string, "email": string, "portal": "government"|"citizen"}, "roles": string[], "permissions": string[] }`.

Call `GET /csrf` after session establishment and after each state-changing request if rotating per request. It returns a new token and invalidates the preceding token. Send it in `X-CSRF-Token` on every cookie-authenticated POST/PUT/PATCH/DELETE, including logout. Session expiry is eight hours; logout revokes the server-side session. Cookies default to Secure; for local HTTP only, explicitly set `BAQ_COOKIE_SECURE=false` while binding the API to loopback.

The `citizen` role gets `territory:read`. The `official_viewer` role gets territory, properties, risk, plans, monitoring, history, alerts and report read. The `official_analyst` role adds simulation, optimization, ML Lab, Copilot, field visit read and report generation. Manager, operator and admin currently receive all catalogued permissions. Operational endpoints use `require_permission(name)` as a FastAPI dependency. MFA and Alembic migrations remain deployment work.
