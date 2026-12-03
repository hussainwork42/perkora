import type { ReactNode } from 'react';
import { LuCake, LuCheck, LuClock3, LuHeart, LuSparkles, LuInfo, LuMapPin, LuQrCode, LuSearch, LuSmartphone, LuUserRoundX } from 'react-icons/lu';
import { Island } from '../../islands/Island';
import { MenuList } from '../../components/menu';
import { alpha, contrastText, mix } from '../../cn';
import { num, pct } from '../../../shared/format';
import { intlLocale } from '../../../shared/i18n';
import type { MenuSection } from '../../../server/domain/menu';
import { usePage } from '../../page-context';
import { CafeMark, Logo } from '../../components/brand';
import { CafeBar, type CafeLook } from '../../components/cafe-look';
import { Alert, Button, Field, Form, Input, LanguageSwitcher, PasswordField } from '../../components/ui';
import { PhoneFrame } from '../../components/mockups';
import { StampCardPanel, PassButton } from '../customer/parts';
import { fmt } from '../../../shared/i18n';
import type { PublicCafe } from '../../../server/domain/views';

export interface PreviewRule {
  need: number;
  reward: string;
}

const lookOf = (c: PublicCafe): CafeLook => ({
  name: c.name,
  logoUrl: c.logoUrl,
  bannerUrl: c.bannerUrl,
  primaryColour: c.primaryColour,
  secondaryColour: c.secondaryColour,
  layout: c.settings.pageLayout,
  tagline: c.settings.tagline,
});

function TopBar() {
  return (
    <header className="mx-auto flex h-16 w-full max-w-[1080px] items-center justify-between px-4 sm:px-6">
      <Logo href={null} />
      <LanguageSwitcher />
    </header>
  );
}

/** What a customer sees in their phone: the café's own card, a few stamps in. */
export function PreviewPhone({ cafe, rule, filled }: { cafe: PublicCafe; rule: PreviewRule; filled: number }) {
  const { t } = usePage();
  const look = lookOf(cafe);
  const prog = { id: 'preview', name: cafe.name, config: { stampsRequired: rule.need }, balance: filled, cardReward: { name: rule.reward } } as any;
  return (
    <PhoneFrame className="mx-auto w-[300px] sm:w-[320px]">
      <div className="pt-7">
        <CafeBar look={look} href="#" subtitle={t.common.poweredBy} />
        <div className="space-y-3 p-3.5 pb-6">
          <StampCardPanel
            p={prog}
            color={cafe.secondaryColour}
            icon={cafe.settings.stampIcon}
            pass={{ primary: cafe.primaryColour, secondary: cafe.secondaryColour }}
            footer={
              <PassButton href="#" colours={{ primary: cafe.primaryColour, secondary: cafe.secondaryColour }}>
                <LuQrCode className="h-5 w-5" aria-hidden="true" /> {t.wallet.showAtCounter}
              </PassButton>
            }
          />
        </div>
      </div>
    </PhoneFrame>
  );
}

/** The café colour, dark enough to read as text on cream. */
function inkOf(hex: string) {
  return contrastText(hex) === '#292421' ? mix(hex, '#000000', 0.5) : hex;
}

function Eyebrow({ colour, children }: { colour: string; children: ReactNode }) {
  return (
    <p className="text-[12px] font-semibold uppercase tracking-[0.12em]" style={{ color: colour }}>
      {children}
    </p>
  );
}

function SectionHead({ eyebrow, title, body, colour, badge }: { eyebrow: string; title: string; body?: string; colour: string; badge?: ReactNode }) {
  return (
    <div>
      <div className="flex items-center gap-2">
        <Eyebrow colour={colour}>{eyebrow}</Eyebrow>
        {badge}
      </div>
      <h2 className="mt-1.5 text-[22px] font-semibold leading-tight tracking-[-0.01em] sm:text-[24px]">{title}</h2>
      {body && <p className="mt-1.5 max-w-[52ch] text-[14.5px] text-muted-ink">{body}</p>}
    </div>
  );
}

