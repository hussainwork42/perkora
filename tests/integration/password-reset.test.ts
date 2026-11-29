/**
 * Forgotten passwords: a single-use, one-hour link by email (local fake mail server), the same
 * answer for unknown emails, and every other session ended after a reset.
 */
import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import http from 'node:http';
import type { AddressInfo } from 'node:net';

interface Received {
  from: string;
  to: string[];
  data: string;
  auth: string;
}
const inbox: Received[] = [];
let rejectAuth = false;

/** A tiny SMTP server that accepts AUTH PLAIN and records each message. */
const smtp = net.createServer((sock) => {
  let buf = '';
  let inData = false;
  let cur: Received = { from: '', to: [], data: '', auth: '' };
  const send = (l: string) => sock.write(l + '\r\n');
  send('220 fake.test ESMTP');
  sock.on('data', (d) => {
    buf += d.toString('utf8');
    for (;;) {
      if (inData) {
        const end = buf.indexOf('\r\n.\r\n');
        if (end < 0) return;
        cur.data = buf.slice(0, end);
        buf = buf.slice(end + 5);
        inData = false;
        inbox.push(cur);
        cur = { from: '', to: [], data: '', auth: cur.auth };
        send('250 OK queued');
        continue;
      }
      const i = buf.indexOf('\r\n');
      if (i < 0) return;
      const line = buf.slice(0, i);
      buf = buf.slice(i + 2);
      if (/^EHLO/i.test(line)) send('250-fake.test\r\n250 AUTH PLAIN LOGIN');
      else if (/^AUTH PLAIN/i.test(line)) {
        cur.auth = Buffer.from(line.slice(11), 'base64').toString('utf8');
        send(rejectAuth ? '535 5.7.8 Authentication failed' : '235 OK');
      } else if (/^MAIL FROM:/i.test(line)) (cur.from = line.slice(10)), send('250 OK');
      else if (/^RCPT TO:/i.test(line)) (cur.to.push(line.slice(8)), send('250 OK'));
      else if (/^DATA/i.test(line)) (inData = true), send('354 go ahead');
      else if (/^QUIT/i.test(line)) (send('221 bye'), sock.end());
      else send('500 what?');
    }
  });
});
await new Promise<void>((r) => smtp.listen(0, '127.0.0.1', () => r()));
const smtpPort = (smtp.address() as AddressInfo).port;
process.env.SMTP_HOST = '127.0.0.1';
process.env.SMTP_PORT = String(smtpPort);
process.env.SMTP_SECURE = 'none';
process.env.SMTP_USER = 'hello@perkora.test';
process.env.SMTP_PASS = 'mail-password';
process.env.MAIL_FROM = 'Perkora <hello@perkora.test>';
process.env.NOTIFY_EMAIL = 'owner@perkora.test';

const { closePool, db, one, resetDb } = await import('../helpers');
const { sendMail, buildMessage } = await import('../../src/server/mail/smtp');
const { createApp } = await import('../../src/server/app');
const { hashPassword } = await import('../../src/server/auth/crypto');

const body = (r: Received) => {
  const [, b64] = r.data.split('\r\n\r\n');
  return Buffer.from(b64.replace(/\r\n/g, ''), 'base64').toString('utf8');
};
const header = (r: Received, name: string) => new RegExp(`^${name}: (.*)$`, 'mi').exec(r.data)?.[1] ?? '';
const waitFor = async (pred: () => boolean) => {
  for (let i = 0; i < 100 && !pred(); i++) await new Promise((r) => setTimeout(r, 20));
};

