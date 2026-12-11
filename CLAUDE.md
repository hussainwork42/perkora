# Perkora: handover notes for Claude

Read this first. It holds what earlier sessions learned while building Perkora, so a new session can carry on without the old chat.

## The product and the owner

- Perkora is a multi-tenant loyalty SaaS for independent cafés in Girne, North Cyprus: digital stamp/points cards, a counter terminal for staff, an owner dashboard and a customer wallet.
- Live at https://perkora.onrender.com. Render deploys `main` automatically.
- Owner: Hussain Abbas. He sells Perkora to cafés in person. He is not a developer: reply in plain English, short, with what changed for cafés and customers, not code details. He mostly tests on an iPhone (Safari), so check phone layouts.
- What the product does, for sales: [docs/FEATURES.md](docs/FEATURES.md). Sales demo: [docs/DEMO_GUIDE.md](docs/DEMO_GUIDE.md).

## Ground rules (from the original brief, still in force)

- Never put production credentials (admin password, secrets) in source code or docs. This repo is public.
- No invented testimonials, customer counts, company details, addresses or phone numbers.
- Never claim an integration, test or deployment that was not actually verified.
- Demo data must be entirely fictional. No fake discounts or fake urgency.
- Café accounts and customer accounts never mix: a user who owns or works at a café (`ctx.user.work`) cannot join a café as a customer; a user with customer cards cannot onboard or claim a café.

## Stack and layout

- Node ≥ 22.12, TypeScript, React 19 server-rendered pages plus small client "islands". esbuild build: `npm run build` (`tsx scripts/build.ts`).
- **`dist/` and `public/assets/` are committed.** Always run the build before committing, or the deploy ships old code.
- New island: register it in both `src/ui/islands/registry.server.ts` and `src/client/entry.tsx`. Islands get their text as props (they cannot use `L()`).
- Tailwind 4; café colours override CSS variables per subtree (`cafeTheme()` in `src/ui/cn.ts`).
- Own PostgreSQL driver in `src/server/db` (`db, one, many, maybeOne, tx`), Zod for input. SQL migrations in `migrations/` (001–009) run by `node dist/cli.cjs bootstrap` at start-up.
- Main code: routes in `src/server/routes/`, loyalty rules in `src/server/domain/loyalty.ts`, pages in `src/ui/pages/`, layouts in `src/ui/layouts/`.

## Languages

- Customer, auth and counter text: `t.*` from `src/shared/i18n/en.ts` and `tr.ts` (keep both in step).
- Owner and staff screens (dashboard, My café, onboarding, settings): written in English inside `L('…')` from `src/ui/L.tsx`. Turkish lives in `src/shared/i18n/owner-tr.ts`, keyed by the exact English text; `{0}`-style placeholders. **When you add or change owner-screen text, wrap it in `L()` and add or update its Turkish entry**, or it shows in English to Turkish users.
- Server-built text (flash messages, errors, page titles, insights) is translated where it is shown, by exact or template match; in route handlers use `ownerText(ctx.locale, 'English {0}', { 0: x })` from `src/shared/i18n/owner.ts`.
- Names a café types (rewards, offers) are never translated.
- Platform admin (`/admin`) is English-only.

## Run it locally

1. PostgreSQL 14+ with two databases, e.g. `perkora` and `perkora_test`.
2. `cp .env.example .env`, then set `DATABASE_URL`, `APP_SECRET`, `DEMO_MODE=true`, `DEMO_PASSWORD`, `TEST_DATABASE_URL`.
3. `npm run build`, then `node dist/cli.cjs bootstrap`, `npm run db:seed`, `npm start`.
4. `npm run demo:reset` restores the fictional demo café. Sign-in rate limits live in the `rate_limits` table; clear it if local testing gets blocked.

## Tests

- Unit and integration: `npm test` (143 passing at the last release). Needs `TEST_DATABASE_URL`.
- Browser (Playwright): `npm run test:e2e` (15 passing) against a running local server with fresh demo data. Do not rebuild while it runs (asset names change).
- Helper scripts in `scripts/dev/` take phone screenshots (`tour.mjs <outdir> <email|-> <width> <height> <paths…>`) and check overflow.
- Record results in [docs/TEST_REPORT.md](docs/TEST_REPORT.md).

## Deploy

- Push to `main` → Render builds and deploys. Check it finished with `gh api repos/hussainwork42/perkora/deployments?per_page=1`, then that deployment's `/statuses`.
- `render.yaml`: database `perkora-db` on the paid `basic-256mb` plan ($6/month). The web service is still `plan: free`, which sleeps after 15 minutes idle (the black "waking up" screen). Hussain plans to move it to Starter ($7/month); after he does, change `render.yaml` to match.
- Production settings are Render environment variables, never files in this repo. Password-reset and reply emails need the `SMTP_*`, `MAIL_FROM` and `NOTIFY_EMAIL` variables set on Render ([docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)).
- Do not change Hussain's Render billing or plans without his OK.

