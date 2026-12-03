# Test report

**Run date:** 3 December 2026 (tenth release: café menu, café preview extras, preview open tracking). Unit and integration 162/162 (new: `tests/unit/menu.test.ts`, `tests/integration/menu.test.ts`), end-to-end 15/15 on fresh demo data. Checked by hand in phone screenshots (iPhone 13 size, English and Turkish) and at 1366 px: the preview with the practice counter in each state, example dashboard, calculator, offer ideas and menu; the owner's menu page and My café; the customer café page, card and menu page; home, features and pricing pages. No browser console errors. One flaky run: step 11 of `demo-flow` (staff look Maya up again to redeem) timed out in two runs in a row, then passed in four runs in a row with the same build; the same step passed on the previous release. Watch for it if it comes back.

**Previous runs:** 3 December 2026 (ninth release: demo café in Turkish, WhatsApp help button; 143/143 and 15/15), 1 December 2026 (eighth release: one-tap counter with Undo; owner and staff screens in Turkish).

**Environment:**

- Node.js 22 on Linux
- PostgreSQL 16 on localhost
- Chromium through Playwright (end-to-end tests)
- Python OpenCV, used as an independent QR reader

| Suite | Command | Tests | Passed | Failed |
|---|---|---:|---:|---:|
| Unit (incl. Turkish owner-screen dictionary) | `npm run test:unit` | 26 | 26 | 0 |
| Loyalty engine (integration, real PostgreSQL) | `npm run test:integration` | 43 | 43 | 0 |
| New features: referrals, plans (integration) | `npm run test:integration` | 6 | 6 | 0 |
| HTTP: auth, roles, tenancy, CSRF, new pages, counter Undo, Turkish dashboard (integration) | `npm run test:integration` | 36 | 36 | 0 |
| Email: SMTP client, new-message alert, admin replies (integration, local fake mail server) | `npm run test:integration` | 4 | 4 | 0 |
| Café previews: create, hide, open, claim, plan choice (integration) | `npm run test:integration` | 12 | 12 | 0 |
| My café, café colours, staying signed in, café and customer accounts kept apart, customer home and offers (integration) | `npm run test:integration` | 11 | 11 | 0 |
| Forgotten passwords by email (integration, local fake mail server) | `npm run test:integration` | 5 | 5 | 0 |
| **Unit and integration total** | `npm test` | **143** | **143** | **0** |
| Browser: 15-step sales demo | `npm run test:e2e` | 11 steps | 11 | 0 |
| Browser: email-only sign-up, onboarding, café look and a referral | `npm run test:e2e` | 1 | 1 | 0 |
| Browser: camera scanning (staff terminal and customer) | `npm run test:e2e` | 2 | 2 | 0 |
| TypeScript | `npm run typecheck` | — | clean | — |

## How each suite runs

- **Integration tests** run against a real PostgreSQL database (`perkora_test`) that each test file resets. Nothing is mocked: the same SQL, transactions and locks run as in production.
- **Concurrency tests** fire real parallel requests at the database. They cover double-clicks with one idempotency key, two counters serving the same member, and two redemptions of one reward.
- **End-to-end tests** drive three separate browser sessions (customer, staff and owner) against the running server and the freshly reset demo café.

## What is covered

### Authentication and roles

- Registering needs only an email and a password (8+ characters), signs the user in, and sign-out works. The name comes from the email until the person adds one.
- Invalid credentials are rejected.
- Passwords are stored as scrypt hashes, never as plain text.
- Protected pages require sign-in.
- Sign-in attempts are rate limited per account.
- Staff cannot reach owner-only pages or platform administration.
- Staff cannot correct balances without the matching permission.
- Customers cannot award themselves credit or use staff tools.
- A customer can only fetch QR state for their own membership.

### Tenant isolation

**Over HTTP:**

- Café A cannot open café B's customers, rewards or programmes.
- Café A's analytics and transactions contain only café A data.
- The terminal cannot find, award or redeem for another café's member.
- A signed QR token from another café is refused.
- Tampered and expired tokens are refused.
- A café-selection cookie cannot switch into a café the user does not belong to.

**In the engine:**

- A café cannot award, redeem or adjust for another café's member.
- A suspended café cannot award credit.
- A customer keeps separate balances at two cafés.

### Request forgery and headers

- State-changing requests without the CSRF token are refused.
- Cross-site posts are refused even when they carry a token.
- Security headers are present.

### Stamp cards

