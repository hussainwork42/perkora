/**
 * The customer's home after signing in. The top is a dark espresso band, like the inside of a
 * wallet, holding the customer's café cards in each café's own colours; below, on a warm
 * surface, cafés to discover and offers. Built for a phone held at the counter: the most useful
 * line (a reward waiting, or the next one) comes first, and every card can show its QR code in
 * one tap.
 */
import { LuChevronRight, LuGift, LuMapPin, LuQrCode, LuSearch, LuSparkles } from 'react-icons/lu';
import { usePage } from '../../page-context';
import { FlashMessage, LanguageSwitcher, WorkBar } from '../../components/ui';
import { CafeMark, Logo } from '../../components/brand';
import { Island } from '../../islands/Island';
import { alpha, contrastText, mix } from '../../cn';
import { dateNoYear } from '../../../shared/format';
import { fmt, plural } from '../../../shared/i18n';

const initial = (s: string) => s.trim().slice(0, 1).toLocaleUpperCase('tr') || '?';
import type { DirectoryCafe, PublicOffer, WalletListItem } from './CustomerPages';
import { cafeScannerLabels } from './CustomerPages';

/** Fine dot grain used on the band and the cards, so colour surfaces don't look flat. */
const grain = { backgroundImage: 'radial-gradient(currentColor 1px, transparent 1.2px)', backgroundSize: '12px 12px' };

function greetingKey(): 'greetMorning' | 'greetAfternoon' | 'greetEvening' {
  const h = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Asia/Famagusta' }).format(new Date()));
  return h < 12 ? 'greetMorning' : h < 18 ? 'greetAfternoon' : 'greetEvening';
}

/** One plain sentence about what matters most right now. */
function headline(items: WalletListItem[], t: ReturnType<typeof usePage>['t']) {
  if (!items.length) return t.wallet.heroEmpty;
  const ready = items.find((i) => i.ready > 0);
  if (ready) return fmt(t.wallet.heroReady, { cafe: ready.name });
  // the cards below already say how close each one is; here, how to use them
  return t.wallet.heroAll;
}

