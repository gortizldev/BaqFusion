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

## Transition from shared bearer

`BAQ_OFFICIAL_TOKEN` is legacy development-only and disabled when unset. Secure profile must not accept it. If a temporary compatibility profile is enabled, it must be explicit, loopback-only, and refused in production; it must not be accepted by public deployments. No client should rely on bearer authentication as the identity contract.

## Integration requirements

Dashboard/map/property clients must call `/auth/session` on startup, use same-origin credentials (`credentials: "include"`), and handle `401` by clearing in-memory session state and navigating to `/acceso`; handle `403` as an authorization denial without retry loops. Mutations send the CSRF token returned with the session (or a dedicated CSRF endpoint). Intelligence modules remain behind FastAPI and must not implement separate identity checks. QVAC integration must request its granular permission when added.

## Current backend integration details

Identity endpoints are mounted at `/api/v1/auth`: `POST /login`, `POST /register`, `GET /session`, `GET /csrf`, and `POST /logout`. Login and registration return `{ "csrf_token": "…" }` and set the `baq_session` HttpOnly cookie. `GET /session` returns `{ "user": {"id": string, "email": string, "portal": "government"|"citizen"}, "roles": string[], "permissions": string[] }`.

Call `GET /csrf` after session establishment and after each state-changing request if rotating per request. It returns a new token and invalidates the preceding token. Send it in `X-CSRF-Token` on every cookie-authenticated POST/PUT/PATCH/DELETE, including logout. Session expiry is eight hours; logout revokes the server-side session. Cookies default to Secure; for local HTTP only, explicitly set `BAQ_COOKIE_SECURE=false` while binding the API to loopback.

Built-in permission mapping: `citizen` gets `territory:read`; `official_viewer` gets territory, properties, risk, plans, monitoring, history and report read; `official_analyst` gets those plus simulation, optimization, ML Lab, Copilot and report generation; manager/operator/admin currently receive all catalogued permissions. Operational endpoints use `require_permission(name)` as a FastAPI dependency. Copilot should use `Depends(require_permission('copilot:use'))`; a future QVAC route must still enforce this server-side and must not infer authorization from frontend navigation.