- The configured number of stamps is awarded, and one verified visit is recorded.
- A quantity above the per-purchase maximum is rejected with no side effects.
- The reward unlocks exactly at the threshold, and extra stamps carry over.
- When a purchase was already discounted by another promotion and the programme does not combine with promotions, the award is refused.

### Duplicate protection

- The same idempotency key never awards twice.
- Concurrent double-clicks produce exactly one award.
- Two counters awarding the same member at once both succeed without deadlock.
- A purchase reference earns credit only once.
- A second award moments later needs explicit confirmation.

### Redemption

- A held reward redeems once, and a repeat is rejected.
- With concurrent attempts on one reward, exactly one succeeds.
- Expired rewards cannot be redeemed.
- Voucher expiry falls at the end of the local day in the café's timezone.

### Points

- Arithmetic uses integers on minor units, rounding down.
- An amount in another currency is refused, not converted.
- Insufficient points block redemption, and nothing is deducted.
- A redemption deducts exactly the cost, atomically.
- A redemption that fails a limit check leaves the balance untouched.
- An inactive reward cannot be redeemed.

### Corrections

- A reversal adds a record instead of deleting, and cannot be repeated.
- Reversing the stamp that completed a card cancels the unused reward first.
- Credits already spent on a redeemed reward cannot be reversed automatically.
- A mistaken redemption can be reversed, which returns the reward.
- Manual adjustments are audited and cannot take a balance below zero.
- The transaction history reconciles with every balance after a mixed workload.

### Challenges, campaigns, referrals and birthdays

**Challenges:**

- Visits on three local days in a week complete the challenge once.
- Repeated awards within one visit do not advance a streak.
- Days follow the café's timezone.
- Draft and ended challenges award nothing.

**Campaigns:**

- Drafts are not applied, and expired campaigns issue nothing.
- Weekday and time windows are evaluated in local time.
- Per-customer limits are enforced.
- The welcome offer is issued once.
- Win-back distribution targets only inactive members and never duplicates.
- Draft campaigns cannot distribute.

**Referrals:**

- A referral qualifies only after the new member's first verified visit, and only once.
- Self-referral is blocked.
- Per-referrer limits are enforced.

**Birthdays:**

- A birthday reward is issued once per year, inside the configured window.

### Team and account flows (HTTP)

- An owner invites staff, only the invited email can accept, and the new staff member can then use the terminal.
- A customer added at the counter claims their membership with a one-time link.
- A customer can export and delete their account.
- A draft campaign is hidden from customers, and a published one is shown.

### Second release (November 2026)

**Camera scanning:**

- Perkora now reads QR codes with its own decoder, so scanning no longer depends on a browser feature that iPhones and most laptops lack.
- Unit tests decode perfect and damaged codes at all error-correction levels, and camera-like frames that are rotated, tilted, unevenly lit and noisy. A frame without a code never produces a result.
- Browser tests film a customer's live QR code with a simulated camera; the staff terminal finds the customer. A second test scans a café's counter code from the customer side and lands on the join page.
- During development the decoder read 95% of 320 randomly distorted test frames in a single frame each (the misses were codes cut off by the frame edge or about 2 pixels per module), with no wrong results. The scanner reads several frames a second, so a scan usually succeeds within a second or two.

**Referrals:**

- Rewarding on join pays the inviter at once, and only once; rewarding on first visit waits for a verified purchase.
- The friend's reward can be "nothing". The per-member limit applies. Turning the programme off stops new rewards.
- Referrals work on the Basic plan.
- Over HTTP: only the owner can change the settings, invalid amounts are refused, and the customer's invite page shows the right wording and the WhatsApp button.

**Plans:** exactly two active plans (Basic €9, Premium €19 recommended). The migration moves existing cafés from Starter to Basic and from Growth to Premium; this was also run against a copy of the previous database, including a non-demo café.

**Messages:** a contact message is saved, café owners can't read it, the platform admin sees it with a "new" count and can mark it as replied.

**Navigation and sign-up:** the start page links to every café and customer path, the logo leads home, the sign-up pages switch between customer and café accounts, and the café list shows only active cafés that opted in, with search.

**Café look:** layout, stamp design and welcome message are saved and shown on the join page; unknown values fall back to safe defaults. The onboarding browser test uploads a banner photo (resized in the browser before upload) and checks it on the public page.

**Campaign names:** any name is accepted ("Student exam week").

### Eighth release (December 2026)

