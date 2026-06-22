# CitiFuel · AI Caller

Operator dashboard for launching and monitoring outbound **Vapi** AI sales calls.
CitiFuel (a brand of United Transport LLC) sells fuel cards to US trucking fleets;
operators use this console to dial leads with an existing Vapi assistant and watch
results stream back live.

> The voice agent already lives in Vapi (assistant **"Pre Sales ENG" = Alexandra**).
> This app **only triggers** assistants and **displays** results — no voice logic here.

---

## Tech

- **Next.js 14** (App Router) · React 18 · TypeScript · TailwindCSS
- **Prisma** ORM — SQLite locally, swap to Postgres for production
- Server-side API routes hold every secret (Vapi key + assistant IDs never reach the client)
- Deploy target: Vercel or Railway

## Design

"Dispatch console" dark theme — `bg #0A0E14`, panels `#111722`, borders `#222D3D`,
fuel-orange accent `#F97316`, monospace for all data (phone, duration, cost, time),
pulsing neon dots on live calls, fully responsive (sidebar collapses under `md`),
with explicit empty / loading / error states.

---

## Quick start

```bash
cp .env.example .env       # then fill in the Vapi values
npm install                # also runs `prisma generate`
npm run db:push            # create the SQLite schema (dev.db)
npm run db:seed            # optional: sample Do-Not-Call entry
npm run dev                # http://localhost:3000
```

The dashboard boots even without Vapi credentials — you just can't place a real
call until `VAPI_API_KEY`, `VAPI_PHONE_NUMBER_ID` and the assistant id are set.

## Environment (`.env`)

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | `file:./dev.db` for SQLite, or a Postgres URL |
| `VAPI_API_KEY` | Vapi private API key (server only) |
| `VAPI_PHONE_NUMBER_ID` | Vapi phone number to dial from |
| `VAPI_ASSISTANT_PRESALES_EN` | assistant id for `pre_sales_en` |
| `VAPI_ASSISTANT_REMINDER_EN` | assistant id for `reminder_en` |
| `VAPI_ASSISTANT_REMINDER_RU` | assistant id for `reminder_ru` |
| `VAPI_ASSISTANT_COLLECTION_EN` | assistant id for `collection_en` |
| `VAPI_ASSISTANT_COLLECTION_RU` | assistant id for `collection_ru` |
| `VAPI_ASSISTANT_SALES_UZ` | assistant id for `sales_uz` |
| `VAPI_WEBHOOK_SECRET` | shared secret verifying incoming webhooks |
| `CITIFUEL_CREDIT_BALANCE` | optional starting credit balance for the stats strip |

## API routes

| Method & path | Description |
| --- | --- |
| `GET /api/calls?limit=50` | recent calls, newest first |
| `POST /api/calls/start` | validate → DNC check → Vapi create call → persist |
| `POST /api/vapi/webhook` | Vapi server messages (`status-update`, `end-of-call-report`) |
| `GET /api/stats` | dashboard strip metrics |

### `POST /api/calls/start` body

```json
{ "name": "John Smith", "company": "Acme Logistics", "email": "john@acme.com",
  "phone": "+14155552671", "assistantKey": "pre_sales_en" }
```

The phone is normalized to E.164 and checked against the **Do-Not-Call** list before
dialing. Calls Vapi: `POST https://api.vapi.ai/call` with `assistantId`,
`phoneNumberId`, `customer.{number,name}` and
`assistantOverrides.variableValues.{customer_name, company_name, email}`
(these map to `{{customer_name}}` etc. inside the assistant prompt).

## Wiring the webhook in Vapi

1. Deploy the app (or expose `localhost` via a tunnel, e.g. `ngrok http 3000`).
2. In Vapi → your assistant → **Advanced → Server URL**, set:
   `https://YOUR_HOST/api/vapi/webhook`
3. Add a header `x-vapi-secret: <same value as VAPI_WEBHOOK_SECRET>`.

The webhook updates `Call.status` on `status-update` and fills
`endedAt / durationSec / recordingUrl / transcript / summary / cost / endedReason`
and a derived `outcome` on `end-of-call-report`.

## Deploying on Postgres

1. In `prisma/schema.prisma` set `provider = "postgresql"`.
2. Set `DATABASE_URL` to your Postgres connection string.
3. `npx prisma migrate deploy` (or `prisma db push`).
4. Deploy to Vercel/Railway and set all env vars in the project settings.
