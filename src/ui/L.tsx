/**
 * L('English text', { name }) — owner/staff screen text in the viewer's
 * language. Placeholders may hold text or React nodes; with nodes the result
 * is a fragment. Server-rendered pages only (islands get their text as props).
 */
import { createElement, Fragment, isValidElement, type ReactNode } from 'react';
import { currentRenderLocale, lookupTr } from '../shared/i18n/owner';
import { ownerTr } from '../shared/i18n/owner-tr';

type TextVars = Record<string, string | number>;
type NodeVars = Record<string, ReactNode>;

export function L(en: string): string;
export function L(en: string, vars: TextVars): string;
export function L(en: string, vars: NodeVars): ReactNode;
export function L(en: string, vars?: NodeVars): ReactNode {
  const tr = currentRenderLocale() === 'tr';
  if (!vars) return tr ? (lookupTr(en) ?? en) : en;
  const s = tr ? (ownerTr[en] ?? en) : en;
  const plain = Object.values(vars).every((v) => typeof v === 'string' || typeof v === 'number');
  if (plain) return s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
  const parts: ReactNode[] = [];
  let last = 0;
  s.replace(/\{(\w+)\}/g, (m, k, at: number) => {
    if (at > last) parts.push(s.slice(last, at));
    parts.push(k in vars ? vars[k] : m);
    last = at + m.length;
    return m;
  });
  if (last < s.length) parts.push(s.slice(last));
  return createElement(Fragment, null, ...parts.map((p, i) => (isValidElement(p) ? createElement(Fragment, { key: i }, p) : p)));
}