/** A café card in the wallet: the café's colours, stamp dots, what's next, today's offer, QR. */
function Pass({ i }: { i: WalletListItem }) {
  const { t } = usePage();
  const fg = contrastText(i.primaryColour);
  const s = i.stamps;
  const ready = i.ready > 0;
  const status = ready
    ? `${t.wallet.rewardWaiting} · ${plural(t.wallet.rewardsReady, i.ready)}`
    : s
      ? s.left === 0
        ? t.wallet.cardFull
        : plural(t.wallet.stampsToGo, s.left, { reward: s.reward.toLowerCase() })
      : i.points !== null
        ? `${i.points} ${t.wallet.pointsUnit}`
        : '';
  return (
    <div
      className="relative overflow-hidden rounded-[24px] p-[18px]"
      style={{
        color: fg,
        background: `radial-gradient(110% 80% at 100% 0%, ${alpha(mix(i.primaryColour, '#ffffff', 0.4), 0.45)} 0%, transparent 62%), linear-gradient(160deg, ${mix(i.primaryColour, '#ffffff', 0.06)}, ${mix(i.primaryColour, '#000000', 0.22)})`,
        // a fine light edge keeps a dark café colour readable on the dark band
        boxShadow: `0 0 0 1px ${alpha('#ffffff', 0.12)} inset, 0 1px 0 ${alpha('#ffffff', 0.18)} inset, 0 18px 34px -20px ${alpha(mix(i.primaryColour, '#000000', 0.55), 0.9)}`,
      }}
    >
      <div className="pointer-events-none absolute inset-0 opacity-[0.07]" style={grain} aria-hidden="true" />
      {/* the whole card opens the café; the QR button sits above this link */}
      <a href={`/wallet/${i.slug}`} className="absolute inset-0 z-[1] rounded-[24px] focus-visible:outline-offset-[-4px]" aria-label={i.name} />
      <div className="relative flex items-center gap-3.5">
        <CafeMark name={i.name} logoUrl={i.logoUrl} colour={mix(i.primaryColour, '#ffffff', 0.14)} size={46} className="ring-1 ring-white/25" />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-display text-[18px] font-semibold leading-tight tracking-[-0.01em]">{i.name}</span>
          {i.place && <span className="block truncate text-[13px] opacity-75">{i.place}</span>}
        </span>
        <a
          href={`/wallet/${i.slug}/code`}
          className="relative z-[2] flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-transform active:scale-95"
          style={{ background: alpha(fg, 0.16) }}
          aria-label={`${t.wallet.showAtCounter} · ${i.name}`}
          title={t.wallet.showAtCounter}
        >
          <LuQrCode className="h-5 w-5" aria-hidden="true" />
        </a>
      </div>

      {s && (
        <div className="relative mt-4">
          {s.need <= 12 ? (
            <div className="flex justify-between gap-1" role="img" aria-label={`${s.have}/${s.need}`}>
              {Array.from({ length: s.need }, (_, k) => (
                <span
                  key={k}
                  className="h-[19px] w-[19px] shrink-0 rounded-full"
                  style={k < s.have ? { background: fg } : { boxShadow: `inset 0 0 0 1.5px ${alpha(fg, 0.35)}` }}
                  aria-hidden="true"
                />
              ))}
            </div>
          ) : (
            <div className="h-2 overflow-hidden rounded-full" style={{ background: alpha(fg, 0.2) }} role="img" aria-label={`${s.have}/${s.need}`}>
              <div className="h-full rounded-full" style={{ width: `${(s.have / s.need) * 100}%`, background: fg }} />
            </div>
          )}
        </div>
      )}

      <div className="relative mt-3 flex items-center justify-between gap-3">
        <p className={`flex min-w-0 items-center gap-1.5 text-[14px] ${ready ? 'font-semibold' : 'font-medium'}`}>
          {ready && <LuGift className="h-4 w-4 shrink-0" aria-hidden="true" />}
          <span className="truncate">{status}</span>
        </p>
        {s && <span className="shrink-0 text-[13px] font-semibold tnum opacity-80">{`${s.have}/${s.need}`}</span>}
      </div>

      {i.special && (
        <p className="relative mt-3 flex items-center gap-1.5 rounded-[12px] px-3 py-2 text-[13.5px] font-medium" style={{ background: alpha(fg, 0.13) }}>
          <LuSparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="truncate">{fmt(t.wallet.specialShort, { title: i.special })}</span>
        </p>
      )}
    </div>
  );
}

/** A café to discover: its photo or colours, name, area, card rule and today's offer. */
function CafeTile({ c }: { c: DirectoryCafe }) {
  const { t } = usePage();
  const top = c.bannerUrl
    ? { backgroundImage: `linear-gradient(180deg, transparent 40%, ${alpha('#000000', 0.25)}), url(${c.bannerUrl})`, backgroundSize: 'cover', backgroundPosition: 'center' }
    : { background: `radial-gradient(90% 90% at 100% 0%, ${alpha(mix(c.primaryColour, '#ffffff', 0.4), 0.5)}, transparent 60%), linear-gradient(160deg, ${mix(c.primaryColour, '#ffffff', 0.05)}, ${mix(c.primaryColour, '#000000', 0.2)})` };
  return (
    <a href={`/c/${c.slug}`} className="group block h-full overflow-hidden rounded-[20px] bg-paper shadow-[0_1px_0_rgba(255,255,255,0.6)_inset,0_10px_24px_-18px_rgba(36,25,22,0.45)] ring-1 ring-beige transition-transform active:scale-[0.985]">
      <div className="relative h-[88px]" style={{ ...top, color: contrastText(c.primaryColour) }}>
        {!c.bannerUrl && <div className="absolute inset-0 opacity-[0.08]" style={grain} aria-hidden="true" />}
        <CafeMark name={c.name} logoUrl={c.logoUrl} colour={c.primaryColour} size={50} className="absolute -bottom-6 left-4 ring-4 ring-paper" />
        {c.isDemo && <span className="absolute right-3 top-3 rounded-full bg-paper/90 px-2 py-0.5 text-[11.5px] font-semibold text-ink">{t.cafes.demo}</span>}
      </div>
      <div className="px-4 pb-4 pt-8">
        <p className="truncate text-[16px] font-semibold leading-snug">{c.name}</p>
        {c.place && (
          <p className="mt-0.5 flex items-center gap-1 text-[13px] text-muted-ink">
            <LuMapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{c.place}</span>
          </p>
        )}
        {c.rule && <p className="mt-2 truncate text-[13.5px] font-medium">{fmt(t.wallet.cardRule, { n: c.rule.need, reward: c.rule.reward })}</p>}
        {c.special && (
          <p className="mt-2 flex items-center gap-1 truncate rounded-full px-2.5 py-1 text-[12.5px] font-semibold" style={{ background: alpha(c.primaryColour, 0.11), color: mix(c.primaryColour, '#000000', 0.3) }}>
            <LuSparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{fmt(t.wallet.specialShort, { title: c.special })}</span>
          </p>
        )}
      </div>
    </a>
  );
}

