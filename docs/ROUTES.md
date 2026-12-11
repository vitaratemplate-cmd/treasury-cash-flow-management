# Panels and routes

The access URL is based on the **user type**, not on the individual role. Reservoir is a single-business product, so it has two user types:
the public site and Business staff. All staff roles share one login and one URL space.

## Map

| User type | Roles | Login | Home | Module routes |
|---|---|---|---|---|
| Public site | none | n/a | `/` | landing page |
| Business staff | `admin`, `treasurer`, `viewer` | `/admin/login` (one shared login) | `/admin` | `/admin/accounts`, `/admin/transactions`, `/admin/forecast`, `/admin/payments`, `/admin/reports`, `/admin/users` |

Plus a catch-all 404 page and an `ErrorBoundary`. No Super Admin panel (not multi-tenant) and no end-customer panel.

## Rules

1. Roles inside staff do not get separate URLs. The staff layout builds its menu from `user.role`, and each route lists the roles allowed
   (`/admin/users` is `admin` only).
2. `/admin` and `/admin/login` get no link in the public UI. They are opened by direct URL.
3. Login calls `POST /api/auth/login`. The login page checks that the returned role is a staff role.
4. Guards wait for `AuthContext` to finish loading and read `user?.role`. Not signed in: go to `/admin/login`. A role that cannot open a route goes to `/admin`.
5. The axios 401 handler sends the user to `/admin/login`, except when the failing call is the login call itself.
6. Backend role checks run in middleware on every protected route (`/api/admin/...` behind `requireRole`). Hiding a link is never the protection.
7. Keep the route table in `CLAUDE.md` equal to the routes in `App.tsx`.

## Handover report

```json
"routes": [
  { "label": "Admin Panel (Staff)", "path": "/admin" }
]
```
