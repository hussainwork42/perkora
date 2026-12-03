import { LuChevronRight, LuMapPin, LuMessageCircle, LuQrCode, LuSparkles, LuUser, LuUserPlus, LuUtensils, LuNavigation, LuPhone, LuInstagram, LuSearch } from 'react-icons/lu';
import { MenuList } from '../../components/menu';
import type { MenuSection } from '../../../server/domain/menu';
import { usePage } from '../../page-context';
import { Island } from '../../islands/Island';
import { CafeMark, Logo, RewardBadgeIcon } from '../../components/brand';
import { CafeHero } from '../../components/cafe-look';
import { Alert, Button, Checkbox, DemoBanner, Field, FlashMessage, Form, Input, LanguageSwitcher, PasswordField, Select, TermsNote, WorkBar } from '../../components/ui';
import { PlainCustomerLayout, WalletLayout, type WalletCafe } from '../../layouts/WalletLayout';
import { ActivityList, ChallengeCard, OfferCard, PassButton, PointsPanel, ProgrammeSummary, SpecialCard, StampCardPanel, VoucherCard } from './parts';
import type { Special } from '../../../shared/schemas';
import { fmt, plural, type Messages } from '../../../shared/i18n';
import { dateNoYear, dateShort, formatMemberCode, num } from '../../../shared/format';
import type { MemberView, OfferView, ProgrammeView, PublicCafe } from '../../../server/domain/views';
import { alpha, contrastText, mix } from '../../cn';

/* ---------------------------------------------------------------- public café page */

/** The café's menu on its public page. */
function CafeMenuCard({ cafe, menu }: { cafe: PublicCafe; menu: MenuSection[] }) {
  const { t } = usePage();
  if (!menu.length) return null;
  return (
    <section className="card scroll-mt-4 p-5" id="menu">
      <h2 className="mb-3 flex items-center gap-2 text-[17px] font-semibold">
        <LuUtensils className="h-[18px] w-[18px]" style={{ color: cafe.primaryColour }} aria-hidden="true" /> {t.cafe.menu}
      </h2>
      <MenuList sections={menu} currency={cafe.currency} accent={cafe.primaryColour} />
    </section>
  );
}