function SectionTitle({ title, body, action }: { title: string; body?: string; action?: { href: string; label: string } }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-[20px] font-semibold leading-tight tracking-[-0.01em]">{title}</h2>
        {action && (
          <a href={action.href} className="shrink-0 text-[14px] font-medium text-espresso underline decoration-beige-strong underline-offset-4 hover:decoration-espresso">
            {action.label}
          </a>
        )}
      </div>
      {body && <p className="mt-1 text-[14px] text-muted-ink">{body}</p>}
    </div>
  );
}

export function WalletListPage({ items, offers = [], more = [] }: { items: WalletListItem[]; offers?: PublicOffer[]; more?: DirectoryCafe[] }) {
  const { t, user, locale } = usePage();
  const first = (user?.name ?? '').trim().split(/\s+/)[0] ?? '';
  const hasCards = items.length > 0;
  const greeting = first ? fmt(t.wallet[greetingKey()], { name: first }) : t.wallet[greetingKey()].replace(/,?\s*\{name\}/, '');
  return (
    <div className="min-h-screen bg-sand pb-16">
      <WorkBar />

      {/* the wallet: greeting and the customer's cards */}
      <div
        className="relative text-cream"
        style={{
          background: 'radial-gradient(80% 55% at 88% -5%, rgba(232, 213, 188, 0.20), transparent 62%), radial-gradient(60% 40% at 0% 100%, rgba(184, 111, 82, 0.16), transparent 70%), linear-gradient(180deg, #241916 0%, #3B2925 100%)',
        }}
      >
        <div className="pointer-events-none absolute inset-0 opacity-[0.045]" style={grain} aria-hidden="true" />
        <header className="relative mx-auto flex max-w-[640px] items-center justify-between px-4 pt-3.5">
          <Logo tone="light" href="/wallet" />
          <div className="flex items-center gap-2.5">
            <LanguageSwitcher tone="dark" />
            {user && (
              <a href="/account" className="flex h-10 w-10 items-center justify-center rounded-full bg-[#E8D5BC] font-display text-[16px] font-semibold text-coffee" aria-label={t.account.title} title={t.account.title}>
                {initial(first || user.email)}
              </a>
            )}
          </div>
        </header>
        <section className={`relative mx-auto max-w-[640px] px-4 pt-8 ${hasCards ? 'pb-[92px]' : 'pb-9'}`}>
          <h1 className="font-display text-[32px] font-semibold leading-[1.05] tracking-[-0.03em] text-cream sm:text-[38px]">{greeting}</h1>
          <p className="mt-2.5 max-w-[34ch] text-[16px] leading-snug text-[#E8D5BC]">{headline(items, t)}</p>
          {!hasCards && (
            <div className="mt-6 grid max-w-xs gap-2.5">
              <Island name="CafeScanner" props={{ labels: cafeScannerLabels(t), variant: 'secondary' }} />
            </div>
          )}
        </section>
      </div>

      <main className="relative mx-auto max-w-[640px] px-4">
        {hasCards && (
          <section className="-mt-[72px]" aria-label={t.wallet.yourCafes}>
            <ul className="space-y-3">
              {items.map((i) => (
                <li key={i.slug}>
                  <Pass i={i} />
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="mt-5">
          <FlashMessage />
        </div>

        {/* cafés the customer hasn't joined yet */}
        {more.length > 0 && (
          <section className="mt-6">
            <SectionTitle title={t.wallet.moreCafes} body={t.wallet.moreCafesBody} action={{ href: '/cafes', label: t.wallet.seeAllCafes }} />
            {/* phones: a row to swipe through; wider screens: two columns */}
            <ul className="-mx-4 mt-4 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden">
              {more.map((c) => (
                <li key={c.slug} className="w-[236px] shrink-0 snap-start sm:w-auto">
                  <CafeTile c={c} />
                </li>
              ))}
              <li className="w-[150px] shrink-0 snap-start sm:col-span-2 sm:w-auto">
                <a href="/cafes" className="flex h-full min-h-[200px] flex-col items-center justify-center gap-2 rounded-[20px] border-[1.5px] border-dashed border-beige-strong p-4 text-center text-[14px] font-medium text-espresso hover:bg-paper/60 sm:min-h-0 sm:flex-row sm:py-3.5">
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-paper ring-1 ring-beige">
                    <LuSearch className="h-5 w-5" aria-hidden="true" />
                  </span>
                  {t.wallet.seeAllCafes}
                </a>
              </li>
            </ul>
          </section>
        )}

        {/* offers across Perkora cafés */}
        <section className="mt-8">
          <SectionTitle title={t.wallet.offersTitle} body={t.wallet.offersBody} />
          {offers.length === 0 ? (
            <p className="mt-4 rounded-[18px] bg-paper p-5 text-[14.5px] text-muted-ink ring-1 ring-beige">{t.wallet.noOffers}</p>
          ) : (
            <ul className="mt-4 divide-y divide-beige overflow-hidden rounded-[20px] bg-paper ring-1 ring-beige">
              {offers.map((o) => (
                <li key={o.id}>
                  <a href={o.member ? `/wallet/${o.cafe.slug}/offers` : `/c/${o.cafe.slug}`} className="flex items-start gap-3.5 px-4 py-4 hover:bg-cream">
                    <CafeMark name={o.cafe.name} logoUrl={o.cafe.logoUrl} colour={o.cafe.primaryColour} size={42} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-[13px] text-muted-ink">{o.cafe.name}</span>
                        {o.member && <span className="badge badge-sage shrink-0">{t.wallet.yourCafe}</span>}
                      </span>
                      <span className="mt-0.5 block text-[15.5px] font-semibold leading-snug">{o.name}</span>
                      {o.description && <span className="mt-0.5 line-clamp-2 block text-[13.5px] text-muted-ink">{o.description}</span>}
                      <span className={`mt-2 inline-flex items-center rounded-full px-2.5 py-0.5 text-[12.5px] font-semibold ${o.running ? 'bg-success-tint text-success' : 'bg-sand text-ink'}`}>
                        {o.running ? t.wallet.offerNow : fmt(t.wallet.offerStarts, { date: dateNoYear(o.start, 'UTC', locale) })}
                        {o.end ? `, ${fmt(t.wallet.offerUntil, { date: dateNoYear(o.end, 'UTC', locale) })}` : ''}
                      </span>
                    </span>
                    <LuChevronRight className="mt-1 h-5 w-5 shrink-0 text-muted" aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* joining another café by its QR code */}
        {hasCards && (
          <section className="mt-8 flex flex-col gap-4 rounded-[20px] bg-paper p-5 ring-1 ring-beige sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <h2 className="text-[16px] font-semibold">{t.wallet.addAnotherTitle}</h2>
              <p className="mt-0.5 text-[14px] text-muted-ink">{t.wallet.addAnother}</p>
            </div>
            <div className="sm:w-[220px]">
              <Island name="CafeScanner" props={{ labels: cafeScannerLabels(t), variant: 'secondary' }} />
            </div>
          </section>
        )}

        <Island name="InstallPrompt" props={{ title: t.wallet.installTitle, body: t.wallet.installBody, iosHint: t.wallet.installIos, install: t.wallet.install, close: t.common.close, bottom: 16 }} />
        <p className="mt-10 text-center text-[13px] text-muted-ink">
          <a className="link" href="/privacy">
            {t.nav.privacy}
          </a>
          <span className="mx-2" aria-hidden="true">
            |
          </span>
          <a className="link" href="/terms">
            {t.nav.terms}
          </a>
        </p>
      </main>
    </div>
  );
}
