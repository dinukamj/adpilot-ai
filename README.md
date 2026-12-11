# AdPilot

A chat-based marketing analyst for Meta (Facebook and Instagram) Ads that proposes changes for your approval instead of making them on its own.

![Screenshot](docs/screenshot.png)

## What it does

- Connects a Meta Ads account with OAuth and answers plain-English questions about campaigns, spend and conversions using live data.
- Flags wasted spend (high spend with no conversions, or a cost per conversion far above the account average).
- Turns suggested changes (pause a campaign, change a budget) into proposals with a dry-run preview. Nothing is applied until you click Approve.
- Logs every proposed, applied and undone action in an audit trail, with one-click undo that restores the captured before-state.
- Includes a demo mode with a mock ad account and a scripted agent, so the full analyse, propose, approve and undo flow works with no API keys.
- Supports email and password accounts, Free, Pro and Premium plans, and optional Stripe billing.

## Built with

- Next.js 16 (App Router), React 19, TypeScript
- Tailwind CSS
- Anthropic Messages API with tool use (optional; demo mode works without it)
- Meta Marketing API (Graph API)
- PostgreSQL via `pg`, with a local JSON file fallback for development
- Stripe (optional)

## Getting started

Requires Node.js 20 or newer.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000 and click **Try the demo**. No keys are needed for the demo.

### Environment variables

All are optional for local demo use. See `.env.example` for the full list.

| Variable | Purpose |
| --- | --- |
| `ANTHROPIC_API_KEY` | Enables the real AI model for chat. Without it, a scripted demo agent is used. |
| `ADPILOT_MODEL` | Optional model override. |
| `META_APP_ID`, `META_APP_SECRET`, `META_REDIRECT_URI`, `META_GRAPH_VERSION` | Real Meta Ads connection. Create an app at developers.facebook.com, add the Marketing API product and register the redirect URI (for example `http://localhost:3000/api/meta/callback`). |
| `APP_BASE_URL` | Base URL used for redirects. |
| `DATABASE_URL`, `PGSSL` | Use PostgreSQL instead of the local JSON store. The schema is created on first run. |
| `TOKEN_ENC_KEY` | 64 hex characters used to encrypt stored OAuth tokens (AES-256-GCM). Generate with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_PRO`, `STRIPE_PRICE_PREMIUM` | Stripe billing. If unset, a development "instant upgrade" path is used outside production. |
| `BILLING_DEV_MODE` | Set to `1` to allow the instant-upgrade path in production for testing. |

The Meta scopes requested are `ads_read` and `ads_management`. While the Meta app is in development mode only its admins and test users can connect.

## How it works

- `lib/anthropic.ts` runs a manual tool-use loop so write actions can be intercepted.
- `lib/tools.ts` defines two kinds of tools. Read tools (`list_ad_accounts`, `get_campaigns`, `get_performance`, `find_wasted_spend`) run immediately. Propose tools (`propose_pause_campaign`, `propose_budget_change`) only record a pending audit entry with a dry-run preview.
- Approving a proposal calls `/api/actions/execute`, which captures the before-state and then writes to Meta. `/api/actions/undo` restores that state.
- The model never receives the OAuth token. Tokens stay server-side and are encrypted at rest.
- `lib/db.ts` picks PostgreSQL (`lib/stores/pg.ts`) when `DATABASE_URL` is set and a JSON file in `.data/` (`lib/stores/json.ts`) otherwise.
- Applying changes to a real (non-demo) ad account requires the Premium plan. Demo mode is always fully interactive.

## License

MIT