**One-tap counter.** With "Quick stamp" on (the default, remembered per device), scanning or finding a customer adds one stamp straight away and shows a large ✓ with the customer's name, the card's progress, **Undo**, **Add one more** and **Open their card**. Scanning does not stamp automatically when a reward is waiting (the card opens with a note) or when the café has more than one stamp card. On the card, Add stamp is one tap; "More options" opens the full sheet (quantity, receipt number, other promotion). Tested over HTTP: Undo works for the person who added the stamp, only at their café, within 3 minutes and only once; customers and other cafés are refused; undoing the stamp that completed a card cancels the unused reward; an undone stamp no longer triggers the double-scan warning. Tested in the browser: scan → stamped → Undo → one-tap Add stamp; switching Quick stamp off brings back the confirm sheet.

**Owner and staff screens in Turkish.** The dashboard, My café, onboarding, settings, team, subscription and help pages follow the EN/TR switch (bottom of the menu; on phones, in the ☰ menu). Page titles, flash messages, form errors and counter error messages are translated too, and dates and numbers use Turkish formats. Defaults created during onboarding (card name, first reward, qualifying purchase) are created in the owner's language. Tested: every dictionary entry keeps only placeholders the English text has; text built elsewhere is matched by template; a Turkish owner sees Turkish menu, title, "Renkler güncellendi." after saving and a Turkish counter error; switching back to English works. Checked by hand with Turkish screenshots of onboarding, Overview, My café, Customers, Help and the counter.

### Seventh release (December 2026)

**Café and customer accounts never mix.** A café account (owner or staff) has no loyalty cards: the wallet sends it to its dashboard, café pages show "You're signed in with a café account" instead of a join form, and joining is refused on the server too. The demo café's "try it" button no longer replaces a signed-in person with a demo guest (this was how an owner could suddenly find themselves a customer). A customer account with loyalty cards can't set up or claim a café with the same email; it is asked to use a separate email.

### Sixth release (November 2026)

**Forgotten passwords:** "Forgot your password?" on the sign-in page. Unknown and demo emails get the same answer and no email; the email is in the person's own language; only a hash of the link's token is stored; the link works once and for one hour; at most three links an hour go to one account; resetting signs the person in here and out everywhere else, the old password stops working. Tested with a local fake mail server, **not against a real mail provider** — request one reset for your own account after adding the settings.

### Fifth release (November 2026)

**Staying signed in:** the session cookie lasts 400 days and renews itself on use, so people stay signed in until they sign out. Opening the site while signed in goes straight to the café dashboard or the customer's cards (`/?site` still shows the website).

**Never stuck as a customer:** anyone who owns or works at a café sees a bar on every customer page (their cards, account, café pages) that takes them back to their dashboard or counter; on their own café's page they see "This is your café" instead of a join form. Every page that isn't a starting point has an in-app back button (installed on the home screen there is no browser back button); it goes back in history, or to a parent page when opened directly.

**My café:** owners only (staff are refused). Logo, photo, colours, welcome line and location are saved from the page; invalid colours and an empty upload are refused; extra rewards can be removed, the main card reward cannot. The dashboard uses the café's colours, with the main colour darkened where needed so white text stays readable (WCAG contrast 4.6:1 or better).

**Overview:** a new café sees a four-step "Get started" list; established cafés (10+ customers and stamps given) don't.

**Customer home:** shows each card's progress, closest to a reward first, and public offers from listed Perkora cafés that are on now or start within 14 days. Private offers (win-back, birthday, referral, or aimed at a customer group) are never shown there.

**Previews:** the admin picks the plan; the preview shows that plan's exact price and the trial starts on it. An unknown plan is refused.

**Privacy policy:** rewritten as a complete, plain-language policy; it has not been reviewed by a lawyer.

### Fourth release (November 2026)

**Café previews:** only the platform admin can create, edit or delete one; invalid input is refused with clear errors. A preview is not in the public café list, nobody can join it, its page is marked noindex and shows no claim button to strangers; a wrong link is a 404. The owner who opens the link sees their card, poster and café list entry, and only their browser lists the café. The admin and the shared demo accounts cannot claim a preview. Claiming with an email and a password creates the account, makes them the owner, starts a 30-day trial and puts the card live; customers can then join and the café appears in the public list. A second claim is refused without creating an account, and the admin can no longer edit or delete it. Checked by hand in Chromium at 390 px and 1280 px: colours are taken from an uploaded logo, the flow works end to end in English and Turkish.

**Sign-in:** separate tabs for customers and cafés, opened on the café tab when coming from café pages; the phone menu is split into "For cafés" and "For customers".

### Third release (November 2026)

**Sign-up:** customers and café owners register with an email and a password only (8+ characters). The browser test checks there is no name field on either form and that the member list and counter screen show a name taken from the email.