let server: http.Server;
let base = '';
before(async () => {
  await resetDb();
  server = http.createServer(createApp());
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(async () => {
  server?.close();
  smtp.close();
  await closePool();
});

/** Cookie-keeping form client (same idea as in http.test.ts). */
class Client {
  cookies = new Map<string, string>();
  async req(method: string, path: string, form?: Record<string, string>) {
    const headers: Record<string, string> = { cookie: [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; '), origin: base };
    let b: string | undefined;
    if (form) {
      headers['content-type'] = 'application/x-www-form-urlencoded';
      b = new URLSearchParams({ _csrf: this.cookies.get('pk_csrf') ?? '', ...form }).toString();
    }
    const res = await fetch(base + path, { method, headers, body: b, redirect: 'manual' });
    for (const c of res.headers.getSetCookie()) {
      const [pair] = c.split(';');
      const i = pair.indexOf('=');
      if (/Max-Age=0/.test(c)) this.cookies.delete(pair.slice(0, i));
      else this.cookies.set(pair.slice(0, i), pair.slice(i + 1));
    }
    return { status: res.status, text: await res.text(), location: res.headers.get('location') };
  }
}

describe('forgot password', () => {
  let userId = '';
  before(async () => {
    const u = await one(db, `insert into users (name, email, locale) values ('Selin Kaya', 'selin.reset@example.com', 'tr') returning id`);
    userId = u.id;
    await db.query('insert into user_credentials (user_id, password_hash) values ($1, $2)', [u.id, await hashPassword('old-password-123')]);
    await db.query(`insert into users (name, email, is_demo) values ('Demo Person', 'demo.reset@example.com', true)`);
  });

  const linkFrom = (r: Received) => /\/reset-password\/([A-Za-z0-9_-]+)/.exec(body(r))?.[1] ?? '';

  test('the sign-in page offers it', async () => {
    const c = new Client();
    const r = await c.req('GET', '/sign-in');
    assert.match(r.text, /href="\/forgot-password/);
  });

  test('unknown and demo emails get the same answer and no email', async () => {
    inbox.length = 0;
    const c = new Client();
    await c.req('GET', '/forgot-password');
    const a = await c.req('POST', '/forgot-password', { email: 'nobody@example.com' });
    const b = await c.req('POST', '/forgot-password', { email: 'demo.reset@example.com' });
    assert.equal(a.status, 200);
    assert.match(a.text, /link is on its way/);
    assert.equal(b.status, 200);
    await new Promise((r) => setTimeout(r, 200));
    assert.equal(inbox.length, 0);
  });

  test('a link arrives in the person’s own language and lets them choose a new password', async () => {
    inbox.length = 0;
    const c = new Client();
    await c.req('GET', '/forgot-password');
    const r = await c.req('POST', '/forgot-password', { email: 'Selin.Reset@example.com' });
    assert.equal(r.status, 200);
    await waitFor(() => inbox.length > 0);
    assert.deepEqual(inbox[0].to, ['<selin.reset@example.com>']);
    assert.match(body(inbox[0]), /Merhaba Selin/);
    const token = linkFrom(inbox[0]);
    assert.ok(token.length >= 40);
    // only a hash is stored
    assert.equal((await one(db, 'select count(*)::int as n from password_resets where token_hash = $1', [token])).n, 0);

    // another device is signed in with the old password
    const other = new Client();
    await other.req('GET', '/sign-in');
    assert.equal((await other.req('POST', '/sign-in', { email: 'selin.reset@example.com', password: 'old-password-123' })).status, 303);

    const page = await c.req('GET', `/reset-password/${token}`);
    assert.equal(page.status, 200);
    assert.match(page.text, /selin\.reset@example\.com/);
    const short = await c.req('POST', `/reset-password/${token}`, { password: 'short' });
    assert.equal(short.status, 422);
    const done = await c.req('POST', `/reset-password/${token}`, { password: 'brand-new-pass-1' });
    assert.equal(done.status, 303);
    assert.equal(done.location, '/wallet');

    // signed in here, signed out everywhere else
    assert.equal((await c.req('GET', '/account')).status, 200);
    assert.equal((await other.req('GET', '/account')).status, 303);
    // the link works once
    assert.equal((await new Client().req('GET', `/reset-password/${token}`)).status, 410);
    // old password no longer works, the new one does
    const s = new Client();
    await s.req('GET', '/sign-in');
    assert.equal((await s.req('POST', '/sign-in', { email: 'selin.reset@example.com', password: 'old-password-123' })).status, 401);
    assert.equal((await s.req('POST', '/sign-in', { email: 'selin.reset@example.com', password: 'brand-new-pass-1' })).status, 303);
  });

  test('expired and made-up links are refused', async () => {
    inbox.length = 0;
    const c = new Client();
    await c.req('GET', '/forgot-password');
    await c.req('POST', '/forgot-password', { email: 'selin.reset@example.com' });
    await waitFor(() => inbox.length > 0);
    const token = linkFrom(inbox[0]);
    await db.query(`update password_resets set expires_at = now() - interval '1 minute' where user_id = $1 and used_at is null`, [userId]);
    assert.equal((await c.req('GET', `/reset-password/${token}`)).status, 410);
    const post = await c.req('POST', `/reset-password/${token}`, { password: 'another-pass-123' });
    assert.equal(post.status, 410);
    assert.equal((await c.req('GET', '/reset-password/not-a-real-token-value-at-all-123')).status, 410);
  });

  test('at most three links an hour go to one account', async () => {
    await db.query('delete from password_resets');
    await db.query('delete from rate_limits');
    inbox.length = 0;
    const c = new Client();
    await c.req('GET', '/forgot-password');
    for (let i = 0; i < 5; i++) await c.req('POST', '/forgot-password', { email: 'selin.reset@example.com' });
    await new Promise((r) => setTimeout(r, 300));
    assert.equal(inbox.length, 3);
  });
});
