import { useMemo, useState } from 'react';
import { LuMinus, LuPlus } from 'react-icons/lu';

/**
 * "What does the free one cost you?" on the café preview. The owner types their own price and
 * cost; the maths is plain arithmetic on those numbers, with no assumed results.
 */
interface Labels {
  price: string;
  cost: string;
  stamps: string;
  share: string;
  shareBody: string;
  card: string;
  free: string;
  like: string;
  extra: string;
  extraBody: string;
  fewer: string;
  more: string;
}

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m));

function toNumber(s: string): number {
  const n = Number(s.trim().replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? n : NaN;
}

export default function RewardCost({ currency, locale, need, price, cost, accent, labels: l }: { currency: string; locale: string; need: number; price: string; cost: string; accent: string; labels: Labels }) {
  const [p, setP] = useState(price);
  const [c, setC] = useState(cost);
  const [n, setN] = useState(String(need));
  const [regulars, setRegulars] = useState(10);

  const money = useMemo(() => new Intl.NumberFormat(locale, { style: 'currency', currency, currencyDisplay: 'narrowSymbol', maximumFractionDigits: 2, minimumFractionDigits: 0 }), [locale, currency]);
  const pctFmt = useMemo(() => new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 }), [locale]);

  const priceN = toNumber(p);
  const costN = toNumber(c);
  const needN = Math.round(toNumber(n));
  const ok = priceN > 0 && costN >= 0 && needN >= 2 && needN <= 30;
  const spent = ok ? priceN * needN : 0;
  const share = ok ? costN / spent : 0;

  const field = (id: string, label: string, value: string, set: (v: string) => void, suffix?: string) => (
    <label htmlFor={id} className="grid gap-1.5 text-[13.5px] font-medium">
      {label}
      <span className="relative">
        <input
          id={id}
          className="input pr-12 text-[16px] tnum"
          inputMode="decimal"
          autoComplete="off"
          value={value}
          onChange={(e: { target: { value: string } }) => set(e.target.value)}
          aria-invalid={Number.isNaN(toNumber(value)) ? 'true' : undefined}
        />
        {suffix && <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[14px] text-muted">{suffix}</span>}
      </span>
    </label>
  );
  const symbol = currency === 'TRY' ? '₺' : currency === 'EUR' ? '€' : currency;

  return (
    <div>
      <div className="grid grid-cols-2 items-end gap-3 sm:grid-cols-3">
        {field('rc-price', l.price, p, setP, symbol)}
        {field('rc-cost', l.cost, c, setC, symbol)}
        <div className="col-span-2 sm:col-span-1">{field('rc-stamps', l.stamps, n, setN)}</div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4 rounded-[18px] bg-sand/70 p-5 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center" aria-live="polite">
        <div className="text-center sm:pr-5 sm:text-left">
          <p className="font-display text-[52px] font-semibold leading-none tracking-[-0.03em] tnum" style={{ color: accent }}>
            {ok ? pctFmt.format(share) : '–'}
          </p>
          <p className="mt-1.5 text-[13.5px] text-muted-ink">
            {l.share}
            <br />
            {l.shareBody}
          </p>
        </div>
        <ul className="space-y-1.5 border-t border-beige-strong/50 pt-4 text-[14.5px] sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0">
          <li>{ok ? fill(l.card, { n: needN, spent: money.format(spent) }) : '–'}</li>
          <li>{ok ? fill(l.free, { cost: money.format(costN) }) : '–'}</li>
          <li className="text-muted-ink">{ok ? fill(l.like, { pct: pctFmt.format(share) }) : ''}</li>
        </ul>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-[18px] border border-beige px-5 py-4">
        <div className="min-w-0">
          <p className="text-[14px] text-muted-ink">{fill(l.extra, { n: regulars })}</p>
          <p className="text-[18px] font-semibold tnum">{priceN > 0 ? fill(l.extraBody, { sales: money.format(priceN * regulars) }) : '–'}</p>
        </div>
        <div className="flex items-center gap-1.5">
          <button type="button" className="btn btn-secondary btn-sm h-10 w-10 p-0" onClick={() => setRegulars((r) => Math.max(5, r - 5))} aria-label={l.fewer}>
            <LuMinus className="h-4 w-4" aria-hidden="true" />
          </button>
          <span className="w-10 text-center text-[16px] font-semibold tnum">{regulars}</span>
          <button type="button" className="btn btn-secondary btn-sm h-10 w-10 p-0" onClick={() => setRegulars((r) => Math.min(200, r + 5))} aria-label={l.more}>
            <LuPlus className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