export function CafePublicPage({ cafe, programmes, offers, state, errors = {}, values = {}, referral, previewToken, ownCafe, menu = [], upcoming = [], special = null, today = '' }: {
  cafe: PublicCafe;
  menu?: MenuSection[];
  upcoming?: OfferView[];
  special?: Special | null;
  today?: string;
  programmes: ProgrammeView[];
  offers: OfferView[];
  state: 'guest' | 'signed-in' | 'member' | 'unavailable' | 'preview' | 'cafe-account';
  previewToken?: string | null;
  ownCafe?: boolean;
  errors?: Record<string, string>;
  values?: Record<string, string>;
  referral?: { code: string; valid: boolean; on: 'join' | 'first_visit'; friendReward: string } | null;
}) {
  const { t, user } = usePage();
  const fg = contrastText(cafe.primaryColour);
  return (
    <div className="min-h-screen bg-cream pb-16">
      {cafe.isDemo && <DemoBanner />}
      {!ownCafe && <WorkBar />}
      {state === 'preview' && (
        <div className="bg-espresso px-4 py-2.5 text-center text-[13.5px] text-cream" role="note">
          <span className="font-semibold">{t.preview.badge}</span> · {fmt(t.preview.notLive, { cafe: cafe.name })}
          {previewToken && (
            <a href={`/p/${previewToken}`} className="ml-2 font-medium underline underline-offset-4">
              {t.preview.backToPreview}
            </a>
          )}
        </div>
      )}
      <CafeHero
        look={{ name: cafe.name, logoUrl: cafe.logoUrl, bannerUrl: cafe.bannerUrl, primaryColour: cafe.primaryColour, secondaryColour: cafe.secondaryColour, layout: cafe.settings.pageLayout, tagline: cafe.settings.tagline }}
        title={fmt(t.cafe.joinTitle, { cafe: cafe.name })}
        topBar={
          <>
            <span className="flex items-center gap-1.5">
              <Island name="BackButton" props={{ fallback: user ? '/wallet' : '/cafes', label: t.common.back, tone: cafe.settings.pageLayout === 'minimal' || (cafe.settings.pageLayout === 'classic' && fg === '#292421') ? 'plain' : 'onColour' }} />
              <span className="text-[12.5px] opacity-80">{t.common.poweredBy}</span>
            </span>
            <LanguageSwitcher tone={cafe.settings.pageLayout === 'minimal' || (cafe.settings.pageLayout === 'classic' && fg === '#292421') ? 'light' : 'dark'} />
          </>
        }
      >
        {cafe.description && <p className="mt-2 max-w-[46ch] text-[15.5px]">{cafe.description}</p>}
        {(cafe.city || cafe.address) && (
          <p className="mt-3 flex items-center gap-1.5 text-[13.5px]">
            <LuMapPin className="h-4 w-4" aria-hidden="true" />
            {[cafe.address, cafe.city].filter(Boolean).join(', ')}
          </p>
        )}
      </CafeHero>

      <main className="mx-auto -mt-5 max-w-[560px] space-y-4 px-4">
        <FlashMessage />
        {special && !(ownCafe && state !== 'preview') && state !== 'cafe-account' && state !== 'unavailable' && <SpecialCard special={special} today={today} primary={cafe.primaryColour} />}
        {ownCafe && state !== 'preview' ? (
          <section className="card p-5">
            <h2 className="text-[19px] font-semibold">{t.common.ownCafe}</h2>
            <p className="mt-1 text-[14.5px] text-muted-ink">{t.common.ownCafeBody}</p>
            <a href={user?.work?.href ?? '/home'} className="btn btn-primary btn-lg mt-4 w-full">
              {user?.work?.role === 'staff' ? t.common.openCounter : t.common.openDashboard}
            </a>
          </section>
        ) : state === 'cafe-account' ? (
          <section className="card p-5">
            <h2 className="text-[19px] font-semibold">{t.cafe.cafeAccountTitle}</h2>
            <p className="mt-1 text-[14.5px] text-muted-ink">{t.cafe.cafeAccountBody}</p>
            <div className="mt-4 grid gap-2.5">
              <a href={user?.work?.href ?? '/home'} className="btn btn-primary btn-lg w-full">
                {user?.work?.role === 'staff' ? t.common.openCounter : t.common.openDashboard}
              </a>
              <Form action="/sign-out">
                <input type="hidden" name="next" value={`/c/${cafe.slug}`} />
                <button type="submit" className="btn btn-secondary w-full">
                  {t.common.signOut}
                </button>
              </Form>
            </div>
          </section>
        ) : state === 'unavailable' ? (
          <Alert tone="warning">{t.cafe.unavailable}</Alert>
        ) : state === 'preview' ? (
          <>
            <section className="card p-5">
              <h2 className="text-[19px] font-semibold">{t.cafe.join}</h2>
              {(() => {
                const sp = programmes.find((p) => p.type === 'stamps');
                return sp?.cardReward ? <p className="mt-1 text-[14.5px] text-muted-ink">{fmt(t.cafe.stampRule, { n: Number(sp.config?.stampsRequired ?? 9), reward: sp.cardReward.name })}</p> : null;
              })()}
              <div className="mt-4 grid gap-3 opacity-60" aria-hidden="true">
                <span className="input flex items-center text-muted">{t.common.email}</span>
                <span className="input flex items-center text-muted">{t.common.password}</span>
                <span className="btn btn-primary btn-lg pointer-events-none w-full">{t.cafe.joinCta}</span>
              </div>
              <p className="mt-4 rounded-[12px] bg-sand px-4 py-3 text-[14px]">
                <span className="font-semibold">{t.preview.joinTitle}.</span> {fmt(t.preview.joinBody, { cafe: cafe.name })}
              </p>
              {previewToken && (
                <a href={`/p/${previewToken}/claim`} className="btn btn-primary btn-lg mt-4 w-full">
                  {t.preview.cta}
                </a>
              )}
            </section>
            {programmes.length > 0 && (
              <section className="card p-5">
                <h2 className="text-[17px] font-semibold">{t.cafe.programmes}</h2>
                <div className="mt-3 space-y-4 divide-y divide-beige">
                  {programmes.map((p) => (
                    <div key={p.id} className="flex gap-3 pt-4 first:pt-0">
                      <RewardBadgeIcon icon={p.type === 'stamps' ? (p.cardReward?.icon ?? 'coffee') : 'star'} size="sm" />
                      <div>
                        <p className="text-[13px] font-medium text-muted-ink">{p.name}</p>
                        <ProgrammeSummary p={p} currency={cafe.currency} />
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}
            <CafeMenuCard cafe={cafe} menu={menu} />
          </>
        ) : (
          <>
            {referral && (
              <Alert tone={referral.valid ? 'success' : 'info'}>
                {referral.valid
                  ? `${referral.on === 'join' ? t.cafe.referralAppliedJoin : t.cafe.referralAppliedVisit}${referral.friendReward ? ' ' + fmt(t.cafe.referralYouGet, { reward: referral.friendReward }) : ''}`
                  : t.cafe.referralInvalid}
              </Alert>
            )}
            {state === 'member' ? (
              <section className="card p-5 text-center">
                <p className="text-[15px] font-medium">{t.cafe.alreadyMember}</p>
                <a href={`/wallet/${cafe.slug}`} className="btn btn-primary btn-lg mt-4 w-full">
                  {t.cafe.openCard}
                </a>
              </section>
            ) : state === 'signed-in' ? (
              <section className="card p-5">
                <Form action={`/c/${cafe.slug}/join`} className="space-y-4">
                  {referral?.valid && <input type="hidden" name="ref" value={referral.code} />}
                  <Checkbox name="marketing" value="1" label={fmt(t.cafe.marketing, { cafe: cafe.name })} hint={t.cafe.marketingHelp} />
                  <Button size="lg" className="w-full">
                    {fmt(t.cafe.joinSignedIn, { name: user?.name.split(' ')[0] ?? '' })}
                  </Button>
                </Form>
              </section>
            ) : (
              <section className="card p-5">
                <h2 className="text-[19px] font-semibold">{t.cafe.join}</h2>
                {(() => {
                  const sp = programmes.find((p) => p.type === 'stamps');
                  return sp?.cardReward ? <p className="mt-1 text-[14.5px] text-muted-ink">{fmt(t.cafe.stampRule, { n: Number(sp.config?.stampsRequired ?? 9), reward: sp.cardReward.name })}</p> : null;
                })()}
                <Form action={`/c/${cafe.slug}/join`} className="mt-4 space-y-4" noValidate>
                  {referral?.valid && <input type="hidden" name="ref" value={referral.code} />}
                  {errors.form && <Alert tone="error">{errors.form}</Alert>}
                  <Field label={t.common.email} name="email" error={errors.email}>
                    <Input name="email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" required defaultValue={values.email} error={errors.email} />
                  </Field>
                  <PasswordField label={t.common.password} hint={t.auth.passwordHint} error={errors.password} autoComplete="new-password" />
                  <Checkbox name="marketing" value="1" defaultChecked={values.marketing === '1'} label={fmt(t.cafe.marketing, { cafe: cafe.name })} hint={t.cafe.marketingHelp} />
                  <TermsNote />
                  <Button size="lg" className="w-full">
                    {t.cafe.joinCta}
                  </Button>
                </Form>
                <p className="mt-4 text-center text-[14px]">
                  <a className="link" href={`/sign-in?next=${encodeURIComponent(`/c/${cafe.slug}${referral?.valid ? `?ref=${referral.code}` : ''}`)}`}>
                    {t.cafe.signInToJoin}
                  </a>
                </p>
              </section>
            )}

            <section className="card p-5">
              <h2 className="text-[17px] font-semibold">{t.cafe.programmes}</h2>
              <div className="mt-3 space-y-4 divide-y divide-beige">
                {programmes.map((p) => (
                  <div key={p.id} className="flex gap-3 pt-4 first:pt-0">
                    <RewardBadgeIcon icon={p.type === 'stamps' ? (p.cardReward?.icon ?? 'coffee') : 'star'} size="sm" />
                    <div>
                      <p className="text-[13px] font-medium text-muted-ink">{p.name}</p>
                      <ProgrammeSummary p={p} currency={cafe.currency} />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <CafeMenuCard cafe={cafe} menu={menu} />

            {cafe.isDemo && state === 'guest' && (
              <section className="rounded-[14px] border border-dashed border-warning/60 bg-warning-tint/60 p-5">
                <p className="flex items-center gap-2 text-[14.5px] font-semibold text-warning-ink">
                  <LuSparkles className="h-4 w-4" aria-hidden="true" /> {t.cafe.demoShortcut}
                </p>
                <p className="mt-1 text-[14px] text-ink/80">{t.cafe.demoShortcutBody}</p>
                <Form action={`/c/${cafe.slug}/demo-join`} className="mt-3">
                  <Button variant="secondary" className="w-full">
                    {t.cafe.demoShortcutButton}
                  </Button>
                </Form>
              </section>
            )}

            {offers.length + upcoming.length > 0 && (
              <section>
                <h2 className="mb-3 mt-6 text-[17px] font-semibold">{t.cafe.offers}</h2>
                <div className="space-y-3">
                  {offers.map((o) => (
                    <OfferCard key={o.id} o={o} tz={cafe.timezone} />
                  ))}
                  {upcoming.map((o) => (
                    <OfferCard key={o.id} o={o} tz={cafe.timezone} upcoming />
                  ))}
                </div>
              </section>
            )}
            {programmes.some((p) => p.terms) && (
              <details className="card p-5 text-[14px]">
                <summary className="cursor-pointer font-medium">{t.cafe.terms}</summary>
                {programmes
                  .filter((p) => p.terms)
                  .map((p) => (
                    <p key={p.id} className="mt-3 whitespace-pre-line text-muted-ink">
                      <span className="font-medium text-ink">{p.name}: </span>
                      {p.terms}
                    </p>
                  ))}
              </details>
            )}
          </>
        )}
        <div className="pt-6 text-center">
          <Logo className="opacity-70" />
        </div>
      </main>
    </div>
  );
}

/* ---------------------------------------------------------------- wallet */

export interface WalletListItem {
  slug: string;
  name: string;
  logoUrl: string | null;
  primaryColour: string;
  place: string;
  ready: number;
  stamps: { have: number; need: number; left: number; reward: string } | null;
  points: number | null;
  /** Title of the café's offer of the day, when one is showing today. */
  special?: string | null;
}

/** A Perkora café the customer hasn't joined yet. */
export interface DirectoryCafe {
  slug: string;
  name: string;
  logoUrl: string | null;
  primaryColour: string;
  place: string;
  rule: { need: number; reward: string } | null;
  special: string | null;
  isDemo: boolean;
}

export interface PublicOffer {
  id: string;
  name: string;
  description: string | null;
  start: string;
  end: string | null;
  running: boolean;
  member: boolean;
  cafe: { slug: string; name: string; logoUrl: string | null; primaryColour: string };
}

export function cafeScannerLabels(t: Messages) {
  return {
    open: t.wallet.scanCafe,
    scanning: t.wallet.scanCafeHint,
    starting: t.terminal.cameraStarting,
    close: t.terminal.stopScan,
    notCafe: t.wallet.scanNotCafe,
    memberCode: t.wallet.scanMemberCode,
    denied: t.wallet.cameraDenied,
    unsupported: t.wallet.cameraUnsupported,
    insecure: t.wallet.cameraInsecure,
    nocamera: t.wallet.cameraMissing,
  };
}

/** One café card on the customer's home: their progress there, in the café's colours. */
function CafePass({ i }: { i: WalletListItem }) {
  const { t } = usePage();
  const fg = contrastText(i.primaryColour);
  const s = i.stamps;
  return (
    <a
      href={`/wallet/${i.slug}`}
      className="rise relative block overflow-hidden rounded-[22px] p-4 transition-transform active:scale-[0.985]"
      style={{
        color: fg,
        background: `radial-gradient(120% 90% at 100% 0%, ${alpha(mix(i.primaryColour, '#ffffff', 0.35), 0.5)} 0%, transparent 60%), linear-gradient(165deg, ${mix(i.primaryColour, '#ffffff', 0.08)}, ${mix(i.primaryColour, '#000000', 0.2)})`,
        boxShadow: `0 14px 28px -18px ${alpha(mix(i.primaryColour, '#000000', 0.4), 0.8)}`,
      }}
    >
      <div className="flex items-center gap-3.5">
        <CafeMark name={i.name} logoUrl={i.logoUrl} colour={mix(i.primaryColour, '#ffffff', 0.15)} size={46} className="ring-1 ring-white/25" />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-display text-[17px] font-semibold">{i.name}</span>
          {i.place && <span className="block truncate text-[13px] opacity-75">{i.place}</span>}
        </span>
        {s && (
          <span className="rounded-full bg-white/20 px-2.5 py-1 text-[13px] font-semibold tnum">
            {`${s.have}/${s.need}`}
          </span>
        )}
        <LuChevronRight className="h-5 w-5 shrink-0 opacity-70" aria-hidden="true" />
      </div>
      {s && (
        <div className="mt-3.5">
          <div className="h-1.5 overflow-hidden rounded-full bg-white/20" aria-hidden="true">
            <div className="h-full rounded-full" style={{ width: `${(s.have / s.need) * 100}%`, background: fg }} />
          </div>
          <p className="mt-2 text-[13.5px] font-medium">{i.ready > 0 ? `${t.wallet.rewardWaiting} · ${plural(t.wallet.rewardsReady, i.ready)}` : s.left === 0 ? t.wallet.cardFull : plural(t.wallet.stampsToGo, s.left, { reward: s.reward.toLowerCase() })}</p>
        </div>
      )}
      {!s && (
        <p className="mt-2 text-[13.5px] font-medium">
          {i.ready > 0 ? `${t.wallet.rewardWaiting} · ${plural(t.wallet.rewardsReady, i.ready)}` : i.points !== null ? `${i.points} ${t.wallet.pointsUnit}` : ''}
        </p>
      )}
      {i.special && (
        <p className="mt-3 flex items-center gap-1.5 truncate rounded-full bg-white/15 px-3 py-1.5 text-[13px] font-medium">
          <LuSparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{fmt(t.wallet.specialShort, { title: i.special })}</span>
        </p>
      )}
    </a>
  );
}

/** A café the customer hasn't joined: name, area, its card rule and today's offer. */
function DirectoryRow({ c }: { c: DirectoryCafe }) {
  const { t } = usePage();
  return (
    <a href={`/c/${c.slug}`} className="card flex items-center gap-3.5 p-3.5 hover:border-beige-strong">
      <CafeMark name={c.name} logoUrl={c.logoUrl} colour={c.primaryColour} size={48} />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="truncate text-[16px] font-semibold">{c.name}</span>
          {c.isDemo && <span className="badge shrink-0 bg-sand text-ink">{t.cafes.demo}</span>}
        </span>
        {c.place && (
          <span className="flex items-center gap-1 text-[13px] text-muted-ink">
            <LuMapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{c.place}</span>
          </span>
        )}
        {c.rule && <span className="block truncate text-[13px] text-muted-ink">{fmt(t.wallet.cardRule, { n: c.rule.need, reward: c.rule.reward })}</span>}
        {c.special && (
          <span className="mt-1 inline-flex max-w-full items-center gap-1 rounded-full px-2.5 py-0.5 text-[12.5px] font-semibold" style={{ background: alpha(c.primaryColour, 0.12), color: mix(c.primaryColour, '#000000', 0.25) }}>
            <LuSparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{fmt(t.wallet.specialShort, { title: c.special })}</span>
          </span>
        )}
      </span>
      <LuChevronRight className="h-5 w-5 shrink-0 text-muted" aria-hidden="true" />
    </a>
  );
}

export function WalletListPage({ items, offers = [], more = [] }: { items: WalletListItem[]; offers?: PublicOffer[]; more?: DirectoryCafe[] }) {
  const { t, user, locale } = usePage();
  const first = (user?.name ?? '').split(' ')[0];
  return (
    <PlainCustomerLayout>
      {/* who you are */}
      {user && (
        <a href="/account" className="card flex items-center gap-3.5 p-4 hover:border-beige-strong">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-espresso font-display text-[19px] font-semibold text-cream">{first.slice(0, 1).toUpperCase() || '?'}</span>
          <span className="min-w-0 flex-1">
            <span className="block text-[19px] font-semibold leading-tight">{fmt(t.wallet.hello, { name: first })}</span>
            <span className="block truncate text-[13.5px] text-muted-ink">{user.email}</span>
          </span>
          <span className="btn btn-secondary btn-sm shrink-0">
            <LuUser className="h-4 w-4" aria-hidden="true" /> {t.wallet.profile}
          </span>
        </a>
      )}
      <div className="mt-4">
        <FlashMessage />
      </div>

      {items.length === 0 ? (
        <div className="card mt-2 px-6 py-12 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-sand">
            <LuQrCode className="h-6 w-6" aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-[18px] font-semibold">{t.wallet.empty}</h2>
          <p className="mx-auto mt-1.5 max-w-sm text-[14.5px] text-muted-ink">{t.wallet.emptyBody}</p>
          <div className="mx-auto mt-5 grid max-w-xs gap-2.5">
            <Island name="CafeScanner" props={{ labels: cafeScannerLabels(t) }} />
            <a href="/cafes" className="btn btn-secondary w-full">
              {t.wallet.findCafe}
            </a>
          </div>
        </div>
      ) : (
        <section className="mt-2">
          <h1 className="text-[22px] font-semibold">{t.wallet.yourCafes}</h1>
          <p className="text-[14px] text-muted-ink">{t.wallet.yourCafesBody}</p>
          <ul className="mt-4 space-y-3">
            {items.map((i) => (
              <li key={i.slug}>
                <CafePass i={i} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* cafés the customer hasn't joined yet */}
      {more.length > 0 && (
        <section className="mt-8">
          <h2 className="text-[20px] font-semibold">{t.wallet.moreCafes}</h2>
          <p className="text-[14px] text-muted-ink">{t.wallet.moreCafesBody}</p>
          <ul className="mt-4 space-y-2.5">
            {more.map((c) => (
              <li key={c.slug}>
                <DirectoryRow c={c} />
              </li>
            ))}
          </ul>
          <a href="/cafes" className="btn btn-secondary mt-3 w-full">
            <LuSearch className="h-4 w-4" aria-hidden="true" /> {t.wallet.seeAllCafes}
          </a>
        </section>
      )}

      {/* offers across Perkora cafés */}
      <section className="mt-8">
        <h2 className="text-[20px] font-semibold">{t.wallet.offersTitle}</h2>
        <p className="text-[14px] text-muted-ink">{t.wallet.offersBody}</p>
        {offers.length === 0 ? (
          <p className="card mt-4 p-5 text-[14.5px] text-muted-ink">{t.wallet.noOffers}</p>
        ) : (
          <ul className="mt-4 space-y-2.5">
            {offers.map((o) => (
              <li key={o.id}>
                <a href={o.member ? `/wallet/${o.cafe.slug}/offers` : `/c/${o.cafe.slug}`} className="card flex items-start gap-3.5 p-4 hover:border-beige-strong">
                  <CafeMark name={o.cafe.name} logoUrl={o.cafe.logoUrl} colour={o.cafe.primaryColour} size={44} />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="text-[13px] font-medium text-muted-ink">{o.cafe.name}</span>
                      {o.member && <span className="badge badge-sage">{t.wallet.yourCafe}</span>}
                    </span>
                    <span className="mt-0.5 block text-[16px] font-semibold leading-snug">{o.name}</span>
                    {o.description && <span className="mt-0.5 line-clamp-2 block text-[13.5px] text-muted-ink">{o.description}</span>}
                    <span className={`mt-1.5 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[12.5px] font-semibold ${o.running ? 'bg-success-tint text-success' : 'bg-sand text-ink'}`}>
                      {o.running ? t.wallet.offerNow : fmt(t.wallet.offerStarts, { date: dateNoYear(o.start, 'UTC', locale) })}
                      {o.end ? ` · ${fmt(t.wallet.offerUntil, { date: dateNoYear(o.end, 'UTC', locale) })}` : ''}
                    </span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Island name="InstallPrompt" props={{ title: t.wallet.installTitle, body: t.wallet.installBody, iosHint: t.wallet.installIos, install: t.wallet.install, close: t.common.close, bottom: 16 }} />
      {items.length > 0 && (
        <div className="card mt-8 p-5">
          <h2 className="text-[16px] font-semibold">{t.wallet.addAnotherTitle}</h2>
          <p className="mt-1 text-[14px] text-muted-ink">{t.wallet.addAnother}</p>
          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <Island name="CafeScanner" props={{ labels: cafeScannerLabels(t), variant: 'secondary' }} />
            <a href="/cafes" className="btn btn-secondary w-full">
              {t.wallet.findCafe}
            </a>
          </div>
        </div>
      )}
      <p className="mt-8 text-center text-[13px] text-muted-ink">
        <a className="link" href="/privacy">
          {t.nav.privacy}
        </a>
        <span className="mx-2">·</span>
        <a className="link" href="/terms">
          {t.nav.terms}
        </a>
      </p>
    </PlainCustomerLayout>
  );
}

export interface CardExtras {
  today: string;
  special: Special | null;
  upcoming: OfferView[];
  menu: { preview: MenuSection[]; total: number; currency: string };
  info: { name: string; address: string; phone: string | null; website: string | null };
}

/** Address, phone and Instagram, with one-tap buttons. */
function FindUs({ info, colour }: { info: CardExtras['info']; colour: string }) {
  const { t } = usePage();
  const ig = info.website?.startsWith('https://instagram.com/') ? info.website.slice('https://instagram.com/'.length) : null;
  if (!info.address && !info.phone && !ig) return null;
  const maps = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([info.name, info.address].filter(Boolean).join(', '))}`;
  return (
    <section className="card mt-5 p-5">
      <h2 className="text-[15px] font-semibold">{t.wallet.findUs}</h2>
      {info.address && (
        <p className="mt-1.5 flex items-start gap-2 text-[14.5px] text-muted-ink">
          <LuMapPin className="mt-[3px] h-4 w-4 shrink-0" style={{ color: colour }} aria-hidden="true" /> {info.address}
        </p>
      )}
      <div className="mt-3.5 flex flex-wrap gap-2">
        {info.address && (
          <a href={maps} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm">
            <LuNavigation className="h-4 w-4" aria-hidden="true" /> {t.wallet.directions}
          </a>
        )}
        {info.phone && (
          <a href={`tel:${info.phone.replace(/[^+0-9]/g, '')}`} className="btn btn-secondary btn-sm">
            <LuPhone className="h-4 w-4" aria-hidden="true" /> {t.wallet.call}
          </a>
        )}
        {ig && (
          <a href={info.website!} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm">
            <LuInstagram className="h-4 w-4" aria-hidden="true" /> {`@${ig}`}
          </a>
        )}
      </div>
    </section>
  );
}

export function WalletCardPage({ cafe, view, offers, welcome, referralsOn, referralPitch, tz, more }: { cafe: WalletCafe; view: MemberView; offers: OfferView[]; welcome?: boolean; referralsOn: boolean; referralPitch?: string | null; tz: string; more?: CardExtras }) {
  const { t, user } = usePage();
  const ready = view.vouchers.filter((v) => v.status === 'available');
  const stampColour = cafe.secondaryColour;
  return (
    <WalletLayout cafe={cafe} tab="card" referralsOn={referralsOn}>
      <Island name="WalletLive" props={{ url: `/api/wallet/${cafe.slug}/state`, hash: view.stateHash, message: t.wallet.updated }} />
      {welcome && (
        <Alert tone="success" title={fmt(t.cafe.welcomeTitle, { cafe: cafe.name })} className="mb-4">
          {t.cafe.welcomeBody}
        </Alert>
      )}
      <FlashMessage />
      <p className="mb-3 text-[15px] text-muted-ink">{fmt(t.wallet.hello, { name: (user?.name ?? view.customer.name).split(' ')[0] })}</p>

      {view.programmes.length === 0 && (
        <a href={`/wallet/${cafe.slug}/code`} className="btn btn-primary btn-lg w-full">
          <LuQrCode className="h-5 w-5" aria-hidden="true" /> {t.wallet.showAtCounter}
        </a>
      )}
      <div className="space-y-4">
        {view.programmes.map((p, i) => {
          const pass = i === 0 ? { primary: cafe.primaryColour, secondary: cafe.secondaryColour } : undefined;
          const footer =
            i === 0 ? (
              <PassButton href={`/wallet/${cafe.slug}/code`} colours={pass!}>
                <LuQrCode className="h-5 w-5" aria-hidden="true" /> {t.wallet.showAtCounter}
              </PassButton>
            ) : undefined;
          return p.type === 'stamps' ? (
            <StampCardPanel key={p.id} p={p} color={stampColour} icon={cafe.stampIcon} pass={pass} footer={footer} />
          ) : (
            <PointsPanel key={p.id} p={p} pass={pass} footer={footer} />
          );
        })}
      </div>
      <p className="mt-2 text-center text-[12.5px] text-muted-ink tnum">
        {t.wallet.memberCode} {formatMemberCode(view.membership.memberCode)}
      </p>

      {more?.special && <SpecialCard special={more.special} today={more.today} primary={cafe.primaryColour} className="mt-5" />}

      {ready.length > 0 && (
        <section className="mt-5">
          <h2 className="mb-2.5 text-[15px] font-semibold">
            {t.wallet.rewardReady} <span className="badge badge-accent ml-1 tnum">{ready.length}</span>
          </h2>
          <div className="space-y-2.5">
            {ready.map((v) => (
              <VoucherCard key={v.id} v={v} tz={tz} compact />
            ))}
          </div>
        </section>
      )}

      <div className="mt-5 space-y-4">
        {view.challenges.map((c) => (
          <ChallengeCard key={c.id} c={c} tz={tz} />
        ))}
      </div>

      {(offers.length > 0 || (more?.upcoming.length ?? 0) > 0) && (
        <section className="mt-6">
          <div className="mb-2.5 flex items-baseline justify-between">
            <h2 className="text-[15px] font-semibold">{t.wallet.tabs.offers}</h2>
            {offers.length + (more?.upcoming.length ?? 0) > 3 && (
              <a href={`/wallet/${cafe.slug}/offers`} className="text-[13.5px] link">
                {t.wallet.seeAll}
              </a>
            )}
          </div>
          <div className="space-y-2.5">
            {offers.slice(0, 2).map((o) => (
              <OfferCard key={o.id} o={o} tz={tz} />
            ))}
            {(more?.upcoming ?? []).slice(0, Math.max(1, 3 - Math.min(2, offers.length))).map((o) => (
              <OfferCard key={o.id} o={o} tz={tz} upcoming />
            ))}
          </div>
        </section>
      )}

      {more && more.menu.total > 0 && (
        <section className="card mt-5 p-5">
          <div className="mb-1 flex items-baseline justify-between gap-3">
            <h2 className="flex items-center gap-2 text-[15px] font-semibold">
              <LuUtensils className="h-4 w-4" style={{ color: cafe.primaryColour }} aria-hidden="true" /> {t.wallet.fromMenu}
            </h2>
            <a href={`/wallet/${cafe.slug}/menu`} className="text-[13.5px] link">
              {t.wallet.seeMenu}
            </a>
          </div>
          <MenuList sections={more.menu.preview} currency={more.menu.currency} accent={cafe.primaryColour} />
          {more.menu.total > 4 && (
            <a href={`/wallet/${cafe.slug}/menu`} className="btn btn-secondary btn-sm mt-3 w-full">
              {t.wallet.seeMenu} · {more.menu.total}
            </a>
          )}
        </section>
      )}

      {more && <FindUs info={more.info} colour={cafe.primaryColour} />}

      {referralsOn && referralPitch && (
        <a href={`/wallet/${cafe.slug}/refer`} className="card mt-5 flex items-center gap-4 p-4 hover:border-beige-strong">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sand text-espresso">
            <LuUserPlus className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15.5px] font-semibold">{t.wallet.inviteCardTitle}</span>
            <span className="block text-[13.5px] text-muted-ink">{fmt(t.wallet.inviteCardBody, { reward: referralPitch })}</span>
          </span>
          <LuChevronRight className="h-5 w-5 text-muted" aria-hidden="true" />
        </a>
      )}


      <section className="mt-6">
        <div className="mb-1 flex items-baseline justify-between">
          <h2 className="text-[15px] font-semibold">{t.wallet.recentActivity}</h2>
          <a href={`/wallet/${cafe.slug}/activity`} className="text-[13.5px] link">
            {t.wallet.seeAll}
          </a>
        </div>
        <div className="card px-4">
          <ActivityList items={view.activity.slice(0, 5)} tz={tz} />
        </div>
      </section>
      <Island name="InstallPrompt" props={{ title: t.wallet.installTitle, body: t.wallet.installBody, iosHint: t.wallet.installIos, install: t.wallet.install, close: t.common.close }} />
    </WalletLayout>
  );
}

export function WalletMenuPage({ cafe, menu, currency, referralsOn }: { cafe: WalletCafe; menu: MenuSection[]; currency: string; referralsOn: boolean }) {
  const { t } = usePage();
  return (
    <WalletLayout cafe={cafe} tab="menu" referralsOn={referralsOn}>
      <h1 className="mb-3 text-[22px] font-semibold">{t.wallet.menuTitle}</h1>
      <div className="card p-5">
        {menu.length ? <MenuList sections={menu} currency={currency} accent={cafe.primaryColour} /> : <p className="py-6 text-center text-muted-ink">{t.wallet.menuBody}</p>}
      </div>
    </WalletLayout>
  );
}

export function WalletCodePage({ cafe, view, referralsOn }: { cafe: WalletCafe; view: MemberView; referralsOn: boolean }) {
  const { t } = usePage();
  return (
    <WalletLayout cafe={cafe} tab="card" referralsOn={referralsOn}>
      <div className="card px-5 py-7 text-center">
        <h1 className="text-[20px] font-semibold">{t.wallet.showAtCounter}</h1>
        <p className="mx-auto mt-1 max-w-xs text-[14px] text-muted-ink">{view.customer.name}</p>
        <Island
          name="MemberQr"
          props={{
            url: `/api/wallet/${cafe.slug}/qr`,
            refreshing: t.wallet.qrRefreshing,
            error: t.wallet.qrError,
          }}
        />
        <p className="mt-5 text-[13px] text-muted-ink">{t.wallet.memberCode}</p>
        <p className="font-display text-[30px] font-semibold tracking-[0.12em] tnum">{formatMemberCode(view.membership.memberCode)}</p>
        <p className="mx-auto mt-4 max-w-xs text-[13px] text-muted-ink">{t.wallet.qrHelp}</p>
      </div>
      <a href={`/wallet/${cafe.slug}`} className="btn btn-secondary mt-4 w-full">
        {t.common.back}
      </a>
    </WalletLayout>
  );
}

export function WalletRewardsPage({ cafe, view, referralsOn, tz }: { cafe: WalletCafe; view: MemberView; referralsOn: boolean; tz: string }) {
  const { t, locale } = usePage();
  const groups = [
    { key: 'available', title: t.wallet.available, items: view.vouchers.filter((v) => v.status === 'available') },
    { key: 'redeemed', title: t.wallet.redeemed, items: view.vouchers.filter((v) => v.status === 'redeemed') },
    { key: 'expired', title: t.wallet.expired, items: view.vouchers.filter((v) => v.status === 'expired') },
  ];
  const points = view.programmes.filter((p) => p.type === 'points');
  return (
    <WalletLayout cafe={cafe} tab="rewards" referralsOn={referralsOn}>
      <h1 className="text-[24px] font-semibold">{t.wallet.tabs.rewards}</h1>
      {view.vouchers.length === 0 && points.every((p) => p.catalogue.length === 0) && <p className="card mt-4 p-6 text-center text-[14.5px] text-muted-ink">{t.wallet.noRewards}</p>}
      {groups[0].items.length > 0 && <RewardGroup title={groups[0].title} items={groups[0].items} tz={tz} />}
      {points.map((p) =>
        p.catalogue.length ? (
          <section key={p.id} className="mt-6">
            <h2 className="mb-2.5 text-[15px] font-semibold">
              {p.name} · {fmt(t.common.pointOne.split('|')[1], { n: num(p.balance, locale) })}
            </h2>
            <ul className="space-y-2.5">
              {p.catalogue.map((r) => {
                const ok = p.balance >= r.cost;
                return (
                  <li key={r.id} className="card flex items-start gap-3.5 p-4">
                    <RewardBadgeIcon icon={r.icon} tone={ok ? 'accent' : 'muted'} />
                    <div className="min-w-0 flex-1">
                      <p className="text-[15.5px] font-semibold">{r.name}</p>
                      {r.description && <p className="text-[14px] text-muted-ink">{r.description}</p>}
                      <p className={ok ? 'mt-1 text-[13px] text-sage-ink font-medium' : 'mt-1 text-[13px] text-muted-ink'}>
                        {fmt(t.wallet.costPoints, { n: num(r.cost, locale) })} · {ok ? t.wallet.affordable : fmt(t.terminal.cannotAfford, { n: num(r.cost - p.balance, locale) })}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null,
      )}
      {groups.slice(1).map((g) => (g.items.length ? <RewardGroup key={g.key} title={g.title} items={g.items} tz={tz} /> : null))}
    </WalletLayout>
  );
}

function RewardGroup({ title, items, tz }: { title: string; items: MemberView['vouchers']; tz: string }) {
  return (
    <section className="mt-6">
      <h2 className="mb-2.5 text-[15px] font-semibold">{title}</h2>
      <div className="space-y-2.5">
        {items.map((v) => (
          <VoucherCard key={v.id} v={v} tz={tz} />
        ))}
      </div>
    </section>
  );
}

export function WalletOffersPage({ cafe, offers, upcoming = [], special, today, referralsOn, tz, segmentLabels }: {
  cafe: WalletCafe;
  offers: OfferView[];
  upcoming?: OfferView[];
  special?: Special | null;
  today?: string;
  referralsOn: boolean;
  tz: string;
  segmentLabels: Record<string, string>;
}) {
  const { t } = usePage();
  return (
    <WalletLayout cafe={cafe} tab="offers" referralsOn={referralsOn}>
      <h1 className="text-[24px] font-semibold">{t.wallet.tabs.offers}</h1>
      {special && today && <SpecialCard special={special} today={today} primary={cafe.primaryColour} className="mt-4" />}
      <div className="mt-4 space-y-3">
        {offers.length === 0 && !special && upcoming.length === 0 ? (
          <p className="card p-6 text-center text-[14.5px] text-muted-ink">{t.wallet.offersEmpty}</p>
        ) : (
          offers.map((o) => <OfferCard key={o.id} o={o} tz={tz} segmentLabel={o.segment !== 'all' ? segmentLabels[o.segment] : undefined} />)
        )}
      </div>
      {upcoming.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-2.5 text-[15px] font-semibold">{t.wallet.comingSoon}</h2>
          <div className="space-y-3">
            {upcoming.map((o) => (
              <OfferCard key={o.id} o={o} tz={tz} upcoming />
            ))}
          </div>
        </section>
      )}
    </WalletLayout>
  );
}

export function WalletActivityPage({ cafe, view, referralsOn, tz }: { cafe: WalletCafe; view: MemberView; referralsOn: boolean; tz: string }) {
  const { t } = usePage();
  return (
    <WalletLayout cafe={cafe} tab="activity" referralsOn={referralsOn}>
      <h1 className="text-[24px] font-semibold">{t.wallet.tabs.activity}</h1>
      <div className="card mt-4 px-4">
        <ActivityList items={view.activity} tz={tz} />
      </div>
    </WalletLayout>
  );
}

export function WalletReferPage({ cafe, view, link, rewards, joined, rewarded }: {
  cafe: WalletCafe;
  view: MemberView;
  link: string | null;
  rewards: { mine: string; friend: string; on: 'join' | 'first_visit'; name: string } | null;
  joined: number;
  rewarded: number;
}) {
  const { t } = usePage();
  const shareText = link ? fmt(t.wallet.referShareText, { cafe: cafe.name, link }) : '';
  return (
    <WalletLayout cafe={cafe} tab="refer" referralsOn>
      <h1 className="text-[24px] font-semibold">{rewards?.name || t.wallet.referTitle}</h1>
      {!link || !rewards ? (
        <p className="card mt-4 p-6 text-[14.5px] text-muted-ink">{fmt(t.wallet.referUnavailable, { cafe: cafe.name })}</p>
      ) : (
        <>
          <div className="card mt-4 p-5">
            <p className="text-[16px] font-medium">{fmt(rewards.on === 'join' ? t.wallet.referYouGetJoin : t.wallet.referYouGetVisit, { reward: rewards.mine, cafe: cafe.name })}</p>
            {rewards.friend && <p className="mt-1.5 text-[14.5px] text-muted-ink">{fmt(t.wallet.referFriendGets, { reward: rewards.friend })}</p>}
            <a className="btn btn-primary mt-5 w-full" href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noopener noreferrer">
              <LuMessageCircle className="h-5 w-5" aria-hidden="true" /> {t.wallet.shareWhatsApp}
            </a>
            <p className="mt-5 text-[13px] font-medium text-muted-ink">{t.wallet.referLink}</p>
            <Island name="CopyField" props={{ value: link, copyLabel: t.common.copy, copiedLabel: t.common.copied, shareLabel: t.wallet.share, shareTitle: cafe.name }} />
            <p className="mt-1 text-[12.5px] text-muted-ink">
              {t.wallet.referYourCode}: <span className="font-medium tracking-[0.06em]">{view.membership.referralCode}</span>
            </p>
          </div>
          <div className="card mt-4 grid grid-cols-2 divide-x divide-beige">
            <div className="p-4 text-center">
              <p className="font-display text-[26px] font-semibold tnum">{joined}</p>
              <p className="text-[13px] text-muted-ink">{t.wallet.referJoined}</p>
            </div>
            <div className="p-4 text-center">
              <p className="font-display text-[26px] font-semibold tnum">{rewarded}</p>
              <p className="text-[13px] text-muted-ink">{t.wallet.referRewarded}</p>
            </div>
          </div>
          <p className="mt-4 text-[13px] text-muted-ink">{t.wallet.referRules}</p>
        </>
      )}
    </WalletLayout>
  );
}

/* ---------------------------------------------------------------- account */

export interface AccountMembership {
  id: string;
  cafeName: string;
  slug: string;
  marketingConsent: boolean;
}

export function AccountPage({ profile, memberships, errors = {} }: {
  profile: { name: string; email: string; phone: string | null; birthdayMonth: number | null; birthdayDay: number | null };
  memberships: AccountMembership[];
  errors?: Record<string, string>;
}) {
  const { t } = usePage();
  return (
    <PlainCustomerLayout title={t.account.title} back="/wallet">
      <FlashMessage />
      <section className="card p-5 sm:p-6">
        <h2 className="text-[17px] font-semibold">{t.account.profile}</h2>
        <Form action="/account/profile" className="mt-4 grid gap-4" noValidate>
          <Field label={t.common.name} name="name" error={errors.name}>
            <Input name="name" defaultValue={profile.name} required maxLength={120} autoComplete="name" error={errors.name} />
          </Field>
          <Field label={t.common.email} name="email_display">
            <Input name="email_display" defaultValue={profile.email} disabled />
          </Field>
          <Field label={t.common.phone} name="phone" optional error={errors.phone}>
            <Input name="phone" type="tel" defaultValue={profile.phone ?? ''} maxLength={40} autoComplete="tel" error={errors.phone} />
          </Field>
          <fieldset>
            <legend className="label">
              {t.account.birthday} <span className="font-normal text-muted">({t.common.optional})</span>
            </legend>
            <div className="grid grid-cols-[1.4fr_1fr] gap-3">
              <Select name="birthday_month" aria-label={t.account.month} defaultValue={profile.birthdayMonth ? String(profile.birthdayMonth) : ''}>
                <option value="">{t.account.month}</option>
                {t.months.map((m, i) => (
                  <option key={m} value={String(i + 1)}>
                    {m}
                  </option>
                ))}
              </Select>
              <Select name="birthday_day" aria-label={t.account.day} defaultValue={profile.birthdayDay ? String(profile.birthdayDay) : ''}>
                <option value="">{t.account.day}</option>
                {Array.from({ length: 31 }, (_, i) => (
                  <option key={i} value={String(i + 1)}>
                    {i + 1}
                  </option>
                ))}
              </Select>
            </div>
            <p className="hint">{errors.birthday ?? t.account.birthdayHelp}</p>
          </fieldset>
          <div>
            <Button>{t.common.save}</Button>
          </div>
        </Form>
      </section>

      <section className="card mt-4 p-5 sm:p-6">
        <h2 className="text-[17px] font-semibold">{t.account.preferences}</h2>
        <p className="mt-1 text-[14px] text-muted-ink">{t.account.preferencesHelp}</p>
        {memberships.length === 0 ? (
          <p className="mt-4 text-[14.5px] text-muted-ink">{t.account.noMemberships}</p>
        ) : (
          <Form action="/account/preferences" className="mt-4 space-y-3">
            {memberships.map((m) => (
              <Checkbox key={m.id} name="consent" value={m.id} defaultChecked={m.marketingConsent} label={fmt(t.cafe.marketing, { cafe: m.cafeName }).replace(/ \(.*\)$/, '')} />
            ))}
            <div className="pt-1">
              <Button variant="secondary">{t.common.save}</Button>
            </div>
          </Form>
        )}
      </section>

      <section className="card mt-4 p-5 sm:p-6">
        <h2 className="text-[17px] font-semibold">{t.account.passwordTitle}</h2>
        <Form action="/account/password" className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label={t.account.currentPassword} name="current" error={errors.current}>
            <Input name="current" type="password" autoComplete="current-password" required error={errors.current} />
          </Field>
          <Field label={t.account.newPassword} name="next" hint={t.auth.passwordHint} error={errors.next}>
            <Input name="next" type="password" autoComplete="new-password" required minLength={8} error={errors.next} />
          </Field>
          <div>
            <Button variant="secondary">{t.account.passwordTitle}</Button>
          </div>
        </Form>
      </section>

      <section className="card mt-4 p-5 sm:p-6">
        <h2 className="text-[17px] font-semibold">{t.account.privacy}</h2>
        <p className="mt-1 text-[14px] text-muted-ink">
          {t.account.privacyBody}{' '}
          <a className="link" href="/privacy">
            {t.nav.privacy}
          </a>
        </p>
        <a href="/account/export.json" className="btn btn-secondary mt-4">
          {t.account.exportData}
        </a>
      </section>

      <section className="card mt-4 border-error/30 p-5 sm:p-6">
        <h2 className="text-[17px] font-semibold text-error">{t.account.deleteTitle}</h2>
        <p className="mt-1 text-[14px] text-muted-ink">{t.account.deleteBody}</p>
        <Form action="/account/delete" className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
          <Field label={t.account.deleteConfirm} name="confirm" error={errors.confirm} className="sm:w-56">
            <Input name="confirm" autoComplete="off" error={errors.confirm} />
          </Field>
          <Button variant="danger">{t.account.deleteButton}</Button>
        </Form>
      </section>

      <Form action="/sign-out" className="mt-6">
        <Button variant="ghost">{t.common.signOut}</Button>
      </Form>
    </PlainCustomerLayout>
  );
}
