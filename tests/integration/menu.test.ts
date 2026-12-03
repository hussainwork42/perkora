/**
 * Café menu (owner screens, customer café page and card) and the café preview extras:
 * the practice counter, the example dashboard, the cost calculator, the preview's menu, and
 * counting how often the owner opened the preview link.
 */
import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { closePool, db, makeCafe, one, resetDb, type TestCafe } from '../helpers';

const { createApp } = await import('../../src/server/app');
const { hashPassword } = await import('../../src/server/auth/crypto');

let server: http.Server;
let base = '';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';

class Client {
  cookies = new Map<string, string>();
  constructor(public ua = IPHONE) {}
  async req(method: string, path: string, form?: Record<string, string>) {
    const headers: Record<string, string> = { cookie: [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; '), origin: base, 'user-agent': this.ua };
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
    assert.equal(r.status, 303, `${path} → ${r.status} ${r.text.slice(0, 200)}`);
    return this.get(r.location!);
  }
  async signIn(email: string, password: string) {
    await this.get('/sign-in');
    const r = await this.post('/sign-in', { email, password });
    assert.equal(r.status, 303);
  }
}

const PASSWORD = 'menu-owner-pass-123';
let cafe: TestCafe;
let other: TestCafe;
let slug = '';
const owner = new Client();
const items = async (id = cafe.businessId) => (await db.query(`select * from menu_items where business_id = $1 order by sort_order`, [id])).rows;

before(async () => {
  await resetDb();
  server = http.createServer(createApp());
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  cafe = await makeCafe({ name: 'Menu Harbour Test' });
  other = await makeCafe({ name: 'Menu Other Test' });
  slug = (await one(db, 'select slug from businesses where id = $1', [cafe.businessId])).slug;
  const email = (await one(db, 'select email from users where id = $1', [cafe.ownerId])).email;
  await db.query('insert into user_credentials (user_id, password_hash) values ($1, $2)', [cafe.ownerId, await hashPassword(PASSWORD)]);
  await owner.signIn(email, PASSWORD);
});
after(async () => {
  server?.close();
  await closePool();
});

describe('café menu for owners', () => {
  test('starts empty, with a way to add one item or paste a whole menu', async () => {
    const r = await owner.get('/dashboard/menu');
    assert.equal(r.status, 200);
    assert.match(r.text, /Start your menu/);
    assert.match(r.text, /Paste your whole menu/);
    const home = await owner.get('/dashboard/cafe');
    assert.match(home.text, /Café menu/);
    assert.match(home.text, /href="\/dashboard\/menu"/);
  });

  test('adds an item, and explains what is wrong with a bad one', async () => {
    const bad = await owner.post('/dashboard/menu/items', { name: '', price: 'cheap' });
    assert.equal(bad.status, 422);
    assert.match(bad.text, /Enter the name of the item/);
    assert.match(bad.text, /Enter a price like 3.50/);
    const ok = await owner.follow('/dashboard/menu/items', { name: 'Flat white', price: '3,50', section: 'Coffee', description: 'Double shot with silky milk' });
    assert.match(ok.text, /Flat white added to your menu/);
    const rows = await items();
    assert.equal(rows.length, 1);
    assert.equal(rows[0].price_minor, 350);
    assert.equal(rows[0].section, 'Coffee');
  });

  test('pastes a whole menu in one go', async () => {
    const r = await owner.follow('/dashboard/menu/paste', { menu: 'Coffee:\nEspresso 2.50\nCappuccino 3.50\nCakes:\nCheesecake 4.50\nSimit' });
    assert.match(r.text, /4 items added to your menu/);
    const rows = await items();
    assert.deepEqual(
      rows.map((x) => [x.section, x.name, x.price_minor]),
      [
        ['Coffee', 'Flat white', 350],
        ['Coffee', 'Espresso', 250],
        ['Coffee', 'Cappuccino', 350],
        ['Cakes', 'Cheesecake', 450],
        ['Cakes', 'Simit', null],
      ],
    );
    const empty = await owner.post('/dashboard/menu/paste', { menu: '\n\n' });
    assert.equal(empty.status, 422);
    assert.match(empty.text, /Nothing to add/);
  });

  test('changes, hides, moves and removes items', async () => {
    const rows = await items();
    const espresso = rows.find((x) => x.name === 'Espresso');
    const simit = rows.find((x) => x.name === 'Simit');
    let r = await owner.follow(`/dashboard/menu/items/${espresso.id}`, { name: 'Espresso', price: '2.80', section: 'Coffee', description: '' });
    assert.match(r.text, /Espresso updated on your menu/);
    r = await owner.follow(`/dashboard/menu/items/${simit.id}/toggle`);
    assert.match(r.text, /Simit is hidden from customers/);
    assert.match(r.text, /Hidden/);
    // moving the first Cakes item up takes it into Coffee, at the end
    const cheesecake = rows.find((x) => x.name === 'Cheesecake');
    await owner.follow(`/dashboard/menu/items/${cheesecake.id}/move`, { dir: 'up' });
    let now = await items();
    assert.equal(now.find((x) => x.name === 'Cheesecake').section, 'Coffee');
    await owner.follow(`/dashboard/menu/items/${cheesecake.id}/move`, { dir: 'down' });
    now = await items();
    assert.equal(now.find((x) => x.name === 'Cheesecake').section, 'Cakes');
    // within a section, moving swaps places
    await owner.follow(`/dashboard/menu/items/${espresso.id}/move`, { dir: 'up' });
    now = await items();
    assert.deepEqual(
      now.filter((x) => x.section === 'Coffee').map((x) => x.name),
      ['Espresso', 'Flat white', 'Cappuccino'],
    );
    const cap = now.find((x) => x.name === 'Cappuccino');
    r = await owner.follow(`/dashboard/menu/items/${cap.id}/remove`);
    assert.match(r.text, /Cappuccino removed from your menu/);
    assert.equal((await items()).length, 4);
    assert.equal((await items()).find((x) => x.name === 'Espresso').price_minor, 280);
  });

  test('another café’s items can’t be changed', async () => {
    await db.query(`insert into menu_items (business_id, name, price_minor) values ($1, 'Not yours', 100)`, [other.businessId]);
    const theirs = (await items(other.businessId))[0];
    for (const path of [`/dashboard/menu/items/${theirs.id}/toggle`, `/dashboard/menu/items/${theirs.id}/remove`]) {
      const r = await owner.post(path);
      assert.equal(r.status, 404, path);
    }
    const edit = await owner.post(`/dashboard/menu/items/${theirs.id}`, { name: 'Mine now', price: '1' });
    assert.equal(edit.status, 404);
    assert.equal((await items(other.businessId))[0].name, 'Not yours');
  });

  test('works in Turkish', async () => {
    await owner.post('/locale', { locale: 'tr', next: '/dashboard/menu' });
    const r = await owner.get('/dashboard/menu');
    assert.match(r.text, /Kafe menüsü/);
    assert.match(r.text, /Tüm menünüzü yapıştırın/);
    await owner.post('/locale', { locale: 'en', next: '/dashboard/menu' });
  });
});

describe('the menu for customers', () => {
  test('the café page shows the items that are on, with prices', async () => {
    const r = await new Client().get(`/c/${slug}`);
    assert.equal(r.status, 200);
    assert.match(r.text, /id="menu"/);
    assert.match(r.text, /Flat white/);
    assert.match(r.text, /€2\.80/);
    assert.match(r.text, /€4\.50/);
    assert.doesNotMatch(r.text, /Simit/, 'hidden items stay hidden');
  });

  test('a member sees a Menu link on their card and the full menu inside it', async () => {
    const c = new Client();
    await c.get(`/c/${slug}`);
    const j = await c.post(`/c/${slug}/join`, { email: 'menu.customer@example.com', password: 'menu-customer-1' });
    assert.equal(j.status, 303);
    const card = await c.get(`/wallet/${slug}`);
    assert.match(card.text, new RegExp(`href="/wallet/${slug}/menu"`));
    const menu = await c.get(`/wallet/${slug}/menu`);
    assert.equal(menu.status, 200);
    assert.match(menu.text, /Cheesecake/);
    assert.doesNotMatch(menu.text, /Simit/);
  });

  test('a café without a menu shows no menu', async () => {
    const otherSlug = (await one(db, 'select slug from businesses where id = $1', [other.businessId])).slug;
    await db.query('delete from menu_items where business_id = $1', [other.businessId]);
    const r = await new Client().get(`/c/${otherSlug}`);
    assert.doesNotMatch(r.text, /id="menu"/);
  });
});

describe('café previews: menu, extras and opens', () => {
  const admin = new Client('Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15');
  let id = '';
  let token = '';

  before(async () => {
    const a = await one(db, `insert into users (name, email, platform_role) values ('Ada Admin', 'ada.menu@example.com', 'admin') returning id`);
    await db.query('insert into user_credentials (user_id, password_hash) values ($1, $2)', [a.id, await hashPassword('admin-password-123')]);
    await admin.signIn('ada.menu@example.com', 'admin-password-123');
  });

  test('the admin can give a preview its menu', async () => {
    const r = await admin.post('/admin/previews/new', {
      name: 'Menu Preview Test',
      city: 'Girne',
      primary_colour: '#1f4e5f',
      secondary_colour: '#e0a458',
      stamps_required: '8',
      reward_name: 'Free coffee',
      default_currency: 'TRY',
      page_layout: 'classic',
      stamp_icon: 'bean',
      menu: 'Coffee:\nEspresso 90\nFlat white 130',
    });
    assert.equal(r.status, 303);
    const row = await one(db, `select id, preview_token from businesses where name = 'Menu Preview Test'`);
    id = row.id;
    token = row.preview_token;
    assert.deepEqual(
      (await items(id)).map((x) => [x.section, x.name, x.price_minor]),
      [
        ['Coffee', 'Espresso', 9000],
        ['Coffee', 'Flat white', 13000],
      ],
    );
    const edit = await admin.get(`/admin/previews/${id}`);
    assert.match(edit.text, /Coffee:\nEspresso 90\nFlat white 130/);
  });

  test('the preview shows the practice counter, the example dashboard, the calculator, offers and the menu', async () => {
    const r = await new Client().get(`/p/${token}`);
    assert.equal(r.status, 200);
    assert.match(r.text, /data-island="CounterDemo"|"CounterDemo"/);
    assert.match(r.text, /Try the counter/);
    assert.match(r.text, /Know your regulars/);
    assert.match(r.text, /Example numbers/);
    assert.match(r.text, /What does the free one cost you/);
    assert.match(r.text, /RewardCost/);
    assert.match(r.text, /Bring them back on quiet days/);
    assert.match(r.text, /Your menu, on every card/);
    assert.match(r.text, /₺130/);
    const tr = new Client();
    await tr.post('/locale', { locale: 'tr', next: `/p/${token}` });
    const t = await tr.get(`/p/${token}`);
    assert.match(t.text, /Kasayı deneyin/);
    assert.match(t.text, /Müdavimlerinizi tanıyın/);
  });

  test('counts the owner’s opens, not the admin’s, not link-preview robots, and not the same phone twice in a row', async () => {
    await db.query('update businesses set preview_views = 0, preview_last_viewed_at = null where id = $1', [id]);
    const phone = new Client();
    await phone.get(`/p/${token}`);
    await phone.get(`/p/${token}`); // same visit
    await new Client('WhatsApp/2.24.10.78 A').get(`/p/${token}`);
    await new Client('facebookexternalhit/1.1').get(`/p/${token}`);
    await new Client('TelegramBot (like TwitterBot)').get(`/p/${token}`);
    await admin.get(`/p/${token}`);
    await new Client().get(`/p/${token}`); // another phone
    const row = await one(db, 'select preview_views, preview_last_viewed_at from businesses where id = $1', [id]);
    assert.equal(row.preview_views, 2);
    assert.ok(row.preview_last_viewed_at);
    const list = await admin.get('/admin/previews');
    assert.match(list.text, /Opened 2 times/);
  });

  test('saving the preview with an empty menu clears it', async () => {
    const r = await admin.post(`/admin/previews/${id}`, {
      name: 'Menu Preview Test',
      city: 'Girne',
      primary_colour: '#1f4e5f',
      secondary_colour: '#e0a458',
      stamps_required: '8',
      reward_name: 'Free coffee',
      default_currency: 'TRY',
      page_layout: 'classic',
      stamp_icon: 'bean',
      menu: '',
    });
    assert.equal(r.status, 303);
    assert.equal((await items(id)).length, 0);
    const page = await new Client().get(`/p/${token}`);
    assert.doesNotMatch(page.text, /Your menu, on every card/);
  });
});
