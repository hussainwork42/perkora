/**
 * What customers see beyond the stamp card: the offer of the day (set by the owner on any plan),
 * offers that start soon, the menu and "Find us" on the card; the customer's home with their own
 * cafés and the cafés they haven't joined; and the card's back arrow going to their cafés.
 */
import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { closePool, db, makeCafe, one, resetDb, type TestCafe } from '../helpers';

const { createApp } = await import('../../src/server/app');
const { hashPassword } = await import('../../src/server/auth/crypto');
const { localDate, addDays } = await import('../../src/shared/time');
const { parseSettings, specialFor } = await import('../../src/shared/schemas');

let server: http.Server;
let base = '';

class Client {
  cookies = new Map<string, string>();
  async req(method: string, path: string, form?: Record<string, string>) {
    const headers: Record<string, string> = { cookie: [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; '), origin: base, 'user-agent': 'Mozilla/5.0 (iPhone) Safari/604.1' };
    let body: string | undefined;
    if (form) {
      headers['content-type'] = 'application/x-www-form-urlencoded';
      body = new URLSearchParams({ _csrf: this.cookies.get('pk_csrf') ?? '', ...form }).toString();
    }
    const res = await fetch(base + path, { method, headers, body, redirect: 'manual' });
    for (const c of res.headers.getSetCookie()) {
      const [pair] = c.split(';');
      const i = pair.indexOf('=');
      if (/Max-Age=0/.test(c)) this.cookies.delete(pair.slice(0, i));
      else this.cookies.set(pair.slice(0, i), pair.slice(i + 1));
    }
    return { status: res.status, text: await res.text(), location: res.headers.get('location') };
  }
  get(path: string) {
    return this.req('GET', path);
  }
  async post(path: string, form: Record<string, string> = {}) {
    if (!this.cookies.has('pk_csrf')) await this.get('/');
    return this.req('POST', path, form);
  }
  async follow(path: string, form: Record<string, string> = {}) {
    const r = await this.post(path, form);
    assert.equal(r.status, 303, `${path} → ${r.status}`);
    return this.get(r.location!);
  }
}

const PASSWORD = 'special-owner-pass-123';
const TZ = 'Asia/Famagusta';
let home: TestCafe;
let other: TestCafe;
let hidden: TestCafe;
const slugs: Record<string, string> = {};
const owner = new Client();
const customer = new Client();
const today = () => localDate(new Date(), TZ);

before(async () => {
  await resetDb();
  server = http.createServer(createApp());
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  home = await makeCafe({ name: 'Harbour Special Test' });
  other = await makeCafe({ name: 'Castle View Test' });
  hidden = await makeCafe({ name: 'Unlisted Corner Test' });
  await db.query(`update businesses set list_in_directory = true, city = 'Girne' where id = any($1::uuid[])`, [[home.businessId, other.businessId]]);
  await db.query(`update businesses set list_in_directory = false where id = $1`, [hidden.businessId]);
  await db.query(`update businesses set address = 'Harbour Road 5', city = 'Girne', phone = '+90 533 000 00 00', website = 'https://instagram.com/harbourtest' where id = $1`, [home.businessId]);
  for (const c of [home, other, hidden]) slugs[c.businessId] = (await one(db, 'select slug from businesses where id = $1', [c.businessId])).slug;
  const email = (await one(db, 'select email from users where id = $1', [home.ownerId])).email;
  await db.query('insert into user_credentials (user_id, password_hash) values ($1, $2)', [home.ownerId, await hashPassword(PASSWORD)]);
  await owner.get('/sign-in');
  assert.equal((await owner.post('/sign-in', { email, password: PASSWORD })).status, 303);
  // the customer joins the first café only
  await customer.get(`/c/${slugs[home.businessId]}`);
  assert.equal((await customer.post(`/c/${slugs[home.businessId]}/join`, { email: 'special.customer@example.com', password: 'special-customer-1' })).status, 303);
});
after(async () => {
  server?.close();
  await closePool();
});

describe('offer of the day', () => {
  test('a broken value never resets the café’s other settings', () => {
    const s = parseSettings({ tagline: 'By the harbour', special: { title: '' } });
    assert.equal(s.tagline, 'By the harbour');
    assert.equal(s.special, null);
    const ok = { title: 'Pistachio latte', details: '', from: '2026-12-03', until: '2026-12-05' };
    assert.equal(specialFor(ok, '2026-12-02'), null);
    assert.equal(specialFor(ok, '2026-12-03')?.title, 'Pistachio latte');
    assert.equal(specialFor(ok, '2026-12-05')?.title, 'Pistachio latte');
    assert.equal(specialFor(ok, '2026-12-06'), null);
  });

  test('the owner posts it from My café, with clear errors for bad dates', async () => {
    let r = await owner.get('/dashboard/cafe');
    assert.match(r.text, /Offer of the day/);
    r = await owner.follow('/dashboard/cafe/special', { title: '', from: today(), until: today() });
    assert.match(r.text, /Write what’s on offer/);
    r = await owner.follow('/dashboard/cafe/special', { title: 'Too late', from: addDays(today(), -1), until: today() });
    assert.match(r.text, /Choose a start date from today/);
    r = await owner.follow('/dashboard/cafe/special', { title: 'Backwards', from: today(), until: addDays(today(), -1) });
    assert.match(r.text, /The end date must be on or after the start/);
    r = await owner.follow('/dashboard/cafe/special', { title: '  Pistachio   latte ', details: 'While it lasts.', from: today(), until: addDays(today(), 2) });
    assert.match(r.text, /Offer of the day is live/);
    assert.match(r.text, /“Pistachio latte”/);
    const saved = parseSettings((await one(db, 'select settings from businesses where id = $1', [home.businessId])).settings).special;
    assert.deepEqual(saved, { title: 'Pistachio latte', details: 'While it lasts.', from: today(), until: addDays(today(), 2) });
  });

  test('customers see it on their card, the café page, the offers tab and their home', async () => {
    const slug = slugs[home.businessId];
    for (const path of [`/wallet/${slug}`, `/wallet/${slug}/offers`, '/wallet']) {
      const r = await customer.get(path);
      assert.equal(r.status, 200, path);
      assert.match(r.text, /Pistachio latte/, path);
    }
    const page = await new Client().get(`/c/${slug}`);
    assert.match(page.text, /Offer of the day/);
    assert.match(page.text, /While it lasts/);
  });

  test('a café on any plan can post it', async () => {
    await db.query(`update subscriptions set plan_id = 'basic' where business_id = $1`, [home.businessId]);
    const r = await owner.follow('/dashboard/cafe/special', { title: 'Cheesecake is back', from: today(), until: today() });
    assert.match(r.text, /Offer of the day is live/);
    assert.match((await customer.get(`/wallet/${slugs[home.businessId]}`)).text, /Cheesecake is back[\s\S]*Today only|Today only[\s\S]*Cheesecake is back/);
    await db.query(`update subscriptions set plan_id = 'premium' where business_id = $1`, [home.businessId]);
  });

  test('a scheduled one waits for its start date, and a removed one disappears', async () => {
    let r = await owner.follow('/dashboard/cafe/special', { title: 'Weekend waffles', from: addDays(today(), 2), until: addDays(today(), 3) });
    assert.match(r.text, /It shows from the start date/);
    assert.doesNotMatch((await customer.get(`/wallet/${slugs[home.businessId]}`)).text, /Weekend waffles/);
    r = await owner.follow('/dashboard/cafe/special', { remove: '1' });
    assert.match(r.text, /Offer of the day removed/);
    assert.equal(parseSettings((await one(db, 'select settings from businesses where id = $1', [home.businessId])).settings).special, null);
  });
});

describe('the café card shows more than the stamps', () => {
  test('offers that start soon show as coming soon', async () => {
    await db.query(
      `insert into campaigns (business_id, name, description, campaign_type, status, start_date, end_date, benefit, is_public, target_segment, published_at)
       values ($1, 'Double Stamp Days', 'Two stamps per coffee.', 'limited_time', 'published', $2::date, $3::date, '{"kind":"none"}', true, 'all', now()),
              ($1, 'Far Future Fair', 'Much later.', 'limited_time', 'published', $4::date, $4::date, '{"kind":"none"}', true, 'all', now())`,
      [home.businessId, addDays(today(), 3), addDays(today(), 4), addDays(today(), 40)],
    );
    const card = await customer.get(`/wallet/${slugs[home.businessId]}`);
    assert.match(card.text, /Double Stamp Days/);
    assert.match(card.text, /Starts /);
    assert.doesNotMatch(card.text, /Far Future Fair/, 'only the next two weeks');
    const tab = await customer.get(`/wallet/${slugs[home.businessId]}/offers`);
    assert.match(tab.text, /Coming soon/);
    assert.match(tab.text, /Double Stamp Days/);
    const page = await new Client().get(`/c/${slugs[home.businessId]}`);
    assert.match(page.text, /Double Stamp Days/);
  });

  test('a peek at the menu and Find us with directions, phone and Instagram', async () => {
    await db.query(
      `insert into menu_items (business_id, section, name, price_minor, sort_order) values ($1, 'Coffee', 'Espresso', 250, 10), ($1, 'Coffee', 'Flat white', 350, 20)`,
      [home.businessId],
    );
    const card = await customer.get(`/wallet/${slugs[home.businessId]}`);
    assert.match(card.text, /From the menu/);
    assert.match(card.text, /Flat white/);
    assert.match(card.text, /Find us/);
    assert.match(card.text, /https:\/\/www\.google\.com\/maps\/search\/\?api=1&amp;query=Harbour%20Special%20Test%2C%20Harbour%20Road%205%2C%20Girne/);
    assert.match(card.text, /href="tel:\+905330000000"/);
    assert.match(card.text, /@harbourtest/);
  });

  test('the back arrow on the card always goes to the customer’s cafés', async () => {
    const card = await customer.get(`/wallet/${slugs[home.businessId]}`);
    assert.match(card.text, /"fallback":"\/wallet","label":"Your cafés","tone":"\w+","direct":true/);
    const tab = await customer.get(`/wallet/${slugs[home.businessId]}/rewards`);
    assert.match(tab.text, new RegExp(`"fallback":"/wallet/${slugs[home.businessId]}","label":"Back","tone":"\\w+","direct":true`));
  });
});

describe('the customer’s home lists their cafés and the ones to discover', () => {
  test('joined cafés first, then listed cafés they haven’t joined; unlisted ones stay out', async () => {
    await db.query(`update businesses set settings = settings || $2::jsonb where id = $1`, [
      other.businessId,
      JSON.stringify({ special: { title: 'Lemonade on the terrace', details: '', from: today(), until: today() } }),
    ]);
    const r = await customer.get('/wallet');
    assert.equal(r.status, 200);
    const yours = r.text.indexOf('Your cafés');
    const more = r.text.indexOf('More cafés on Perkora');
    assert.ok(yours > 0 && more > yours, 'both lists, yours first');
    assert.ok(r.text.indexOf('Harbour Special Test') < more, 'the joined café is in “Your cafés”');
    assert.ok(r.text.indexOf('Castle View Test') > more, 'the other café is under “More cafés”');
    assert.match(r.text, new RegExp(`href="/c/${slugs[other.businessId]}"`));
    assert.match(r.text, /Today: Lemonade on the terrace/);
    assert.match(r.text, /9 stamps → Free Regular Coffee/);
    assert.doesNotMatch(r.text, /Unlisted Corner Test/);
    assert.match(r.text, /See all cafés/);
  });

  test('a customer with no cafés yet still sees cafés to join', async () => {
    const fresh = new Client();
    await fresh.get('/sign-up');
    const s = await fresh.post('/sign-up', { name: 'New Person', email: 'new.person.cafes@example.com', password: 'new-person-pass-1' });
    assert.ok([302, 303].includes(s.status), `sign-up ${s.status}`);
    const r = await fresh.get('/wallet');
    assert.match(r.text, /More cafés on Perkora/);
    assert.match(r.text, /Harbour Special Test/);
    assert.match(r.text, /Castle View Test/);
  });
});
