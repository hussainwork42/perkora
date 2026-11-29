/**
 * Forgotten passwords: a single-use link by email, valid for one hour. Only a hash of the
 * link's token is stored. Resetting signs the person out everywhere else.
 */
import { db, maybeOne, tx } from '../db';
import { config } from '../config';
import { hashPassword, randomToken, sha256 } from '../auth/crypto';
import { mailSettings, sendMail } from '../mail/smtp';
import { getMessages, type Locale } from '../../shared/i18n';

const TTL_MINUTES = 60;

export function resetEmailAvailable(): boolean {
  return mailSettings() !== null;
}

/** Send a reset link if the email belongs to an active, non-demo account. Says nothing either way. */
export async function requestPasswordReset(email: string, fallbackLocale: Locale): Promise<void> {
  const user = await maybeOne<{ id: string; name: string; email: string; locale: Locale | null }>(
    db,
    `select u.id, u.name, u.email, u.locale from users u join user_credentials c on c.user_id = u.id
      where lower(u.email) = lower($1) and u.status = 'active' and not u.is_demo`,
    [email],
  );
  if (!user) return;
  // at most three links an hour for one account
  const recent = await maybeOne<{ n: number }>(db, `select count(*)::int as n from password_resets where user_id = $1 and created_at > now() - interval '1 hour'`, [user.id]);
  if ((recent?.n ?? 0) >= 3) return;
  const token = randomToken(32);
  await db.query(`insert into password_resets (user_id, token_hash, expires_at) values ($1, $2, now() + make_interval(mins => $3))`, [user.id, sha256(token), TTL_MINUTES]);
  const t = getMessages(user.locale ?? fallbackLocale).auth;
  const link = `${config().APP_URL.replace(/\/$/, '')}/reset-password/${token}`;
  const first = (user.name || '').split(' ')[0];
  try {
    await sendMail({
      to: user.email,
      subject: t.resetEmailSubject,
      text: [first ? t.resetEmailHello.replace('{name}', first) : t.resetEmailHelloPlain, '', t.resetEmailBody, '', link, '', t.resetEmailIgnore, '', 'Perkora'].join('\n'),
    });
  } catch (e) {
    console.error('[mail] password reset email failed:', (e as Error).message);
  }
}

/** The account a reset link belongs to, if the link is still valid. */
export async function findValidReset(token: string): Promise<{ id: string; userId: string; email: string } | null> {
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(token)) return null;
  const r = await maybeOne<{ id: string; user_id: string; email: string }>(
    db,
    `select p.id, p.user_id, u.email from password_resets p join users u on u.id = p.user_id
      where p.token_hash = $1 and p.used_at is null and p.expires_at > now() and u.status = 'active'`,
    [sha256(token)],
  );
  return r ? { id: r.id, userId: r.user_id, email: r.email } : null;
}

/** Set the new password, use up this link and every other open one, and end all sessions. */
export async function completePasswordReset(token: string, password: string): Promise<string | null> {
  const hash = await hashPassword(password);
  return tx(async (q) => {
    const r = await maybeOne<{ id: string; user_id: string }>(
      q,
      `select id, user_id from password_resets where token_hash = $1 and used_at is null and expires_at > now() for update`,
      [sha256(token)],
    );
    if (!r) return null;
    await q.query('update user_credentials set password_hash = $2, updated_at = now() where user_id = $1', [r.user_id, hash]);
    await q.query('update password_resets set used_at = now() where user_id = $1 and used_at is null', [r.user_id]);
    await q.query('delete from sessions where user_id = $1', [r.user_id]);
    await q.query(`insert into audit_logs (actor_user_id, action, target_type, target_id) values ($1, 'user.password_reset', 'user', $2)`, [r.user_id, r.user_id]);
    return r.user_id;
  });
}
