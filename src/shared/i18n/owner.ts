/**
 * Owner and staff screens (dashboard, My café, onboarding) are written in
 * English in the code and translated here, keyed by the English text.
 * Anything without a Turkish entry falls back to English.
 *
 * Keys may hold placeholders ("{n} customers joined"): text built elsewhere
 * (flash messages, insights, form errors) is matched against them, so it is
 * translated where it is shown.
 */
import type { Locale } from './index';
import { ownerTr } from './owner-tr';

type Vars = Record<string, string | number>;

function fill(s: string, vars?: Vars) {
  return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : s;
}

const NESTED = new Set(['Undone at the counter right after it was added']);

let patterns: { re: RegExp; names: string[]; tr: string }[] | null = null;
function templatePatterns() {
  if (!patterns) {
    patterns = [];
    for (const [en, tr] of Object.entries(ownerTr)) {
      if (!/\{\w+\}/.test(en)) continue;
      const names: string[] = [];
      const src = en
        .split(/(\{\w+\})/)
        .map((part) => {
          const m = /^\{(\w+)\}$/.exec(part);
          if (m) {
            names.push(m[1]);
            return '(.+?)';
          }
          return part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        })
        .join('');
      patterns.push({ re: new RegExp(`^${src}$`, 's'), names, tr });
    }
  }
  return patterns;
}

/** Turkish for a piece of English owner-screen text, exact or by template; null when there is none. */
export function lookupTr(en: string): string | null {
  const exact = ownerTr[en];
  if (exact !== undefined) return exact;
  if (en.length > 400 || !/[A-Za-z]/.test(en)) return null;
  for (const p of templatePatterns()) {
    const m = p.re.exec(en);
    if (m) {
      const vars: Vars = {};
      // fixed phrases stored inside other text (not café data such as reward names) are translated too
      p.names.forEach((n, i) => (vars[n] = NESTED.has(m[i + 1]) ? (ownerTr[m[i + 1]] ?? m[i + 1]) : m[i + 1]));
      return fill(p.tr, vars);
    }
  }
  return null;
}

/** Translate owner-screen text for a locale; use in route handlers (flash messages, page titles). */
export function ownerText(locale: Locale, en: string, vars?: Vars): string {
  if (locale !== 'tr') return fill(en, vars);
  if (vars) return fill(ownerTr[en] ?? en, vars);
  return lookupTr(en) ?? en;
}

// The server renders one page at a time with renderToString (synchronous), so
// the locale for the page being rendered can be held here while it renders.
let renderLocale: Locale = 'en';

/** Called by the server renderer around each renderToString. */
export function withRenderLocale<T>(locale: Locale, fn: () => T): T {
  const prev = renderLocale;
  renderLocale = locale;
  try {
    return fn();
  } finally {
    renderLocale = prev;
  }
}

export function currentRenderLocale(): Locale {
  return renderLocale;
}
