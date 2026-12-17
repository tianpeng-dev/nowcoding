# NowCoding Cloud Deployment

## Production Origin

The intended production origin is `https://nowcoding.cc`. Treat it as ready
only after the Vercel production domain check, Cloudflare DNS/TLS check, and
production smoke pass.

## Required Services

- Vercel project for the public `tianpeng-dev/nowcoding` repository.
  This must be a separate project from the public OSS `nowcoding` deployment.
  Deploy from the workspace root with the Next.js preset and `vercel.cloud.json`.
  The root `vercel.json` belongs to the single-user web application.
- Supabase project for Postgres. Auth and Edge Functions are reserved for later
  Cloud phases; the current auth flow exchanges GitHub OAuth directly through
  Next.js routes.
- Cloudflare zone for `nowcoding.cc`.
- Optional cron for stored leaderboard snapshots. The public leaderboard reads current consent and eligible activity directly.

## Required Environment Variables

Use the required values from `apps/cloud/.env.example`. `DATABASE_URL` must be the Supabase
transaction pooler URL. Supabase Auth variables in `apps/cloud/.env.example` are commented
placeholders for a future integration and are not required by the current direct
GitHub OAuth flow.

```env
DATABASE_URL=
DATABASE_MAX_CONNECTIONS=1
GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=
GITHUB_OAUTH_STATE_SECRET=
NOWCODING_CLOUD_URL=https://nowcoding.cc
CRON_SECRET=
ADMIN_GITHUB_LOGINS=peng

# Optional future session management
# SESSION_SECRET=

# Optional future Supabase Auth integration
# NEXT_PUBLIC_SUPABASE_URL=
# NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
# SUPABASE_SERVICE_ROLE_KEY=
```

Reserved for future Supabase Auth integration: `NEXT_PUBLIC_SUPABASE_URL`,
`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`. If
`SUPABASE_SERVICE_ROLE_KEY` is enabled later, it must only be set in Vercel
server environments. Never expose it to browser or CLI code, and never use a
`NEXT_PUBLIC_` prefix.

Reserved for future session management: `SESSION_SECRET`. The current direct
GitHub OAuth flow signs OAuth state and temporary GitHub identity cookies with
`GITHUB_OAUTH_STATE_SECRET`, falling back to `GITHUB_CLIENT_SECRET`.

## Callback URLs

- GitHub OAuth callback: `https://nowcoding.cc/api/auth/github/callback`

## Supported Launch Commands

Apply database schema through the Supabase transaction pooler:

```bash
read -rsp 'Supabase DATABASE_URL: ' SUPABASE_POOLER_URL; export SUPABASE_POOLER_URL; echo
DATABASE_URL="$SUPABASE_POOLER_URL" pnpm db:cloud:apply
```

Run safe, non-mutating HTTP smoke:

```bash
NOWCODING_SMOKE_USERNAME=tianpeng-dev pnpm smoke:cloud https://nowcoding.cc
```

Run mutating smoke only after staging has passed, or with explicit production
approval. This creates auth flow rows and can write leaderboard snapshots:

```bash
read -rsp 'Smoke CRON_SECRET: ' SMOKE_CRON_SECRET; export SMOKE_CRON_SECRET; echo
NOWCODING_SMOKE_INCLUDE_MUTATING=1 CRON_SECRET="$SMOKE_CRON_SECRET" pnpm smoke:cloud https://nowcoding.cc --include-mutating
```

Use the
[production readiness checklist](deployment-checklists/production-readiness.md)
for the full staging and production gate sequence.

## Deployment Steps

1. Create the Supabase project and enable Postgres.
2. Copy the Supabase transaction pooler connection string into `DATABASE_URL`.
3. Configure the GitHub OAuth app callback listed above.
4. Link the Cloud project to a clean checkout of `tianpeng-dev/nowcoding` at the workspace root. Verify the linked project with `vercel project inspect` before deploying.
5. Set all required environment variables in Vercel production.
6. For historical snapshots, optionally schedule `GET /api/jobs/leaderboard` with `Authorization: Bearer ${CRON_SECRET}`. Manual POST jobs use the same secret.
7. Add `nowcoding.cc` to the Vercel project domains.
8. Configure the Cloudflare `nowcoding.cc` zone to point the apex domain at
   Vercel.
9. Apply the checked-in Cloud schema with `pnpm db:cloud:apply` before production
   traffic.
10. Verify RLS remains enabled on Cloud tables before exposing production
    traffic.
11. Build the Cloud deployment before promoting it. In a disposable release directory, copy `vercel.cloud.json` to `vercel.json` and keep the checked-out self-hosted project unchanged.

```sh
vercel deploy --prod --skip-domain
NOWCODING_SMOKE_USERNAME=tianpeng-dev pnpm smoke:cloud "$DEPLOYMENT_URL"
vercel promote "$DEPLOYMENT_URL"
```

Set `DEPLOYMENT_URL` to the URL printed by the first command. Use authenticated Vercel requests for protected deployments. Check the production domain again after promotion. The staged deployment and promotion commands follow the [Vercel CLI guide](https://vercel.com/docs/cli/deploy#skip-domain).

### Profile publishing migration

Apply `0007_profile_publishing.sql` before serving this version. It adds four columns to `users` and preserves existing accounts. Administrative moderation remains separate from an owner's decision to pause publishing. Apply migrations through the trusted server connection and keep database credentials out of build output. Older application versions do not honor the new pause control. Avoid rolling back to one after anyone has paused a profile.

The Cloud build stages five font files under `apps/cloud/.card-fonts`. Its PNG route must trace the fonts and the platform-specific resvg package. Verify both the actual lettering and the 1200 × 630 dimensions in production. The smoke command also validates the repository link in SVGs and reconciles the seven daily totals.

## Supabase RLS

Keep RLS enabled on Cloud tables in the public schema. Public profile, card, and
leaderboard data must go through application routes, not direct Supabase client
table reads. If a later phase enables `SUPABASE_SERVICE_ROLE_KEY` for trusted
API routes or jobs, that key is server-only and must never be shipped to
browsers, the CLI, user config, or logs.

## Verification

Run:

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
NOWCODING_SMOKE_USERNAME=tianpeng-dev pnpm smoke:cloud https://nowcoding.cc
```