**Replies to website messages:** with email set up, the admin's reply is sent over SMTP to the visitor and recorded as *emailed*; a refused login is recorded as *not sent* with the reason, not hidden. New messages are forwarded to the team with the visitor as Reply-To. Tested against a local fake mail server: UTF-8 bodies, encoded subjects, dot-stuffing and header injection. Without email set up, the reply opens already written in the admin's email app or WhatsApp. **Not tested against a real mail provider** — send one test reply after adding the settings.

**Mobile:** every customer, owner, staff and admin page was opened at 390 px wide and checked for sideways scrolling; three layouts that pushed the page sideways were fixed (team, café look, transactions). The menu on the home page now opens full screen above the page instead of inside the header.

### Unit tests

- **Member QR tokens:** round-trip, expiry, tamper rejection, extraction from a scanned URL.
- **QR encoder:** version selection and SVG output, plus decoding by OpenCV at all four error-correction levels, including Turkish characters and € and ₺ symbols.
- **Money:** typed amounts are parsed into integer minor units, and EUR and TRY are formatted without conversion.
- **Privacy:** staff see a shortened name (first name and last initial).
- **Calendar:** ISO weeks, and Northern Cyprus time across the October daylight-saving change.
- **Security helpers:** scrypt salting, the unambiguous member-code alphabet, CSV formula neutralisation, Turkish-aware slugs.
- **Database driver:** parameter serialisation, and parsing of the connection string including `sslmode`.
- **Localisation:** the Turkish and English dictionaries have identical keys; interpolation and plurals work.

### Browser: the 15-step sales demo

`tests/e2e/demo-flow.test.ts` follows [DEMO_GUIDE.md](DEMO_GUIDE.md) end to end:

1. The website opens.
2. A new customer joins the demo café.
3. The customer sees their card and rotating QR code.
4. Staff find the customer by member code and award a stamp, with confirmation.
5. The customer's card shows the new balance.
6. Staff award Maya the stamp that unlocks her reward.
7. Staff redeem the reward.
8. The redemption appears in transaction history.
9. The analytics reflect the new activity.
10. The owner creates a reward and publishes a campaign.
11. The customer sees the new offer and reward.

### Browser: onboarding

`tests/e2e/onboarding.test.ts` covers a new owner who:

- signs up with only an email and a password, and stops partway through onboarding;
- signs back in and resumes at the right step;
- finishes onboarding, downloads the QR poster and activates the café;
- serves the café's first customer at the terminal.

## Issues found and fixed during testing

- **Mobile menu overlapping the page.** The blurred header trapped the full-screen menu inside its own height, so the menu text ran over the page. The menu now opens above everything.
- **Pages scrolling sideways on phones.** A file picker and wide tables could push some owner pages wider than the screen; a hidden table header made the transactions page 900 px wide. Fixed; secondary table columns step aside on phones.

- **Deadlock between counters.** Two terminals awarding the same member could deadlock. Fixed by switching to `FOR NO KEY UPDATE` row locks; covered by a test.
- **Audit-log crash.** Some audit inserts failed with a PostgreSQL type-inference error (`42P08`) when activating a café or joining a team. Fixed.
- **Offers shown to the wrong members.** Segment-targeted offers were shown to every member in the wallet. They are now filtered per member.
- **Time-dependent demo test.** The demo café's weekday-afternoon double-stamp offer made one browser test fail between 14:00 and 17:00 local time. The test now accounts for the offer being live.
- **Arbitrary CSS classes with commas.** Layouts using `grid-cols-[minmax(0,1fr)_340px]` were missing from the stylesheet, so some two-column pages stacked. The build now picks these up.
- **Banner logo hidden.** In the photo-banner layout the café logo slid behind the photo. Fixed.
- **Test database safety.** The test helper could fall back to an exported `DATABASE_URL` and wipe it. Tests now use only `TEST_DATABASE_URL` and refuse any database whose name does not end in `_test`.
- **QR test flakiness.** OpenCV's detector is scale-sensitive (about 0.6% misreads at a single scale). The test now tries several scales; the encoder itself was correct.

## Not tested (see KNOWN_LIMITATIONS.md)

- Camera scanning on physical phones and tablets. It is tested with a simulated camera in Chromium; try it on the café's own device before relying on it.
- Email against a real mail provider (tested only with a local fake SMTP server). SMS, push notifications and payments are not integrated.
- Load beyond a single small server.
- Screen readers. Semantic markup, labels, focus states and contrast were checked by hand, but no assistive-technology audit has been done.
