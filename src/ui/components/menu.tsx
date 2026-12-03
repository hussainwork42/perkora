import type { MenuSection } from '../../server/domain/menu';
import { currentRenderLocale } from '../../shared/i18n/owner';
import { intlLocale } from '../../shared/i18n';
import { cn } from '../cn';

/** A café's menu as customers see it: sections with items and prices. */
export function MenuList({ sections, currency, accent, className, limit }: { sections: MenuSection[]; currency: string; accent?: string; className?: string; limit?: number }) {
  let left = limit ?? Infinity;
  const shown = sections
    .map((s) => {
      const items = s.items.slice(0, Math.max(0, left));
      left -= items.length;
      return { ...s, items };
    })
    .filter((s) => s.items.length > 0);
  return (
    <div className={cn('space-y-5', className)}>
      {shown.map((s, i) => (
        <section key={`${s.name}-${i}`}>
          {s.name && (
            <h3 className="mb-1.5 flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.08em]" style={{ color: accent }}>
              <span>{s.name}</span>
              <span className="h-px flex-1 bg-current opacity-20" aria-hidden="true" />
            </h3>
          )}
          <ul className="divide-y divide-beige/70">
            {s.items.map((it) => (
              <li key={it.id} className="flex items-baseline gap-3 py-2.5">
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-medium leading-snug">{it.name}</span>
                  {it.description && <span className="mt-0.5 block text-[13px] leading-snug text-muted-ink">{it.description}</span>}
                </span>
                {it.priceMinor != null && <span className="shrink-0 text-[14.5px] font-semibold tnum">{priceText(it.priceMinor, currency)}</span>}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** Lira as whole amounts (₺120), euros with cents (€3.50). */
const formats = new Map<string, Intl.NumberFormat>();
export function priceText(minor: number, currency: string) {
  // euro menus read best with cents everywhere (€4.00 next to €3.50); lira prices are whole
  const whole = minor % 100 === 0 && currency !== 'EUR';
  const key = `${currentRenderLocale()}:${currency}:${whole}`;
  let f = formats.get(key);
  if (!f) {
    f = new Intl.NumberFormat(intlLocale(currentRenderLocale()), { style: 'currency', currency, currencyDisplay: 'narrowSymbol', minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 });
    formats.set(key, f);
  }
  return f.format(minor / 100);
}

export function menuCount(sections: MenuSection[]) {
  return sections.reduce((n, s) => n + s.items.length, 0);
}
