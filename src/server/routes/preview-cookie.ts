import type { Ctx } from '../http/core';
import { setCookie } from '../http/core';

const COOKIE = 'pk_pv';

/** Preview links this browser has opened (most recent first). Only these previews show up in its café list. */
export function previewTokens(ctx: Ctx): string[] {
  return (ctx.cookies[COOKIE] ?? '')
    .split('.')
    .filter((t) => /^[a-z0-9]{12}$/.test(t))
    .slice(0, 12);
}

export function rememberPreview(ctx: Ctx, token: string) {
  const list = [token, ...previewTokens(ctx).filter((t) => t !== token)].slice(0, 12);
  setCookie(ctx, COOKIE, list.join('.'), { maxAge: 60 * 86400, httpOnly: true });
}

/** Link-preview robots (WhatsApp, Telegram, Facebook…) and tools fetch a link when it is shared; they are not the owner. */
const ROBOT = /bot|crawl|spider|slurp|facebookexternalhit|whatsapp|telegram|skype|discord|linkedin|embedly|preview|pinterest|vkshare|curl|wget|python|headless|node-fetch|undici/i;
const SEEN = 'pk_pvs';

/**
 * Whether this open of a preview link counts as the owner looking at it: not the admin, not a
 * robot, and not the same browser again within 30 minutes. Remembers the open when it counts.
 */
export function countPreviewOpen(ctx: Ctx, token: string): boolean {
  if (ctx.user?.platformRole === 'admin') return false;
  if (!ctx.userAgent || ROBOT.test(ctx.userAgent)) return false;
  const [seenToken, seenAt] = (ctx.cookies[SEEN] ?? '').split(':');
  const now = Math.floor(Date.now() / 60000);
  const recent = seenToken === token && Number(seenAt) > now - 30;
  setCookie(ctx, SEEN, `${token}:${now}`, { maxAge: 30 * 60, httpOnly: true });
  return !recent;
}
