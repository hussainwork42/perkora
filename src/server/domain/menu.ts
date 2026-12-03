/**
 * The café's menu: drinks and food with prices, grouped in sections. Customers see the items
 * that are switched on, on the café page and inside their card.
 *
 * Owners can add items one by one or paste a whole menu as text (one item per line, a section
 * name on its own line ending with a colon). The same text format is used by the admin's café
 * previews, so a preview can carry the café's real menu.
 */
import type { Queryable } from '../db';
import { many, one } from '../db';
import { DomainError } from './errors';

export const MENU_LIMIT = 120;

export interface MenuItem {
  id: string;
  section: string;
  name: string;
  description: string | null;
  priceMinor: number | null;
  available: boolean;
  sortOrder: number;
}

export interface MenuSection {
  name: string;
  items: MenuItem[];
}

export interface MenuDraft {
  section: string;
  name: string;
  description: string | null;
  priceMinor: number | null;
}

const toItem = (r: any): MenuItem => ({
  id: r.id,
  section: r.section ?? '',
  name: r.name,
  description: r.description,
  priceMinor: r.price_minor == null ? null : Number(r.price_minor),
  available: r.is_available,
  sortOrder: r.sort_order,
});

export async function loadMenu(q: Queryable, businessId: string, o: { onlyAvailable?: boolean } = {}): Promise<MenuItem[]> {
  const rows = await many<any>(
    q,
    `select * from menu_items where business_id = $1 ${o.onlyAvailable ? 'and is_available' : ''} order by sort_order, created_at`,
    [businessId],
  );
  return rows.map(toItem);
}

/** Sections in the order their first item appears; items without a section come first. */
export function groupMenu(items: MenuItem[]): MenuSection[] {
  const out: MenuSection[] = [];
  const bySection = new Map<string, MenuSection>();
  for (const it of items) {
    const key = it.section.trim().toLocaleLowerCase('tr');
    let s = bySection.get(key);
    if (!s) {
      s = { name: it.section.trim(), items: [] };
      bySection.set(key, s);
      if (key === '') out.unshift(s);
      else out.push(s);
    }
    s.items.push(it);
  }
  return out;
}

/* ------------------------------------------------------------------ text */

const clean = (s: string) => s.replace(/\s+/g, ' ').trim();

/** "3.50", "3,50", "€3.50", "120 TL", "₺120", "3.50€" → minor units. Empty → null. */
export function parseMenuPrice(input: string): number | null | 'invalid' {
  const s = input.trim().replace(/\s/g, '').replace(/^(€|₺|TL|TRY|EUR)/i, '').replace(/(€|₺|TL|TRY|EUR)$/i, '');
  if (!s) return null;
  if (!/^\d{1,6}([.,]\d{1,2})?$/.test(s)) return 'invalid';
  const [whole, frac = ''] = s.split(/[.,]/);
  return Number(whole) * 100 + Number(frac.padEnd(2, '0'));
}

const PRICE_AT_END = /^(.*?)[\s.\-–—:|…·]*((?:€|₺)\s?\d{1,6}(?:[.,]\d{1,2})?|\d{1,6}(?:[.,]\d{1,2})?\s?(?:€|₺|TL|tl|EUR|eur|TRY)?)$/;

/**
 * Reads a pasted menu. Each line is one item; a price at the end of the line is optional.
 * A line ending with ":" (or starting with "#") starts a section. Lines that can't be an item
 * (too long, empty) are skipped and reported.
 */