## Commits

- Commit as `Hussain Abbas`, with the same email as earlier commits in `git log`.
- Small, clear commit messages that say what changed for users.

## Where things stand (December 2026)

Recently shipped:

- Café previews for sales visits (`/admin/previews`, public `/p/:token`, claim in one tap) with the offered plan shown.
- My café page, dashboard in the café's colours, simpler Overview.
- Customer home with profile, stamps across cafés and upcoming offers.
- Stay signed in (400-day sliding session), back buttons, password reset by email.
- One-tap counter: Quick stamp, Undo (same person, same café, within 3 minutes), Add one more.
- Owner and staff screens in Turkish with an EN/TR switch.
- Demo café in Turkish: `/admin/demo` → Reset demo in Turkish (or `node dist/cli.cjs demo-reset tr`).
- WhatsApp help button on the owner Help page (needs `SUPPORT_WHATSAPP`); "draft" notice removed from the terms page.
- Café menu (`/dashboard/menu`, `src/server/domain/menu.ts`, `menu_items` table): add or paste items, sections, hide, reorder; shown on `/c/:slug#menu`, a Menu link on the card and `/wallet/:slug/menu`. Paste format is shared with the admin preview form. Lira prices whole (₺130), euros with cents.
- Preview extras on `/p/:token`: practice counter (`CounterDemo` island, nothing saved), example dashboard (labelled "Example"), cost calculator (`RewardCost` island, owner's own numbers only), offer ideas, the preview's menu. Opens are counted in `businesses.preview_views` (not the admin, not link-preview robots, not the same browser within 30 minutes) and shown on `/admin/previews`.

- Offer of the day (`settings.special`: title, details, from, until; `specialFor()` in `src/shared/schemas.ts`; a bad value falls back to none without resetting other settings). Set in My café (`POST /dashboard/cafe/special`), on every plan; shown on the card, the offers tab, the café page and the customer's home. Offers & campaigns links to it.
- Café card extras: offers starting in the next 14 days (`loadUpcomingOffers`), a menu peek, Find us (directions, call, Instagram). Customer home (`/wallet`): "Your cafés", then "More cafés on Perkora" (listed cafés the customer hasn't joined). The back arrow on wallet pages is `direct` (card → `/wallet`, tabs → card).

- Customer home redesign (`src/ui/pages/customer/WalletHome.tsx`): espresso "wallet" band with greeting (time of day, Asia/Famagusta) and one useful sentence; the customer's cafés as passes in café colours (stamp dots, status, today's offer, QR button to `/wallet/:slug/code`); "More cafés on Perkora" as a swipe row on phones, two columns from `sm`; offers as one list; scan another café. No profile box; the avatar links to `/account`.

- Café card, QR and counter redesign: `WalletLayout` takes a `stage` (a band continuing the café header: colour, darkened under a photo, paper for minimal) holding the main card; the card page groups challenges and offers in one "What's on" list and the menu with Find us in one panel; the offer of the day uses the café's second colour. `/wallet/:slug/code` is a full pass (no tabs). The counter has a band in the café's colours with a greeting, the offer of the day and today's numbers (`counterStats()` in `routes/terminal.tsx`, also returned by `/api/terminal/recent`), and a big scan button. The busy line after Add one more says "Saving…" (Undo keeps "Undoing…"). E2E reads the member code by `p.tracking-[0.12em]` on the QR page: keep that class.

Open items:

- Plan prices: the migrations seed Basic €9 and Premium €19; the live site (set in `/admin`) shows Basic €50 and Premium €75. Docs quote the live prices.
- Set the SMTP variables on Render so password-reset emails work live.
- Move the web service to Starter, then update `render.yaml`.
- Have a native speaker review the Turkish.
- Set `SUPPORT_WHATSAPP` on Render so the WhatsApp button shows on the owner Help page.
- Ideas offered but not started: Monday email summary for owners, more printables.

## Other docs

[GETTING_STARTED](docs/GETTING_STARTED.md) · [DEPLOYMENT](docs/DEPLOYMENT.md) · [KNOWN_LIMITATIONS](docs/KNOWN_LIMITATIONS.md) · [METRICS](docs/METRICS.md) · [TEST_REPORT](docs/TEST_REPORT.md) · [FEATURES](docs/FEATURES.md)
