import { LuCheck, LuDownload, LuQrCode, LuScanLine, LuUserPlus, LuInfo } from 'react-icons/lu';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { Card, CardHeader, EmptyState, PageHeader, Stat } from '../../components/ui';
import { BarChart, AreaChart, type Point } from '../../charts/charts';
import type { BusinessContext } from '../../../server/auth/guards';
import type { ActivityEvent, DayPoint, DetailMetrics, Insight, OverviewMetrics, Range } from '../../../server/domain/analytics';
import { METRIC_DEFINITIONS } from '../../../server/domain/analytics';
import { dateNoYear, num, pct, relative, shortName } from '../../../shared/format';
import { cn } from '../../cn';
import { L } from '../../L';

export function RangeFilter({ range, base }: { range: Range; base: string }) {
  const opts: [Range['key'], string][] = [
    ['7', L('Last 7 days')],
    ['30', L('Last 30 days')],
    ['90', L('Last 90 days')],
  ];
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="inline-flex rounded-[10px] border border-beige-strong bg-paper p-0.5" role="group" aria-label={L('Date range')}>
        {opts.map(([k, label]) => (
          <a key={k} href={`${base}?range=${k}`} aria-current={range.key === k ? 'true' : undefined} className={cn('rounded-[8px] px-3 py-1.5 text-[13.5px] font-medium', range.key === k ? 'bg-espresso text-cream' : 'text-muted-ink hover:text-ink')}>
            {label}
          </a>
        ))}
      </div>
      <details className="relative" open={range.key === 'custom' ? true : undefined}>
        <summary className={cn('btn btn-sm list-none', range.key === 'custom' ? 'btn-primary' : 'btn-secondary')}>{L('Custom range')}</summary>
        <form method="get" action={base} className="absolute right-0 z-20 mt-2 flex w-[290px] flex-col gap-3 rounded-[14px] border border-beige bg-paper p-4 shadow-xl sm:left-0 sm:right-auto">
          <input type="hidden" name="range" value="custom" />
          <label className="text-[13px] font-medium">
            {L('From')}<input type="date" name="from" defaultValue={range.from} className="input mt-1" required />
          </label>
          <label className="text-[13px] font-medium">
            {L('To')}<input type="date" name="to" defaultValue={range.to} className="input mt-1" required />
          </label>
          <button className="btn btn-primary btn-sm" type="submit">
            {L('Apply')}
          </button>
        </form>
      </details>
    </div>
  );
}

export function seriesPoints(series: DayPoint[], key: keyof Omit<DayPoint, 'date'>, tz: string): Point[] {
  // aggregate into weeks when the range is long, so bars stay readable
  if (series.length > 45) {
    const out: Point[] = [];
    for (let i = 0; i < series.length; i += 7) {
      const chunk = series.slice(i, i + 7);
      const v = chunk.reduce((s, d) => s + (d[key] as number), 0);
      out.push({ label: dateNoYear(chunk[0].date, tz), value: v, title: `Week of ${dateNoYear(chunk[0].date, tz)}` });
    }
    return out;
  }
  return series.map((d) => ({ label: dateNoYear(d.date, tz), value: d[key] as number, title: dateNoYear(d.date, tz) }));
}

function MetricHelp({ k }: { k: string }) {
  const def = METRIC_DEFINITIONS[k] ? L(METRIC_DEFINITIONS[k]) : undefined;
  if (!def) return null;
  return (
    <span className="group relative ml-1 inline-flex align-middle">
      <button type="button" className="text-muted hover:text-ink" aria-label={L('How this is calculated: {0}', { 0: def })}>
        <LuInfo className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      <span role="tooltip" className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 hidden w-64 -translate-x-1/2 rounded-[10px] bg-coffee px-3 py-2 text-[12.5px] leading-snug text-cream shadow-lg group-hover:block group-focus-within:block">
        {def}
      </span>
    </span>
  );
}

export function MetricTile({ label, k, value, hint }: { label: string; k: string; value: string; hint?: string }) {
  return (
    <div className="card px-5 py-4">
      <p className="text-[13px] text-muted-ink">
        {label}
        <MetricHelp k={k} />
      </p>
      <p className="mt-1 font-display text-[28px] font-semibold leading-tight tnum">{value}</p>
      {hint && <p className="mt-0.5 text-[12.5px] text-muted-ink">{hint}</p>}
    </div>
  );
}

export interface Step {
  key: string;
  done: boolean;
  title: string;
  body: string;
  href: string;
  cta: string;
}

