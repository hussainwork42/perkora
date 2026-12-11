import type { ReactNode } from 'react';
import { LuActivity, LuGift, LuIdCard, LuTicket, LuUserPlus, LuUser } from 'react-icons/lu';
import { usePage } from '../page-context';
import { CafeMark, Logo } from '../components/brand';
import { CafeBar, lightHeader, type CafeLook } from '../components/cafe-look';
import { DemoBanner, LanguageSwitcher, WorkBar } from '../components/ui';
import { Island } from '../islands/Island';
import { cn, contrastText, mix } from '../cn';

export interface WalletCafe extends CafeLook {
  slug: string;
  isDemo: boolean;
  stampIcon: string;
}

/**
 * The band under the café's header that holds the customer's card. It continues the header
 * (the café's colour, a darkened tone under a photo header, or paper for the minimal style),
 * and stops part-way down the card so the card sits half on the band, like the home page.
 */
function stageColour(cafe: WalletCafe) {
  if (cafe.layout === 'banner') return mix(cafe.primaryColour, '#1c1412', 0.55);
  if (cafe.layout === 'minimal') return '#FFFDF9';
  return cafe.primaryColour;
}

export function WalletLayout({ cafe, tab, children, showTabs = true, referralsOn = true, stage }: { cafe: WalletCafe; tab: string; children: ReactNode; showTabs?: boolean; referralsOn?: boolean; stage?: ReactNode }) {
  const { t } = usePage();
  const base = `/wallet/${cafe.slug}`;
  const tabs = [
    { key: 'card', href: base, label: t.wallet.tabs.card, Icon: LuIdCard },
    { key: 'rewards', href: `${base}/rewards`, label: t.wallet.tabs.rewards, Icon: LuGift },
    { key: 'offers', href: `${base}/offers`, label: t.wallet.tabs.offers, Icon: LuTicket },
    { key: 'activity', href: `${base}/activity`, label: t.wallet.tabs.activity, Icon: LuActivity },
    ...(referralsOn ? [{ key: 'refer', href: `${base}/refer`, label: t.wallet.tabs.refer, Icon: LuUserPlus }] : []),
  ];
  return (
    <div className="min-h-screen bg-sand pb-24">
      {cafe.isDemo && <DemoBanner />}
      <WorkBar />
      <CafeBar
        look={cafe}
        href="/wallet"
        subtitle={t.common.poweredBy}
        left={(light) => <Island name="BackButton" props={{ fallback: tab === 'card' ? '/wallet' : base, label: tab === 'card' ? t.wallet.yourCafes : t.common.back, tone: light ? 'plain' : 'onColour', direct: true }} />}
        right={
          <a href="/account" className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-full', lightHeader(cafe) ? 'bg-sand hover:bg-beige' : 'bg-white/15 hover:bg-white/25')} aria-label={t.account.title}>
            <LuUser className="h-5 w-5" aria-hidden="true" />
          </a>
        }
      />
      {stage && (
        <div
          className="relative"
          style={{
            color: contrastText(stageColour(cafe)),
            background: `linear-gradient(180deg, ${stageColour(cafe)} 0px, ${mix(stageColour(cafe), '#000000', cafe.layout === 'minimal' ? 0 : 0.12)} calc(100% - 104px), transparent calc(100% - 104px))`,
          }}
        >
          <div className="mx-auto max-w-[520px] px-4 pt-3">{stage}</div>
        </div>
      )}
      <main className={cn('mx-auto max-w-[520px] px-4', stage ? 'pt-3' : 'pt-5')}>{children}</main>
      {showTabs && (
        <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-beige/70 bg-paper/85 backdrop-blur-xl backdrop-saturate-150" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }} aria-label="Card sections">
          <div className="mx-auto flex max-w-[520px] px-1">
            {tabs.map(({ key, href, label, Icon }) => (
              <a
                key={key}
                href={href}
                aria-current={tab === key ? 'page' : undefined}
                className={cn('flex flex-1 flex-col items-center gap-1 pb-2 pt-2 text-[11.5px] font-medium transition-colors', tab === key ? 'text-ink' : 'text-muted hover:text-ink')}
              >
                <span className={cn('flex h-8 w-14 items-center justify-center rounded-full transition-colors', tab === key && 'bg-sand')}>
                  <Icon className={cn('h-[21px] w-[21px]', tab === key && 'text-espresso')} aria-hidden="true" />
                </span>
                {label}
              </a>
            ))}
          </div>
        </nav>
      )}
    </div>
  );
}

export function PlainCustomerLayout({ children, title, back }: { children: ReactNode; title?: string; back?: string }) {
  const { t } = usePage();
  return (
    <div className="min-h-screen bg-cream pb-16">
      <WorkBar />
      <header className="border-b border-beige bg-paper">
        <div className="mx-auto flex max-w-[640px] items-center justify-between px-4 py-3.5">
          <div className="flex items-center gap-1">
            {back && <Island name="BackButton" props={{ fallback: back, label: t.common.back }} />}
            <Logo />
          </div>
          <div className="flex items-center gap-2">
            <a href="/wallet" className="btn btn-ghost btn-sm">
              {t.nav.wallet}
            </a>
            <LanguageSwitcher />
            <a href="/account" className="btn btn-ghost btn-sm" aria-label={t.account.title}>
              <LuUser className="h-5 w-5" aria-hidden="true" />
            </a>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[640px] px-4 pt-7">
        {title && <h1 className="mb-6 text-[28px] font-semibold">{title}</h1>}
        {children}
      </main>
    </div>
  );
}
