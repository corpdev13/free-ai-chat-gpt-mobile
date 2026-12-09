# Orbit — NVIDIA NIM powered AI workspace

A mobile-first, installable PWA foundation for a private AI assistant. The repository uses Next.js App Router, Supabase Auth/Postgres, and a server-only NVIDIA NIM streaming endpoint. Provider credentials never enter the browser bundle.

## Current implementation

- Supabase email/password sign-up and sign-in; email confirmation is handled through the callback route when enabled in Supabase.
- Authenticated `POST /api/chat` endpoint proxies OpenAI-compatible streaming chat completions to NVIDIA NIM.
- Model ID is set by server env `NVIDIA_MODEL` or passed by the authenticated client; availability depends on the configured NVIDIA account/catalog.
- SQL migration for profiles, conversations, messages, projects, memories, settings, usage records, indexes, constraints, trigger, and row-level security.
- Responsive mobile chat UI, PWA manifest, app icon, health endpoint, environment template.

This is a working application foundation, not a claim that unimplemented integrations are complete. Images, MCP tools, document uploads/RAG, scheduled workers, database-backed conversation persistence, fallback providers, and voice are not yet implemented. Those require additional external services and separate security-focused work; their absence is called out rather than represented as functional buttons.

## Requirements

- Node.js 20.9 or newer (required by the selected Next.js release line)
- npm
- A Supabase project
- An NVIDIA NIM API key and a model enabled for that account to generate responses

## Local setup

```bash
cp .env.example .env.local
npm install
```

Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NVIDIA_API_KEY`, and `NVIDIA_MODEL` in `.env.local`. `NVIDIA_BASE_URL` defaults to `https://integrate.api.nvidia.com/v1`. Never prefix a secret with `NEXT_PUBLIC_` and never commit `.env.local`.

Apply the database migration with the Supabase CLI linked to your project:

```bash
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase db push
```

Or apply `supabase/migrations/202612090001_initial_schema.sql` in the Supabase SQL editor. Configure Supabase Auth URL settings to include your local URL and production callback `${APP_URL}/auth/callback`. Configure email confirmation and password policies in the Supabase dashboard.

Run the app and checks:

```bash
npm run dev
npm run typecheck
npm run lint
npm run build
```

Open `http://localhost:3000`. If provider credentials are absent, sign-in can still be developed against Supabase but `/api/chat` returns a clear configuration error. Check `/api/health` for service configuration status; it does not verify provider credentials or make a paid inference request.

## NVIDIA NIM

The server posts to `${NVIDIA_BASE_URL}/chat/completions` with `Authorization: Bearer ...`, `stream: true`, and the OpenAI-compatible messages format. Set `NVIDIA_MODEL` to a model ID currently available in your NVIDIA account at [build.nvidia.com](https://build.nvidia.com/) or discover models from the configured provider API. Catalog, capability, rate-limit, and account availability can change. This implementation deliberately does not assert that a particular model or usage tier is free.

The chat route authenticates using Supabase `getUser()`, validates payload size and roles, streams the upstream SSE body, does not log prompts or tokens, and maps provider failures to safe client-facing messages. Upstream is currently NVIDIA-only: no automatic fallback is configured, so it will never silently switch to a paid model. Add distributed rate limiting before exposing the service publicly.

## Deployment

Deploy the Next.js project on Vercel or another Node-compatible host. Configure all required environment variables in the platform's server environment; only the Supabase URL and anon key are public. Set `APP_URL` to the canonical deployment origin and configure Supabase Auth redirect URLs accordingly. Apply migrations before serving users. Keep `SUPABASE_SERVICE_ROLE_KEY` out of client code and do not use it unless a server operation genuinely requires elevated access.

`/api/health` reports whether Supabase env and NVIDIA key env exist. It does not disclose secrets or promise live provider health. Background schedules need a persistent external worker/queue; serverless function invocations alone are not a durable scheduler.

## Security notes

- Supabase RLS scopes personal rows by `auth.uid()`; message policies also verify ownership of the parent conversation.
- The service-role key and NVIDIA key are server-only. Never pass either to browser code.
- This initial migration has no document storage buckets, credential encryption service, or external connector secret tables.
- Configure Supabase email verification, redirect allowlists, rate limits, backups, and monitoring for production.
- Configure application-level distributed request limits and abuse monitoring before public launch.

## PWA

The manifest and SVG icon enable install metadata and standalone display. Static assets can be cached by the browser; this foundation intentionally does not cache private conversations, credentials, or API responses offline. Configure HTTPS for installation. iOS installation is through Safari's Share → Add to Home Screen; platform splash behavior depends on iOS and icon metadata.

## License

MIT. See [LICENSE](LICENSE).