export function parseMenuText(text: string): { items: MenuDraft[]; skipped: string[] } {
  const items: MenuDraft[] = [];
  const skipped: string[] = [];
  let section = '';
  for (const raw of text.split(/\r?\n/)) {
    let line = clean(raw.replace(/^[\s•*\-–—]+(?=\S)/, ''));
    if (!line) continue;
    if (line.startsWith('#') || (line.endsWith(':') && !PRICE_AT_END.test(line.slice(0, -1).trim()))) {
      section = clean(line.replace(/^#+/, '').replace(/:$/, '')).slice(0, 40);
      continue;
    }
    let price: number | null = null;
    const m = PRICE_AT_END.exec(line);
    if (m && clean(m[1]).length > 0) {
      const p = parseMenuPrice(m[2]);
      if (typeof p === 'number') {
        price = p;
        line = clean(m[1]).replace(/[\s.\-–—:|…·]+$/, '');
      }
    }
    if (!line || line.length > 80) {
      skipped.push(clean(raw).slice(0, 60));
      continue;
    }
    items.push({ section, name: line, description: null, priceMinor: price });
  }
  return { items, skipped };
}

/** The menu as text, in the format parseMenuText reads (used to edit a preview's menu). */
export function menuToText(items: MenuItem[]): string {
  const lines: string[] = [];
  for (const s of groupMenu(items)) {
    if (s.name) lines.push(`${s.name}:`);
    for (const it of s.items) lines.push(it.priceMinor == null ? it.name : `${it.name} ${(it.priceMinor / 100).toFixed(it.priceMinor % 100 === 0 ? 0 : 2)}`);
  }
  return lines.join('\n');
}

/* ------------------------------------------------------------------ changes */

export function validateMenuItem(v: { section?: string; name?: string; price?: string; description?: string }): { draft?: MenuDraft; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const name = clean(v.name ?? '');
  if (!name) errors.name = 'Enter the name of the item.';
  else if (name.length > 80) errors.name = 'Use up to 80 characters.';
  const section = clean(v.section ?? '');
  if (section.length > 40) errors.section = 'Use up to 40 characters.';
  const description = clean(v.description ?? '');
  if (description.length > 200) errors.description = 'Use up to 200 characters.';
  const price = parseMenuPrice(v.price ?? '');
  if (price === 'invalid') errors.price = 'Enter a price like 3.50, or leave it empty.';
  if (Object.keys(errors).length) return { errors };
  return { errors, draft: { section, name, description: description || null, priceMinor: price as number | null } };
}

export async function addMenuItems(q: Queryable, businessId: string, drafts: MenuDraft[]): Promise<number> {
  if (!drafts.length) return 0;
  const { n, max } = await one<{ n: number; max: number }>(q, `select count(*)::int as n, coalesce(max(sort_order), 0)::int as max from menu_items where business_id = $1`, [businessId]);
  if (n + drafts.length > MENU_LIMIT) throw new DomainError('validation', `A menu can have up to ${MENU_LIMIT} items.`);
  let order = max;
  for (const d of drafts) {
    order += 10;
    await q.query(`insert into menu_items (business_id, section, name, description, price_minor, sort_order) values ($1, $2, $3, $4, $5, $6)`, [
      businessId,
      d.section,
      d.name,
      d.description,
      d.priceMinor,
      order,
    ]);
  }
  return drafts.length;
}

/** Replaces the whole menu (used for café previews, which have no customers yet). */
export async function replaceMenu(q: Queryable, businessId: string, drafts: MenuDraft[]) {
  await q.query('delete from menu_items where business_id = $1', [businessId]);
  await addMenuItems(q, businessId, drafts.slice(0, MENU_LIMIT));
}

/** Moves an item one place up or down in the menu. */
export async function moveMenuItem(q: Queryable, businessId: string, id: string, dir: 'up' | 'down') {
  // work in the order customers see: section by section
  const items = groupMenu(await loadMenu(q, businessId)).flatMap((s) => s.items);
  const i = items.findIndex((x) => x.id === id);
  const j = dir === 'up' ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= items.length) return;
  const key = (s: string) => s.trim().toLocaleLowerCase('tr');
  if (key(items[j].section) !== key(items[i].section)) {
    // at the edge of its section: it moves into the next section, at the edge nearest to it
    items[i] = { ...items[i], section: items[j].section };
  } else {
    [items[i], items[j]] = [items[j], items[i]];
  }
  for (let k = 0; k < items.length; k++) {
    await q.query('update menu_items set sort_order = $3, section = $4, updated_at = now() where id = $1 and business_id = $2', [items[k].id, businessId, (k + 1) * 10, items[k].section]);
  }
}
