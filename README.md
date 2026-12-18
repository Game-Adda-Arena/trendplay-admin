# GAMEADDA ARENA — Admin Console (`gameadda-admin`)

Independent Next.js admin application for **GAMEADDA ARENA**, deployed separately on Vercel.

## Security Model

- No hidden-URL security: every action requires a valid Supabase Auth session **and** server-side role verification in `gameadda-backend` (`public.admin_users`).
- Contains zero `service_role` keys.
- Sends `X-Robots-Tag: noindex, nofollow` and `X-Frame-Options: DENY` headers.
- All mutations are written to `public.admin_audit_logs` by `gameadda-backend`.

## Local Development

```bash
cp .env.example .env.local
npm install
npm run dev   # runs on http://localhost:3002
```
