import { LuLayoutDashboard, LuLogOut } from 'react-icons/lu';
import { usePage } from '../page-context';
import { Island } from '../islands/Island';
import { CafeMark, LogoMark } from '../components/brand';
import { DemoBanner, FlashMessage, Form, LanguageSwitcher } from '../components/ui';
import { contrastText, mix } from '../cn';
import type { BusinessContext } from '../../server/auth/guards';
import { can } from '../../server/auth/guards';
import { specialFor } from '../../shared/schemas';
import { localDate } from '../../shared/time';
import { fmt } from '../../shared/i18n';

/**
 * The counter. The top is in the café's colours (staff and customers both see this screen):
 * who is on the counter, today's numbers and the offer of the day, then a big scan button.
 */
export function TerminalPage({ biz, initialMemberId, stats }: { biz: BusinessContext; initialMemberId: string | null; stats: { stamps: number; rewards: number; customers: number } }) {
  const { t, csrf, user } = usePage();
  const s = {
    ...t.terminal,
    points: t.common.points,
    stampOne: t.common.stampOne,
    optional: t.common.optional,
    cancel: t.common.cancel,
  };
  const showDashboard = biz.role === 'owner' || can(biz, 'view_customers') || can(biz, 'view_reports') || can(biz, 'manage_rewards');
  const symbol = biz.currency === 'EUR' ? '€' : '₺';
  const fg = contrastText(biz.primaryColour);
  const onDark = fg !== '#292421';
  const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: biz.timezone }).format(new Date()));
  const first = (user?.name ?? '').trim().split(/\s+/)[0] ?? '';
  const key = hour < 12 ? 'greetMorning' : hour < 18 ? 'greetAfternoon' : 'greetEvening';
  const greeting = first ? fmt(t.wallet[key], { name: first }) : t.wallet[key].replace(/,?\s*\{name\}/, '');
  const special = specialFor(biz.settings.special, localDate(new Date(), biz.timezone));
  return (
    <div className="min-h-screen bg-sand">
      {biz.isDemo && <DemoBanner />}
      <header style={{ background: biz.primaryColour, color: fg }}>
        <div className="mx-auto flex h-16 max-w-[1100px] items-center gap-3 px-4">
          <CafeMark name={biz.name} colour={mix(biz.primaryColour, '#ffffff', 0.14)} logoUrl={biz.logoUploadId ? `/media/${biz.logoUploadId}` : null} size={38} className={onDark ? 'ring-1 ring-white/25' : 'ring-1 ring-black/10'} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[16px] font-semibold leading-tight">{biz.name}</p>
            <p className="flex items-center gap-1.5 text-[12.5px] opacity-75">
              <LogoMark className="h-3.5 w-3.5" tone={onDark ? 'light' : 'dark'} /> {t.terminal.title}
            </p>
          </div>
          <LanguageSwitcher className="hidden sm:inline-flex" tone={onDark ? 'dark' : 'light'} />
          {showDashboard && (
            <a href="/dashboard" className={`btn btn-sm ${onDark ? 'bg-white/12 text-current hover:bg-white/20' : 'btn-ghost'}`}>
              <LuLayoutDashboard className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">{t.terminal.dashboard}</span>
            </a>
          )}
          <Form action="/sign-out">
            <button className={`btn btn-sm ${onDark ? 'bg-white/12 text-current hover:bg-white/20' : 'btn-ghost'}`} type="submit" aria-label={t.common.signOut}>
              <LuLogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          </Form>
        </div>
      </header>
      <div className="mx-auto max-w-[1100px] px-4 empty:hidden">
        <FlashMessage />
      </div>
      <Island
        name="StaffTerminal"
        props={{
          s,
          csrf,
          currency: biz.currency,
          currencySymbol: symbol,
          initialMemberId,
          instructions: biz.settings.staffInstructions || '',
          look: { primary: biz.primaryColour, secondary: biz.secondaryColour },
          greeting,
          special: special?.title ?? null,
          stats,
        }}
      />
    </div>
  );
}