/** What to do next, for a café that has just started. Disappears once everything is done. */
function NextSteps({ steps }: { steps: Step[] }) {
  const done = steps.filter((x) => x.done).length;
  if (!steps.length || done === steps.length) return null;
  const next = steps.find((x) => !x.done);
  return (
    <section className="card mb-6 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-5">
        <div>
          <h2 className="text-[18px] font-semibold">{L('Get started')}</h2>
          <p className="text-[13.5px] text-muted-ink">
            {L('{0} of {1} done', { 0: done, 1: steps.length })}
          </p>
        </div>
        <div className="h-2 w-40 overflow-hidden rounded-full bg-sand" role="progressbar" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={done} aria-label={L('Getting started')}>
          <div className="h-full rounded-full bg-espresso" style={{ width: `${(done / steps.length) * 100}%` }} />
        </div>
      </div>
      <ol className="mt-4 divide-y divide-beige border-t border-beige">
        {steps.map((x, i) => (
          <li key={x.key} className={cn('flex items-center gap-3.5 px-5 py-3.5', x === next && 'bg-sand/60')}>
            <span
              className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold', x.done ? 'bg-success text-white' : x === next ? 'bg-espresso text-cream' : 'bg-sand text-muted-ink')}
              aria-hidden="true"
            >
              {x.done ? <LuCheck className="h-4 w-4" /> : i + 1}
            </span>
            <span className="min-w-0 flex-1">
              <span className={cn('block text-[15px] font-semibold', x.done && 'text-muted-ink line-through decoration-1')}>{L(x.title)}</span>
              {!x.done && <span className="block text-[13.5px] text-muted-ink">{L(x.body)}</span>}
              <span className="sr-only">{x.done ? L('Done') : L('Not done yet')}</span>
            </span>
            {!x.done && (
              <a href={x.href} className={cn('btn btn-sm shrink-0', x === next ? 'btn-primary' : 'btn-secondary')}>
                {L(x.cta)}
              </a>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

export function OverviewPage({ biz, range, m, series, activity, insights, hasMembers, steps, firstName }: {
  biz: BusinessContext;
  range: Range;
  m: OverviewMetrics;
  series: DayPoint[];
  activity: ActivityEvent[];
  insights: Insight[];
  hasMembers: boolean;
  steps: Step[];
  firstName: string;
}) {
  const tz = biz.timezone;
  const label = range.key === 'custom' ? L('in this period') : L('last {0} days', { 0: range.days });
  const actions = [
    { href: '/terminal', label: L('Scan a card'), body: L('Add a stamp or give a reward'), Icon: LuScanLine, primary: true },
    { href: '/dashboard/customers/new', label: L('Add a customer'), body: L('For someone without a phone'), Icon: LuUserPlus },
    { href: '/dashboard/settings/qr', label: L('QR poster'), body: L('Print it for the counter'), Icon: LuQrCode },
  ];
  return (
    <DashboardLayout biz={biz} active="overview">
      <PageHeader title={firstName ? L('Hello, {0}', { 0: firstName }) : L('Overview')} description={L('Here’s how {0} is doing.', { 0: biz.name })} actions={hasMembers ? <RangeFilter range={range} base="/dashboard" /> : undefined} />
      <NextSteps steps={steps} />
      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {actions.map(({ href, label: l, body, Icon, primary }) => (
          <a
            key={href}
            href={href}
            className={cn(
              'flex items-center gap-3.5 rounded-[16px] p-4 transition-transform active:scale-[0.98]',
              primary ? 'bg-espresso text-cream shadow-[var(--shadow-raised)]' : 'card hover:border-beige-strong',
            )}
          >
            <span className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-full', primary ? 'bg-white/15' : 'bg-terracotta-tint text-terracotta-ink')}>
              <Icon className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block text-[15.5px] font-semibold">{l}</span>
              <span className={cn('block text-[13px]', primary ? 'opacity-80' : 'text-muted-ink')}>{body}</span>
            </span>
          </a>
        ))}
      </div>
      {!hasMembers ? (
        <Card>
          <EmptyState
            icon={<LuQrCode className="h-6 w-6" aria-hidden="true" />}
            title={L('No customers yet')}
            body={L('When customers scan your QR code and join, you’ll see them here: who joined, who came back and who collected a reward.')}
            action={
              <a href="/dashboard/settings/qr" className="btn btn-primary">
                <LuDownload className="h-4 w-4" aria-hidden="true" /> {' '}{L('Download QR poster')}</a>
            }
          />
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <MetricTile label={L('Customers')} k="totalMembers" value={num(m.totalMembers)} hint={L('on your card')} />
            <MetricTile label={L('Visits')} k="visits" value={num(m.visits)} hint={label} />
            <MetricTile label={L('New customers')} k="newMembers" value={num(m.newMembers)} hint={label} />
            <MetricTile label={L('Rewards collected')} k="rewardsRedeemed" value={num(m.rewardsRedeemed)} hint={label} />
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 xl:grid-cols-[1.4fr_1fr]">
            <Card>
              <CardHeader title={L('Visits')} description={L('Customers who got a stamp or points, per day')} action={<a href="/dashboard/analytics" className="text-[13.5px] link">{L('Reports')}</a>} />
              <div className="px-4 pb-4">
                <BarChart ariaLabel={L('Visits over time')} data={seriesPoints(series, 'visits', tz)} color={biz.primaryColour} />
              </div>
            </Card>
            <Card>
              <CardHeader title={L('Worth knowing')} description={L('From your own customers.')} />
              <ul className="divide-y divide-beige px-5 pb-3">
                {insights.length === 0 && <li className="py-3 text-[14px] text-muted-ink">{L('Tips appear here once there is more activity.')}</li>}
                {insights.slice(0, 4).map((i, n) => (
                  <li key={n} className="py-3 text-[14.5px]">
                    {i.href ? (
                      <a href={i.href} className="hover:underline">
                        {L(i.text)}
                      </a>
                    ) : (
                      L(i.text)
                    )}
                  </li>
                ))}
              </ul>
            </Card>
          </div>

          <Card className="mt-4">
            <CardHeader title={L('What’s happening')} action={<a href="/dashboard/transactions" className="text-[13.5px] link">{L('See all')}</a>} />
            <ul className="divide-y divide-beige px-5 pb-2">
              {activity.map((a, i) => (
                <li key={i} className="flex items-center gap-3 py-3">
                  <span className={cn('h-2 w-2 shrink-0 rounded-full', a.kind === 'joined' ? 'bg-sage' : a.kind === 'redeemed' ? 'bg-terracotta' : a.kind === 'reward' ? 'bg-warning' : a.kind === 'reversal' ? 'bg-error' : 'bg-espresso')} aria-hidden="true" />
                  <p className="min-w-0 flex-1 truncate text-[14.5px]">
                    {a.who && (a.membershipId ? <a href={`/dashboard/customers/${a.membershipId}`} className="font-medium hover:underline">{shortName(a.who)}</a> : <span className="font-medium">{shortName(a.who)}</span>)}
                    {a.who ? ' — ' : ''}
                    {L(a.text)}
                  </p>
                  <time className="shrink-0 text-[12.5px] text-muted-ink" dateTime={new Date(a.at).toISOString()}>
                    {relative(a.at)}
                  </time>
                </li>
              ))}
            </ul>
          </Card>
        </>
      )}
    </DashboardLayout>
  );
}

export function AnalyticsPage({ biz, range, m, d, series, segments, top, campaigns }: {
  biz: BusinessContext;
  range: Range;
  m: OverviewMetrics;
  d: DetailMetrics;
  series: DayPoint[];
  segments: Record<string, number> | null;
  top: { name: string; redeemed: number }[];
  campaigns: any[];
}) {
  const tz = biz.timezone;
  const label = range.key === 'custom' ? L('in range') : L('last {0} days', { 0: range.days });
  const hasData = m.totalMembers > 0;
  return (
    <DashboardLayout biz={biz} active="analytics">
      <PageHeader
        title={L('Reports')}
        description={L('Loyalty programme activity from your own records. Hover the ⓘ icons for each definition.')}
        actions={
          <>
            <RangeFilter range={range} base="/dashboard/analytics" />
            <a className="btn btn-secondary btn-sm" href={`/dashboard/analytics/export.csv?range=${range.key}&from=${range.from}&to=${range.to}`}>
              <LuDownload className="h-4 w-4" aria-hidden="true" /> {' '}{L('Export CSV')}</a>
          </>
        }
      />
      {!hasData ? (
        <Card>
          <EmptyState icon={<LuQrCode className="h-6 w-6" />} title={L('No data yet')} body={L('Analytics appear once customers join and staff record visits.')} />
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <MetricTile label={L('Enrolled members')} k="totalMembers" value={num(m.totalMembers)} hint="today" />
            <MetricTile label={L('New members')} k="newMembers" value={num(m.newMembers)} hint={label} />
            <MetricTile label={L('Active members')} k="activeMembers" value={num(m.activeMembers)} hint={L('last {0} days', { 0: biz.settings.inactivityDays })} />
            <MetricTile label={L('Verified visits')} k="visits" value={num(m.visits)} hint={L('{0} unique members', { 0: num(m.uniqueVisitors) })} />
            <MetricTile label={L('Stamps issued')} k="stampsIssued" value={num(d.stampsIssued)} hint={label} />
            <MetricTile label={L('Points issued')} k="pointsIssued" value={num(d.pointsIssued)} hint={label} />
            <MetricTile label={L('Rewards unlocked')} k="rewardsIssued" value={num(d.rewardsIssued)} hint={label} />
            <MetricTile label={L('Rewards redeemed')} k="rewardsRedeemed" value={num(m.rewardsRedeemed)} hint={label} />
            <MetricTile label={L('Redemption rate')} k="redemptionRate" value={d.redemptionRate === null ? '—' : pct(d.redemptionRate)} hint={d.redemptionRate === null ? L('no rewards issued yet') : L('{0} of {1} used', { 0: d.rewardsIssuedRedeemed, 1: d.rewardsIssued })} />
            <MetricTile label={L('Returning members')} k="returningRate" value={m.returningRate === null ? '—' : pct(m.returningRate)} hint={m.returningRate === null ? L('needs 5+ visiting members') : L('of {0} who visited', { 0: m.returningDenominator })} />
            <MetricTile label={L('Visits per visiting member')} k="visits" value={d.avgVisitsPerVisitor === null ? '—' : d.avgVisitsPerVisitor.toFixed(1)} hint={label} />
          </div>
          <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader title={L('Verified visits')} />
              <div className="px-4 pb-4">
                <BarChart ariaLabel={L('Verified visits over time')} data={seriesPoints(series, 'visits', tz)} />
              </div>
            </Card>
            <Card>
              <CardHeader title={L('Rewards unlocked vs redeemed')} />
              <div className="grid gap-2 px-4 pb-4">
                <AreaChart ariaLabel={L('Rewards unlocked over time')} data={seriesPoints(series, 'issued', tz)} color="#C18A35" height={120} />
                <BarChart ariaLabel={L('Rewards redeemed over time')} data={seriesPoints(series, 'redemptions', tz)} color="#B86F52" height={120} />
              </div>
            </Card>
          </div>
          <Card className="mt-4">
            <CardHeader title={L('New customers')} description={L('People who joined your card, per day')} />
            <div className="px-4 pb-4">
              <AreaChart ariaLabel={L('New customers over time')} data={seriesPoints(series, 'joins', tz)} color="#87947A" height={140} />
            </div>
          </Card>
          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader title={L('Most redeemed rewards')} description={label} />
              {top.length === 0 ? (
                <p className="px-5 pb-5 text-[14px] text-muted-ink">{L('No redemptions in this period.')}</p>
              ) : (
                <ul className="divide-y divide-beige px-5 pb-2">
                  {top.map((r) => (
                    <li key={r.name} className="flex justify-between py-3 text-[14.5px]">
                      <span>{r.name}</span>
                      <span className="font-semibold tnum">{r.redeemed}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card>
              <CardHeader title={L('Customer segments')} description={L('Current counts')} />
              {segments ? (
                <ul className="divide-y divide-beige px-5 pb-2">
                  {(
                    [
                      ['new', L('New members')],
                      ['active', L('Active')],
                      ['frequent', L('Frequent visitors')],
                      ['approaching', L('Close to a reward')],
                      ['unused_rewards', L('Holding unused rewards')],
                      ['inactive', L('Not visited recently')],
                      ['no_visits', L('Joined, no visit yet')],
                    ] as const
                  ).map(([k, l]) => (
                    <li key={k} className="flex justify-between py-2.5 text-[14.5px]">
                      <a href={`/dashboard/customers?segment=${k}`} className="hover:underline">
                        {l}
                      </a>
                      <span className="font-semibold tnum">{segments[k]}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="px-5 pb-5 text-[14px] text-muted-ink">{L('Customer segmentation is included in the Premium plan.')}</p>
              )}
            </Card>
          </div>
          <Card className="mt-4">
            <CardHeader title={L('Campaign performance')} description={L('Only events Perkora records are shown: views inside the card, rewards issued, bonuses and redemptions.')} />
            {campaigns.length === 0 ? (
              <p className="px-5 pb-5 text-[14px] text-muted-ink">{L('No campaigns yet.')}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="table">
                  <thead>
                    <tr>
                      <th>{L('Campaign')}</th>
                      <th>{L('Status')}</th>
                      <th className="text-right">{L('Viewed by')}</th>
                      <th className="text-right">{L('Rewards issued')}</th>
                      <th className="text-right">{L('Bonuses')}</th>
                      <th className="text-right">{L('Redeemed')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {campaigns.map((c) => (
                      <tr key={c.id}>
                        <td>
                          <a href={`/dashboard/campaigns/${c.id}`} className="font-medium hover:underline">
                            {c.name}
                          </a>
                        </td>
                        <td className="capitalize">{L(c.status)}</td>
                        <td className="text-right tnum">{c.viewers}</td>
                        <td className="text-right tnum">{c.vouchers_issued + c.referrals_qualified}</td>
                        <td className="text-right tnum">{c.bonuses}</td>
                        <td className="text-right tnum">{c.redeemed}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
          <p className="mt-4 text-[13px] text-muted-ink">
            {L('Perkora does not see your till, so it cannot measure revenue. These figures describe loyalty members only, not every customer who visits your café.')}
          </p>
        </>
      )}
    </DashboardLayout>
  );
}