/** A look at the owner dashboard, in the café's colours, with clearly labelled example numbers. */
function DashboardPeek({ cafe, need }: { cafe: PublicCafe; need: number }) {
  const { t, locale } = usePage();
  const d = t.preview.dash;
  const fg = contrastText(cafe.primaryColour);
  const ink = inkOf(cafe.primaryColour);
  const bars = [11, 15, 9, 17, 19, 23, 8, 13, 18, 16, 21, 22, 26, 12];
  const max = Math.max(...bars);
  const people = [
    { name: 'Elif K.', have: need - 1 },
    { name: 'Mert A.', have: need - 1 },
    { name: 'Sofia G.', have: Math.max(1, need - 2) },
  ];
  const tiles = [
    { label: d.members, value: num(64, locale), hint: d.membersHint, good: true },
    { label: d.returning, value: pct(0.58, locale), hint: d.returningHint },
    { label: d.stamps, value: num(143, locale), hint: d.stampsHint },
    { label: d.close, value: num(9, locale), hint: d.closeHint },
  ];
  return (
    <section className="panel p-5 sm:p-6">
      <SectionHead eyebrow={d.eyebrow} title={d.title} body={d.body} colour={ink} />
      <div className="mt-5 overflow-hidden rounded-[18px] border border-beige bg-cream shadow-card">
        <div className="flex items-center gap-3 px-4 py-3.5" style={{ background: cafe.primaryColour, color: fg }}>
          <CafeMark name={cafe.name} logoUrl={cafe.logoUrl} colour={mix(cafe.primaryColour, '#ffffff', 0.15)} size={36} className="ring-2 ring-white/30" />
          <div className="min-w-0 flex-1">
            <p className="text-[12.5px] opacity-80">{d.hello}</p>
            <p className="truncate text-[16px] font-semibold leading-tight">{cafe.name}</p>
          </div>
          <span className="rounded-full border border-current/30 px-2.5 py-0.5 text-[11.5px] font-semibold uppercase tracking-[0.08em] opacity-90">{d.example}</span>
        </div>
        <div className="grid grid-cols-2 gap-2.5 p-3 sm:grid-cols-4 sm:p-4">
          {tiles.map((x) => (
            <div key={x.label} className="rounded-[14px] border border-beige bg-paper p-3">
              <p className="text-[12.5px] leading-snug text-muted-ink">{x.label}</p>
              <p className="mt-0.5 text-[26px] font-semibold leading-tight tracking-[-0.02em] tnum">{x.value}</p>
              <p className={`text-[12px] leading-snug ${x.good ? 'font-medium text-success' : 'text-muted-ink'}`}>{x.hint}</p>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 gap-2.5 px-3 pb-3 sm:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] sm:px-4 sm:pb-4">
          <div className="rounded-[14px] border border-beige bg-paper p-3.5">
            <p className="text-[13px] font-medium">{d.chart}</p>
            <div className="mt-3 flex h-[104px] items-end gap-[5px]" aria-hidden="true">
              {bars.map((b, i) => (
                <span
                  key={i}
                  className="flex-1 rounded-t-[5px]"
                  style={{ height: `${Math.round((b / max) * 100)}%`, background: i === bars.length - 2 ? cafe.primaryColour : alpha(cafe.secondaryColour, 0.55) }}
                />
              ))}
            </div>
          </div>
          <div className="grid gap-2.5">
            <div className="rounded-[14px] border border-beige bg-paper p-3.5">
              <p className="text-[13px] font-medium">{d.almost}</p>
              <ul className="mt-2 space-y-2">
                {people.map((p) => (
                  <li key={p.name} className="flex items-center gap-2.5 text-[13px]">
                    <span className="w-[62px] shrink-0 truncate">{p.name}</span>
                    <span className="flex flex-1 gap-[3px]" aria-hidden="true">
                      {Array.from({ length: need }, (_, i) => (
                        <span key={i} className="h-1.5 flex-1 rounded-full" style={{ background: i < p.have ? cafe.secondaryColour : 'var(--color-beige)' }} />
                      ))}
                    </span>
                    <span className="w-9 shrink-0 text-right text-muted-ink tnum">
                      {p.have}/{need}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex items-start gap-3 rounded-[14px] border border-beige bg-paper p-3.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-terracotta-tint text-terracotta-ink">
                <LuUserRoundX className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-[13px] font-medium">{d.missing}</p>
                <p className="text-[12.5px] text-muted-ink">{d.missingBody}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
      <p className="mt-3 text-center text-[12.5px] text-muted-ink">
        <LuInfo className="mr-1 inline h-3.5 w-3.5 align-[-2px]" aria-hidden="true" />
        {d.note}
      </p>
    </section>
  );
}

/** Offers the owner could switch on, in the café's colours. */
function OfferIdeas({ cafe }: { cafe: PublicCafe }) {
  const { t } = usePage();
  const o = t.preview.offers;
  const fg = contrastText(cafe.primaryColour);
  const ideas = [
    { Icon: LuSparkles, title: o.dayTitle, body: o.dayBody, tag: o.everyPlan },
    { Icon: LuClock3, title: o.happyTitle, body: o.happyBody, tag: o.premium },
    { Icon: LuCake, title: o.birthdayTitle, body: o.birthdayBody, tag: o.premium },
    { Icon: LuHeart, title: o.missTitle, body: o.missBody, tag: o.premium },
  ];
  return (
    <section className="panel p-5 sm:p-6">
      <SectionHead
        eyebrow={o.eyebrow}
        title={o.title}
        body={o.body}
        colour={inkOf(cafe.primaryColour)}
      />
      <ul className="mt-5 grid gap-2.5">
        {ideas.map(({ Icon, title, body, tag }) => (
          <li key={title} className="flex items-center gap-3.5 rounded-[16px] p-3.5" style={{ background: mix(cafe.primaryColour, '#ffffff', 0.9) }}>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full" style={{ background: cafe.primaryColour, color: fg }}>
              <Icon className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="text-[15px] font-semibold leading-snug">{title}</span>
                <span className={`rounded-full px-2 py-px text-[10.5px] font-semibold uppercase tracking-[0.06em] ${tag === o.premium ? 'bg-espresso text-cream' : 'bg-success-tint text-success'}`}>{tag}</span>
              </span>
              <span className="block text-[13.5px] text-muted-ink">{body}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function PreviewPage({ cafe, token, rule, previewUrl, joinUrl, posterSvg, phoneSvg, price, menu = [] }: {
  cafe: PublicCafe;
  token: string;
  rule: PreviewRule;
  previewUrl: string;
  joinUrl: string;
  posterSvg: string;
  phoneSvg: string;
  price: string | null;
  menu?: MenuSection[];
}) {
  const { t, locale } = usePage();
  const p = t.preview;
  const need = rule.need;
  const filled = Math.max(1, Math.min(need - 2, Math.round(need * 0.67)));
  const claim = `/p/${token}/claim`;
  const ruleLine = fmt(t.cafe.stampRule, { n: need, reward: rule.reward });
  const ink = inkOf(cafe.primaryColour);
  const tryLabels = p.tryIt;
  return (
    <div className="min-h-screen bg-cream pb-28 md:pb-16">
      <TopBar />
      <main className="mx-auto max-w-[1080px] space-y-4 px-4 sm:px-6">
        {/* hero: the café's own card */}
        <section className="grid grid-cols-1 items-center gap-10 pb-8 pt-4 md:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] md:pb-12 md:pt-10">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-beige bg-paper py-1 pl-1 pr-3 text-[13.5px] font-medium">
              <CafeMark name={cafe.name} logoUrl={cafe.logoUrl} colour={cafe.primaryColour} size={26} className="rounded-full" />
              {fmt(p.madeFor, { cafe: cafe.name })}
            </p>
            <h1 className="mt-5 font-display text-[40px] font-semibold leading-[1.05] tracking-[-0.035em] sm:text-[54px]">{p.title}</h1>
            <p className="mt-4 max-w-[44ch] text-[17px] text-muted-ink">{p.intro}</p>
            <div className="mt-7 hidden flex-wrap items-center gap-3 md:flex">
              <a href={claim} className="btn btn-primary btn-lg">
                {p.cta}
              </a>
              <a href={joinUrl} className="btn btn-secondary btn-lg">
                {p.seeCustomerPage}
              </a>
            </div>
            <p className="mt-3 hidden text-[13.5px] text-muted-ink md:block">{p.ctaNote}</p>
          </div>
          <div>
            <PreviewPhone cafe={cafe} rule={rule} filled={filled} />
            <p className="mt-4 text-center text-[13px] text-muted-ink">{p.cardLabel}</p>
          </div>
        </section>

        {/* how it works, and a counter to try */}
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2 md:items-start">
          <div className="panel p-5 sm:p-6">
            <h2 className="text-[22px] font-semibold leading-tight tracking-[-0.01em] sm:text-[24px]">{p.stepsTitle}</h2>
            <ol className="mt-4 space-y-4">
              {p.steps.map((s, i) => (
                <li key={i} className="flex gap-3.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[14px] font-semibold tnum" style={{ background: cafe.primaryColour, color: contrastText(cafe.primaryColour) }}>
                    {i + 1}
                  </span>
                  <span className="text-[15px]">
                    <span className="block font-semibold">{s.title}</span>
                    <span className="text-muted-ink">{fmt(s.body, { n: need, reward: rule.reward.toLowerCase() })}</span>
                  </span>
                </li>
              ))}
            </ol>
            <ul className="mt-6 flex flex-wrap gap-2">
              {t.home.heroPoints.map((x) => (
                <li key={x} className="inline-flex items-center gap-1.5 rounded-full bg-sand px-3 py-1.5 text-[13px] font-medium">
                  <LuCheck className="h-3.5 w-3.5" style={{ color: ink }} aria-hidden="true" /> {x}
                </li>
              ))}
            </ul>
          </div>
          <div className="panel p-5 sm:p-6" id="try">
            <SectionHead eyebrow={tryLabels.eyebrow} title={tryLabels.title} body={tryLabels.body} colour={ink} />
            <div className="mt-4">
              <Island
                name="CounterDemo"
                props={{
                  primary: cafe.primaryColour,
                  onPrimary: contrastText(cafe.primaryColour),
                  secondary: cafe.secondaryColour,
                  need,
                  reward: rule.reward,
                  labels: {
                    customer: tryLabels.customer,
                    customerHint: tryLabels.customerHint,
                    scan: tryLabels.scan,
                    quick: tryLabels.quick,
                    scanning: tryLabels.scanning,
                    stamped: tryLabels.stamped,
                    progress: tryLabels.progress,
                    undo: tryLabels.undo,
                    oneMore: tryLabels.oneMore,
                    next: tryLabels.next,
                    undone: tryLabels.undone,
                    full: tryLabels.full,
                    rewardReady: tryLabels.rewardReady,
                    redeem: tryLabels.redeem,
                    given: tryLabels.given,
                    givenBody: tryLabels.givenBody,
                    again: tryLabels.again,
                    demoNote: tryLabels.demoNote,
                  },
                }}
              />
            </div>
          </div>
        </section>

        {/* the owner's dashboard */}
        <DashboardPeek cafe={cafe} need={need} />

        {/* their own numbers, and offers */}
        <section className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <div className="panel p-5 sm:p-6">
            <SectionHead eyebrow={p.cost.eyebrow} title={p.cost.title} body={p.cost.body} colour={ink} />
            <div className="mt-5">
              <Island
                name="RewardCost"
                props={{
                  currency: cafe.currency,
                  locale: intlLocale(locale),
                  need,
                  price: cafe.currency === 'TRY' ? '120' : '3.50',
                  cost: cafe.currency === 'TRY' ? '30' : '0.90',
                  accent: ink,
                  labels: {
                    price: p.cost.price,
                    cost: p.cost.cost,
                    stamps: p.cost.stamps,
                    share: p.cost.share,
                    shareBody: p.cost.shareBody,
                    card: p.cost.card,
                    free: p.cost.free,
                    like: p.cost.like,
                    extra: p.cost.extra,
                    extraBody: p.cost.extraBody,
                    fewer: p.cost.fewer,
                    more: p.cost.more,
                  },
                }}
              />
            </div>
          </div>
          <OfferIdeas cafe={cafe} />
        </section>

        {/* their menu, when the preview has one */}
        {menu.length > 0 && (
          <section className="panel grid grid-cols-1 items-center gap-6 p-5 sm:p-6 md:grid-cols-[minmax(0,1fr)_300px]">
            <div>
              <SectionHead eyebrow={t.cafe.menu} title={p.menuTitle} body={p.menuBody} colour={ink} />
              <ul className="mt-5 space-y-2.5">
                {(t.featuresPage.sections.find((s) => s.key === 'menu')?.points ?? []).map((x) => (
                  <li key={x} className="flex items-start gap-2.5 text-[14.5px]">
                    <LuCheck className="mt-[3px] h-4 w-4 shrink-0" style={{ color: ink }} aria-hidden="true" /> {x}
                  </li>
                ))}
              </ul>
            </div>
            <PhoneFrame className="mx-auto w-[280px]">
              <div className="relative max-h-[470px] overflow-hidden pt-7">
                <CafeBar look={lookOf(cafe)} href="#" subtitle={t.cafe.menu} />
                <div className="p-3">
                  <div className="card p-4">
                    <MenuList sections={menu} currency={cafe.currency} accent={ink} limit={8} />
                  </div>
                </div>
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-cream to-transparent" aria-hidden="true" />
              </div>
            </PhoneFrame>
          </section>
        )}

        {/* counter poster and directory listing */}
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="panel p-5 sm:p-6">
            <h2 className="text-[19px] font-semibold">{p.counterTitle}</h2>
            <p className="mt-1 text-[14.5px] text-muted-ink">{p.counterBody}</p>
            <div className="mx-auto mt-5 max-w-[260px] rounded-[18px] border border-beige bg-white px-5 pb-5 pt-6 text-center shadow-card">
              <CafeMark name={cafe.name} logoUrl={cafe.logoUrl} colour={cafe.primaryColour} size={44} className="mx-auto" />
              <p className="mt-2.5 font-display text-[19px] font-semibold leading-tight">{cafe.name}</p>
              <p className="text-[13px] text-muted-ink">{p.posterJoin}</p>
              <div className="mx-auto mt-3 w-[150px] [&>svg]:h-auto [&>svg]:w-full" aria-hidden="true" dangerouslySetInnerHTML={{ __html: posterSvg }} />
              <p className="mt-2 text-[12.5px] font-medium">{p.posterScan}</p>
              <p className="mt-0.5 text-[11.5px] text-muted-ink">{ruleLine}</p>
            </div>
          </div>
          <div className="panel p-5 sm:p-6">
            <h2 className="text-[19px] font-semibold">{p.listTitle}</h2>
            <p className="mt-1 text-[14.5px] text-muted-ink">{p.listBody}</p>
            <div className="mt-4 rounded-[14px] border border-beige bg-cream p-3">
              <p className="mb-2 flex items-center gap-2 rounded-[10px] border border-beige bg-paper px-3 py-2 text-[13px] text-muted">
                <LuSearch className="h-4 w-4" aria-hidden="true" /> {cafe.city || 'Girne'}
              </p>
              <div className="card flex items-center gap-3.5 p-3.5">
                <CafeMark name={cafe.name} logoUrl={cafe.logoUrl} colour={cafe.primaryColour} size={48} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[16px] font-semibold">{cafe.name}</span>
                  <span className="flex items-center gap-1 text-[13px] text-muted-ink">
                    <LuMapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{[cafe.address, cafe.city].filter(Boolean).join(', ')}</span>
                  </span>
                  <span className="block truncate text-[13px] text-muted-ink">{ruleLine}</span>
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* price and opening on another phone */}
        <section className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_auto]">
          <div className="panel flex flex-col justify-center p-5 sm:p-6" style={{ background: mix(cafe.primaryColour, '#ffffff', 0.92) }}>
            {price && <p className="text-[20px] font-semibold tracking-[-0.01em]">{fmt(p.price, { price })}</p>}
            <p className="mt-1 text-[14.5px] text-muted-ink">{fmt(p.notLive, { cafe: cafe.name })}</p>
            <div className="mt-4 flex flex-wrap gap-3">
              <a href={claim} className="btn btn-primary btn-lg">
                {p.cta}
              </a>
              <a href={joinUrl} className="btn btn-secondary btn-lg md:hidden">
                {p.seeCustomerPage}
              </a>
            </div>
          </div>
          <div className="panel flex items-center gap-4 p-5">
            <div className="w-[112px] shrink-0 [&>svg]:h-auto [&>svg]:w-full" aria-hidden="true" dangerouslySetInnerHTML={{ __html: phoneSvg }} />
            <div className="max-w-[16ch]">
              <p className="flex items-center gap-1.5 text-[15px] font-semibold">
                <LuSmartphone className="h-4 w-4 shrink-0" aria-hidden="true" /> {p.openOnPhone}
              </p>
              <p className="mt-1 text-[13.5px] text-muted-ink">{p.openOnPhoneBody}</p>
              <span className="sr-only">{previewUrl}</span>
            </div>
          </div>
        </section>
        <div className="py-10 text-center">
          <Logo href={null} className="opacity-60" />
        </div>
      </main>

      {/* phones: the main action stays in reach */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-beige bg-paper/90 px-4 pt-3 backdrop-blur-xl md:hidden" style={{ paddingBottom: 'calc(12px + env(safe-area-inset-bottom))' }}>
        <a href={claim} className="btn btn-primary btn-lg w-full">
          {p.cta}
        </a>
        <p className="mt-1.5 text-center text-[12.5px] text-muted-ink">{p.ctaNote}</p>
      </div>
    </div>
  );
}

export function ClaimPage({ cafe, token, rule, errors = {}, values = {}, blocked }: {
  cafe: PublicCafe;
  token: string;
  rule: PreviewRule;
  errors?: Record<string, string>;
  values?: Record<string, string>;
  blocked?: 'admin' | 'demo' | 'customer' | null;
}) {
  const { t, user } = usePage();
  const p = t.preview;
  const action = `/p/${token}/claim`;
  return (
    <div className="min-h-screen bg-cream">
      <TopBar />
      <main className="mx-auto grid max-w-[980px] grid-cols-1 items-start gap-10 px-4 pb-16 pt-4 sm:px-6 md:grid-cols-[minmax(0,1fr)_auto] md:pt-10">
        <div className="panel p-6 sm:p-8">
          <CafeMark name={cafe.name} logoUrl={cafe.logoUrl} colour={cafe.primaryColour} size={52} />
          <h1 className="mt-4 text-[26px] font-semibold leading-tight">{fmt(p.claimTitle, { cafe: cafe.name })}</h1>
          <p className="mt-1.5 text-muted-ink">{p.claimIntro}</p>
          {errors.form && (
            <Alert tone="error" className="mt-5">
              {errors.form}
            </Alert>
          )}
          {blocked ? (
            <Alert tone="warning" className="mt-5">
              {blocked === 'admin' ? p.claimAdmin : blocked === 'customer' ? p.claimCustomer : p.claimDemo}
            </Alert>
          ) : user ? (
            <Form action={action} className="mt-6 grid gap-4">
              <p className="rounded-[12px] border border-beige bg-cream px-4 py-3 text-[14.5px]">{fmt(p.claimSignedIn, { email: user.email })}</p>
              <Button size="lg">{p.claimContinue}</Button>
              <p className="text-[13.5px] text-muted-ink">{p.ctaNote}</p>
            </Form>
          ) : (
            <Form action={action} className="mt-6 grid gap-5" noValidate>
              <Field label={t.common.email} name="email" error={errors.email}>
                <Input name="email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" required maxLength={254} defaultValue={values.email} error={errors.email} autoFocus />
              </Field>
              <PasswordField label={t.common.password} hint={t.auth.passwordHint} error={errors.password} autoComplete="new-password" />
              <p className="text-[13px] text-muted-ink">
                {t.auth.terms.split(/(\{terms\}|\{privacy\})/).map((part, i) =>
                  part === '{terms}' ? (
                    <a key={i} className="link" href="/terms" target="_blank">
                      {t.nav.terms}
                    </a>
                  ) : part === '{privacy}' ? (
                    <a key={i} className="link" href="/privacy" target="_blank">
                      {t.nav.privacy}
                    </a>
                  ) : (
                    <span key={i}>{part}</span>
                  ),
                )}
              </p>
              <Button size="lg">{p.claimButton}</Button>
            </Form>
          )}
          <div className="mt-6 border-t border-beige pt-5 text-[14.5px] text-muted-ink">
            {user ? (
              <Form action="/sign-out" className="inline">
                <input type="hidden" name="next" value={action} />
                <button type="submit" className="link">
                  {p.claimOther}
                </button>
              </Form>
            ) : (
              <>
                {p.haveAccount}{' '}
                <a className="link" href={`/sign-in?as=cafe&next=${encodeURIComponent(action)}`}>
                  {t.common.signIn}
                </a>
              </>
            )}
            <span className="mx-2 text-muted">·</span>
            <a className="link" href={`/p/${token}`}>
              {p.backToPreview}
            </a>
          </div>
        </div>
        <div className="hidden md:block">
          <PreviewPhone cafe={cafe} rule={rule} filled={Math.max(1, rule.need - 2)} />
        </div>
      </main>
    </div>
  );
}

export function ClaimedPage({ cafe }: { cafe: PublicCafe }) {
  const { t } = usePage();
  return (
    <div className="min-h-screen bg-cream">
      <TopBar />
      <main className="mx-auto max-w-[520px] px-4 pb-16 pt-10">
        <div className="panel p-6 text-center sm:p-8">
          <CafeMark name={cafe.name} logoUrl={cafe.logoUrl} colour={cafe.primaryColour} size={56} className="mx-auto" />
          <h1 className="mt-4 text-[24px] font-semibold">{fmt(t.preview.claimed, { cafe: cafe.name })}</h1>
          <div className="mt-6 grid gap-2.5">
            <a href="/sign-in?as=cafe" className="btn btn-primary btn-lg w-full">
              {t.preview.claimedSignIn}
            </a>
            <a href={`/c/${cafe.slug}`} className="btn btn-secondary w-full">
              {t.preview.seeCustomerPage}
            </a>
          </div>
        </div>
      </main>
    </div>
  );
}
