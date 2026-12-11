import { useEffect, useRef, useState } from 'react';
import { useQrScanner } from './useQrScanner';
import { LuCamera, LuCheck, LuChevronLeft, LuCircleAlert, LuGift, LuInfo, LuLoaderCircle, LuMinus, LuPlus, LuScanLine, LuSearch, LuSparkles, LuStamp, LuStar, LuUndo2, LuX, LuZap } from 'react-icons/lu';
import { parseMoneyToMinor } from '../../shared/format';
import { alpha, contrastText, mix } from '../cn';

type S = Record<string, string>;

interface Prog {
  id: string;
  name: string;
  type: 'stamps' | 'points';
  balance: number;
  stampsRequired?: number;
  maxStampsPerTransaction?: number;
  allowWithOtherPromotions: boolean;
  earnMode?: 'per_currency_unit' | 'per_purchase';
  pointsPerUnit?: number;
  pointsPerPurchase?: number;
  cardRewardName?: string | null;
  catalogue: { id: string; name: string; cost: number }[];
}
interface Member {
  id: string;
  shortName: string;
  memberCode: string;
  visitCount: number;
  lastVisitLabel: string | null;
  sinceLabel: string;
  programmes: Prog[];
  vouchers: { id: string; name: string; expiresLabel: string | null }[];
}
interface Recent {
  id: string;
  label: string;
  who: string;
  time: string;
  delta: number;
}

type Action =
  | { kind: 'award'; prog: Prog }
  | { kind: 'voucher'; voucher: Member['vouchers'][number] }
  | { kind: 'points'; prog: Prog; reward: Prog['catalogue'][number] };

const fmt = (tmpl: string, v: Record<string, string | number>) => tmpl.replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m));
const plural = (tmpl: string, n: number, v: Record<string, string | number> = {}) => {
  const [one, other] = tmpl.split('|');
  return fmt(n === 1 ? one : (other ?? one), { n, ...v });
};

interface Success {
  title: string;
  who?: string;
  lines: string[];
  code?: string;
  progress?: { have: number; need: number };
  undo?: { operationId: string; memberId: string };
  again?: Prog;
}

const QUICK_KEY = 'pk_quick_stamp';

/** The card a scan can stamp without asking: the café has one stamp card and no reward is waiting. */
function quickProgramme(m: Member): Prog | null {
  if (m.vouchers.length > 0) return null;
  const cards = m.programmes.filter((p) => p.type === 'stamps');
  return cards.length === 1 ? cards[0] : null;
}

/** What the counter shows after stamps or points were added. */
function awardSuccess(s: S, d: any, prog: Prog): Success {
  const r = d.result;
  const unit = r.programmeType === 'stamps' ? plural(s.stampOne ?? '{n} stamp|{n} stamps', r.credited) : `${r.credited} ${s.points ?? 'points'}`;
  const lines = [fmt(s.awarded, { n: unit, programme: r.programmeName })];
  for (const b of r.bonuses ?? []) lines.push(fmt(s.bonusAdded, { campaign: b.campaignName, n: b.amount }));
  for (const v of r.vouchersIssued ?? []) lines.push(fmt(s.unlocked, { reward: v.rewardName }));
  for (const c of r.challengeCompletions ?? []) lines.push(fmt(s.challengeDone, { name: c.challengeName }));
  if (r.duplicate) lines.push(s.duplicate);
  const after: Prog | undefined = d.member?.programmes?.find((x: Prog) => x.id === prog.id);
  return {
    title: s.success,
    who: d.member?.shortName,
    lines,
    progress: after && after.type === 'stamps' && after.stampsRequired ? { have: after.balance, need: after.stampsRequired } : undefined,
    undo: r.duplicate ? undefined : { operationId: r.operationId, memberId: r.membershipId },
    again: after && after.type === 'stamps' ? after : undefined,
  };
}

function uuid() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return 'k' + Math.random().toString(36).slice(2) + Date.now().toString(36);
}

interface Stats {
  stamps: number;
  rewards: number;
  customers: number;
}

/** The top of the counter in the café's colours: greeting, today's offer and today's numbers. */
function CounterBand({ s, look, greeting, special, stats }: { s: S; look: { primary: string; secondary: string }; greeting: string; special: string | null; stats: Stats }) {
  const fg = contrastText(look.primary);
  const chip = look.secondary.toLowerCase() === look.primary.toLowerCase() ? mix(look.primary, '#ffffff', 0.25) : look.secondary;
  const tiles: [string, number][] = [
    [s.statsStamps, stats.stamps],
    [s.statsRewards, stats.rewards],
    [s.statsCustomers, stats.customers],
  ];
  return (
    <div style={{ background: `linear-gradient(180deg, ${look.primary}, ${mix(look.primary, '#000000', 0.14)})`, color: fg }}>
      <div className="mx-auto max-w-[1100px] px-4 pb-6 pt-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-display text-[26px] font-semibold leading-tight tracking-[-0.02em] sm:text-[30px]" style={{ color: fg }}>
            {greeting}
          </h1>
          {special && (
            <p className="inline-flex max-w-full items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[14px] font-semibold" style={{ background: chip, color: contrastText(chip) }}>
              <LuSparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{fmt(s.todayOffer, { title: special })}</span>
            </p>
          )}
        </div>
        <dl className="mt-4 grid grid-cols-3 gap-2.5" aria-live="polite">
          {tiles.map(([label, value]) => (
            <div key={label} className="rounded-[16px] px-3.5 py-3 sm:px-4" style={{ background: alpha(fg, 0.1) }}>
              <dt className="text-[12px] leading-snug opacity-80 sm:text-[12.5px]">{label}</dt>
              <dd className="font-display text-[28px] font-semibold leading-tight tnum sm:text-[32px]">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}

export default function StaffTerminal({ s, csrf, currency, currencySymbol, initialMemberId, instructions, look, greeting, special, stats: initialStats }: {
  s: S;
  csrf: string;
  currency: string;
  currencySymbol: string;
  initialMemberId?: string | null;
  instructions?: string;
  look: { primary: string; secondary: string };
  greeting: string;
  special: string | null;
  stats: Stats;
}) {
  const [stats, setStats] = useState<Stats>(initialStats);
  // what the success panel is waiting for, so its busy line names the right action
  const [pending, setPending] = useState<'undo' | 'again'>('undo');
  const [member, setMember] = useState<Member | null>(null);
  const [code, setCode] = useState('');
  const [contact, setContact] = useState('');
  const [showContact, setShowContact] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [action, setAction] = useState<Action | null>(null);
  const [success, setSuccess] = useState<Success | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [quick, setQuick] = useState(true);
  const [recentFor, setRecentFor] = useState<number | null>(null);
  const busyRef = useRef(false);
  const [recent, setRecent] = useState<Recent[]>([]);
  const [scanning, setScanning] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const codeRef = useRef<HTMLInputElement>(null);

  const api = async (path: string, body?: unknown) => {
    const r = await fetch(path, {
      method: body ? 'POST' : 'GET',
      headers: { accept: 'application/json', 'content-type': 'application/json', 'x-csrf-token': csrf },
      body: body ? JSON.stringify(body) : undefined,
      credentials: 'same-origin',
    });
    let data: any = null;
    try {
      data = await r.json();
    } catch {
      /* not json */
    }
    if (!r.ok) {
      const err: any = new Error(data?.error?.message ?? `Request failed (${r.status})`);
      err.code = data?.error?.code;
      err.details = data?.error?.details;
      throw err;
    }
    return data;
  };

  const loadRecent = () =>
    api('/api/terminal/recent')
      .then((d) => {
        setRecent(d.items);
        if (d.stats) setStats(d.stats);
      })
      .catch(() => undefined);

  useEffect(() => {
    try {
      setQuick(localStorage.getItem(QUICK_KEY) !== 'off');
    } catch {
      /* storage blocked: keep the default */
    }
    loadRecent();
    if (initialMemberId) {
      setBusy(true);
      api(`/api/terminal/member/${initialMemberId}`)
        .then((d) => setMember(d.member))
        .catch((e) => setError(e.message))
        .finally(() => setBusy(false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!success) return;
    let n = 10;
    setCountdown(n);
    const t = setInterval(() => {
      if (busyRef.current) return; // wait while Undo or Add one more is running
      n -= 1;
      setCountdown(n);
      if (n <= 0) {
        clearInterval(t);
        reset();
      }
    }, 1000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [success]);

  const reset = () => {
    setMember(null);
    setAction(null);
    setSuccess(null);
    setError(null);
    setNotice(null);
    setRecentFor(null);
    setCode('');
    setContact('');
    setShowContact(false);
    if (window.location.search) window.history.replaceState(null, '', '/terminal');
    setTimeout(() => codeRef.current?.focus(), 50);
  };

  const toggleQuick = () => {
    const next = !quick;
    setQuick(next);
    try {
      localStorage.setItem(QUICK_KEY, next ? 'on' : 'off');
    } catch {
      /* storage blocked */
    }
  };

  const explain = (e: any) =>
    e.code === 'insufficient_balance' ? s.insufficient : navigator.onLine === false ? s.offline : fmt(s.error, { message: e.message });

  /** One tap: add a single stamp straight away. */
  const stampNow = async (m: Member, prog: Prog, confirmSeparate = false) => {
    busyRef.current = true;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const d = await api('/api/terminal/award', {
        membershipId: m.id,
        programmeId: prog.id,
        quantity: 1,
        currency,
        confirmSeparatePurchase: confirmSeparate,
        idempotencyKey: uuid(),
      });
      setMember(d.member);
      setSuccess(awardSuccess(s, d, prog));
      loadRecent();
    } catch (e: any) {
      setSuccess(null);
      setMember(m);
      if (e.code === 'recent_award') {
        // stamped moments ago: let staff confirm it is a separate purchase
        setRecentFor(e.details?.secondsAgo ?? 0);
        setAction({ kind: 'award', prog });
      } else setError(explain(e));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const undo = async (u: NonNullable<Success['undo']>) => {
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      const d = await api('/api/terminal/undo', { operationId: u.operationId, idempotencyKey: uuid() });
      setSuccess(null);
      setMember(d.member);
      setNotice(fmt(s.undoneBody, { name: d.member.shortName }));
      loadRecent();
    } catch (e: any) {
      setError(e.code === 'conflict' || e.code === 'not_found' ? s.undoExpired : explain(e));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const lookup = async (payload: Record<string, string>) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const d = await api('/api/terminal/lookup', payload);
      setScanning(false);
      const m: Member = d.member;
      const prog = quick ? quickProgramme(m) : null;
      if (prog) {
        busyRef.current = false;
        await stampNow(m, prog);
        return;
      }
      setMember(m);
      if (quick && m.vouchers.length > 0 && m.programmes.some((p) => p.type === 'stamps')) setNotice(s.rewardWaitingChoose);
    } catch (e: any) {
      setError(
        e.code === 'not_found'
          ? s.notFound
          : e.code === 'invalid_token' || e.code === 'token_expired'
            ? s.invalidCode
            : e.code === 'other_cafe'
              ? s.otherCafe
              : navigator.onLine === false
                ? s.offline
                : fmt(s.error, { message: e.message }),
      );
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const onSubmitCode = (e: Event) => {
    e.preventDefault();
    const v = code.trim();
    if (!v) return;
    if (/PK1\./.test(v)) lookup({ token: v });
    else lookup({ code: v });
  };
  const onSubmitContact = (e: Event) => {
    e.preventDefault();
    if (contact.trim()) lookup({ contact: contact.trim() });
  };

  const onPrimary = contrastText(look.primary);
  return (
    <>
    <CounterBand s={s} look={look} greeting={greeting} special={special} stats={stats} />
    <div className="mx-auto grid max-w-[1100px] grid-cols-1 gap-5 px-4 py-5 lg:grid-cols-[1fr_340px]">
      <div className="min-w-0">
        {success ? (
          <SuccessPanel
            s={s}
            success={success}
            countdown={countdown}
            busy={busy}
            onNext={reset}
            busyText={pending === 'undo' ? s.undoing : s.saving}
            onUndo={
              success.undo
                ? () => {
                    setPending('undo');
                    undo(success.undo!);
                  }
                : undefined
            }
            onAgain={
              success.again && member
                ? () => {
                    setPending('again');
                    stampNow(member, success.again!, true);
                  }
                : undefined
            }
            onOpen={success.undo && member ? () => setSuccess(null) : undefined}
          />
        ) : member ? (
          <>
            {notice && <InfoBox message={notice} />}
            <MemberPanel
              s={s}
              member={member}
              quick={quick}
              busy={busy}
              currencySymbol={currencySymbol}
              onBack={reset}
              onQuick={(p) => stampNow(member, p)}
              onAction={(a) => {
                setError(null);
                setRecentFor(null);
                setAction(a);
              }}
            />
          </>
        ) : (
          <div className="card p-4 sm:p-5">
            {scanning ? (
              <Scanner s={s} onCode={(raw) => lookup({ token: raw, code: raw })} onClose={() => setScanning(false)} />
            ) : (
              <button
                type="button"
                className="relative flex w-full flex-col items-center justify-center gap-3 overflow-hidden rounded-[22px] px-6 py-9 text-center transition-transform active:scale-[0.99] sm:py-12"
                style={{
                  color: onPrimary,
                  background: `radial-gradient(90% 120% at 100% 0%, ${alpha(mix(look.primary, '#ffffff', 0.4), 0.45)}, transparent 60%), linear-gradient(160deg, ${mix(look.primary, '#ffffff', 0.06)}, ${mix(look.primary, '#000000', 0.2)})`,
                  boxShadow: `0 18px 34px -22px ${alpha(mix(look.primary, '#000000', 0.5), 0.9)}`,
                }}
                onClick={() => setScanning(true)}
              >
                <span className="flex h-20 w-20 items-center justify-center rounded-full sm:h-24 sm:w-24" style={{ background: alpha(onPrimary, 0.14) }}>
                  <LuScanLine className="h-10 w-10 sm:h-12 sm:w-12" aria-hidden="true" />
                </span>
                <span className="text-[21px] font-semibold leading-tight sm:text-[24px]">{s.scan}</span>
                <span className="text-[14.5px] opacity-80">{s.scanHint}</span>
              </button>
            )}
            <form onSubmit={onSubmitCode as any} className="mt-5 px-1">
              <p className="mb-2 flex items-center gap-3 text-[13px] text-muted-ink" aria-hidden="true">
                <span className="h-px flex-1 bg-beige" />
                {s.orCode}
                <span className="h-px flex-1 bg-beige" />
              </p>
              <label htmlFor="member-code" className="label">
                {s.manual}
              </label>
              <div className="flex gap-2">
                <input
                  id="member-code"
                  ref={codeRef}
                  className="input flex-1 text-[18px] uppercase tracking-[0.08em] placeholder:normal-case placeholder:tracking-normal"
                  placeholder={s.manualPlaceholder}
                  value={code}
                  onChange={(e: any) => setCode(e.target.value)}
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  inputMode="text"
                  autoFocus
                />
                <button className="btn btn-secondary" type="submit" disabled={busy || !code.trim()}>
                  {busy ? <LuLoaderCircle className="h-5 w-5 animate-spin" aria-hidden="true" /> : <LuSearch className="h-5 w-5" aria-hidden="true" />}
                  {s.find}
                </button>
              </div>
            </form>
            <QuickToggle s={s} on={quick} onToggle={toggleQuick} />
            {showContact ? (
              <form onSubmit={onSubmitContact as any} className="mt-4">
                <label htmlFor="member-contact" className="label">
                  {s.contactLookup}
                </label>
                <div className="flex gap-2">
                  <input id="member-contact" className="input flex-1" placeholder={s.contactPlaceholder} value={contact} onChange={(e: any) => setContact(e.target.value)} autoComplete="off" />
                  <button className="btn btn-secondary" type="submit" disabled={busy || !contact.trim()}>
                    {s.find}
                  </button>
                </div>
              </form>
            ) : (
              <button type="button" className="mt-3 text-[14px] link" onClick={() => setShowContact(true)}>
                {s.contactLookup}
              </button>
            )}
            {error && <ErrorBox message={error} />}
          </div>
        )}
        {(member || success) && error && !action && <ErrorBox message={error} />}
      </div>

      <aside className="grid content-start gap-4 sm:grid-cols-2 lg:grid-cols-1 [&>*:only-child]:sm:col-span-2 [&>*:only-child]:lg:col-span-1">
        {instructions && (
          <div className="card p-4">
            <h2 className="text-[14px] font-semibold">{s.instructions}</h2>
            <p className="mt-1 whitespace-pre-line text-[13.5px] text-muted-ink">{instructions}</p>
          </div>
        )}
        <div className="card">
          <h2 className="px-4 pt-4 text-[14px] font-semibold">{s.recent}</h2>
          {recent.length === 0 ? (
            <p className="px-4 pb-4 pt-2 text-[13.5px] text-muted-ink">{s.noRecent}</p>
          ) : (
            <ul className="divide-y divide-beige px-4 pb-2">
              {recent.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 py-2.5 text-[13.5px]">
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{r.who}</span>
                    <span className="block truncate text-muted-ink">{r.label}</span>
                  </span>
                  <span className="shrink-0 text-right">
                    {r.delta !== 0 && <span className={`block font-semibold tnum ${r.delta > 0 ? 'text-success' : 'text-terracotta-ink'}`}>{r.delta > 0 ? `+${r.delta}` : r.delta}</span>}
                    <span className="block text-[12px] text-muted-ink tnum">{r.time}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>

      {action && member && (
        <ConfirmSheet
          s={s}
          member={member}
          action={action}
          currency={currency}
          currencySymbol={currencySymbol}
          api={api}
          initialRecentSeconds={recentFor}
          onClose={() => {
            setAction(null);
            setRecentFor(null);
          }}
          onDone={(m, result) => {
            setMember(m);
            setAction(null);
            setRecentFor(null);
            setSuccess(result);
            loadRecent();
          }}
        />
      )}
    </div>
    </>
  );
}

function InfoBox({ message }: { message: string }) {
  return (
    <div role="status" className="mb-3 flex gap-2.5 rounded-[12px] border border-beige bg-cream px-4 py-3 text-[14.5px]">
      <LuInfo className="mt-0.5 h-[18px] w-[18px] shrink-0 text-muted-ink" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}

function QuickToggle({ s, on, onToggle }: { s: S; on: boolean; onToggle: () => void }) {
  return (
    <div className="mt-4 flex items-center gap-3 rounded-[12px] border border-beige bg-cream px-3.5 py-3">
      <LuZap className="h-5 w-5 shrink-0 text-terracotta-ink" aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span id="quick-label" className="block text-[14.5px] font-semibold">
          {s.quickStamp}
        </span>
        <span className="block text-[13px] text-muted-ink">{s.quickStampHelp}</span>
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-labelledby="quick-label"
        onClick={onToggle}
        className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${on ? 'bg-espresso' : 'bg-beige'}`}
      >
        <span className={`absolute top-1 h-5 w-5 rounded-full bg-paper shadow transition-[left] ${on ? 'left-6' : 'left-1'}`} />
      </button>
    </div>
  );
}

function ErrorBox({ message }: { message: string }) {
  return (
    <div role="alert" className="mt-4 flex gap-2.5 rounded-[12px] border border-error/25 bg-error-tint px-4 py-3 text-[14.5px]">
      <LuCircleAlert className="mt-0.5 h-[18px] w-[18px] shrink-0 text-error" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}

function MemberPanel({ s, member, quick, busy, onBack, onAction, onQuick, currencySymbol }: {
  s: S;
  member: Member;
  quick: boolean;
  busy: boolean;
  onBack: () => void;
  onAction: (a: Action) => void;
  onQuick: (p: Prog) => void;
  currencySymbol: string;
}) {
  return (
    <div className="card overflow-hidden">
      <div className="flex items-center gap-3 border-b border-beige px-5 py-4">
        <button type="button" className="btn btn-ghost btn-sm -ml-2" onClick={onBack} aria-label={s.nextCustomer}>
          <LuChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <div className="min-w-0 flex-1">
          <p className="text-[12.5px] text-muted-ink">{s.member}</p>
          <h2 className="truncate text-[22px] font-semibold leading-tight">{member.shortName}</h2>
          <p className="text-[13px] text-muted-ink">
            {member.memberCode} · {plural(s.visits, member.visitCount)} · {member.lastVisitLabel ? fmt(s.lastVisit, { when: member.lastVisitLabel }) : member.sinceLabel}
          </p>
        </div>
      </div>
      <div className="space-y-3 p-5">
        {member.programmes.map((p) => (
          <div key={p.id} className="flex flex-col gap-3 rounded-[14px] border border-beige bg-cream px-4 py-3.5 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <p className="text-[13px] text-muted-ink">{p.name}</p>
              {p.type === 'stamps' ? (
                <div>
                  <p className="text-[20px] font-semibold tnum">
                    {p.balance} / {p.stampsRequired}
                  </p>
                  <div className="mt-1.5 flex gap-1" aria-hidden="true">
                    {Array.from({ length: p.stampsRequired ?? 0 }, (_, i) => (
                      <span key={i} className={`h-2.5 flex-1 rounded-full ${i < p.balance ? 'bg-terracotta' : 'bg-beige'}`} />
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-[20px] font-semibold tnum">
                  {p.balance} <span className="text-[14px] font-normal text-muted-ink">{s.points ?? 'points'}</span>
                </p>
              )}
            </div>
            <div className="flex shrink-0 flex-col items-stretch gap-1.5 sm:w-44">
              <button
                type="button"
                className="btn btn-primary btn-lg"
                disabled={busy}
                onClick={() => (quick && p.type === 'stamps' ? onQuick(p) : onAction({ kind: 'award', prog: p }))}
              >
                {busy && quick && p.type === 'stamps' ? (
                  <LuLoaderCircle className="h-5 w-5 animate-spin" aria-hidden="true" />
                ) : p.type === 'stamps' ? (
                  <LuStamp className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <LuStar className="h-5 w-5" aria-hidden="true" />
                )}
                {p.type === 'stamps' ? s.addStamp : s.addPoints}
              </button>
              {quick && p.type === 'stamps' && (
                <button type="button" className="text-center text-[13.5px] link" onClick={() => onAction({ kind: 'award', prog: p })}>
                  {s.moreOptions}
                </button>
              )}
            </div>
          </div>
        ))}

        <div className="pt-2">
          <h3 className="text-[14px] font-semibold">{s.rewardsHeld}</h3>
          {member.vouchers.length === 0 ? (
            <p className="mt-1 text-[13.5px] text-muted-ink">{s.noRewardsHeld}</p>
          ) : (
            <ul className="mt-2 space-y-2">
              {member.vouchers.map((v) => (
                <li key={v.id} className="flex items-center gap-3 rounded-[12px] border border-terracotta/40 bg-paper px-3.5 py-2.5">
                  <LuGift className="h-5 w-5 shrink-0 text-terracotta-ink" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-medium">{v.name}</span>
                    {v.expiresLabel && <span className="block text-[12.5px] text-muted-ink">{v.expiresLabel}</span>}
                  </span>
                  <button type="button" className="btn btn-accent btn-sm" onClick={() => onAction({ kind: 'voucher', voucher: v })}>
                    {s.redeem}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {member.programmes
          .filter((p) => p.type === 'points' && p.catalogue.length)
          .map((p) => (
            <div key={p.id} className="pt-2">
              <h3 className="text-[14px] font-semibold">{s.pointsRewards}</h3>
              <ul className="mt-2 space-y-2">
                {p.catalogue.map((r) => {
                  const ok = p.balance >= r.cost;
                  return (
                    <li key={r.id} className="flex items-center gap-3 rounded-[12px] border border-beige bg-paper px-3.5 py-2.5">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-medium">{r.name}</span>
                        <span className="block text-[12.5px] text-muted-ink tnum">
                          {r.cost} {s.points ?? 'points'}
                          {!ok && ` · ${fmt(s.cannotAfford, { n: r.cost - p.balance })}`}
                        </span>
                      </span>
                      <button type="button" className="btn btn-secondary btn-sm" disabled={!ok} onClick={() => onAction({ kind: 'points', prog: p, reward: r })}>
                        {s.redeem}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        <span className="hidden">{currencySymbol}</span>
      </div>
    </div>
  );
}

function ConfirmSheet({ s, member, action, currency, currencySymbol, api, initialRecentSeconds, onClose, onDone }: {
  s: S;
  member: Member;
  action: Action;
  currency: string;
  currencySymbol: string;
  api: (path: string, body?: unknown) => Promise<any>;
  initialRecentSeconds?: number | null;
  onClose: () => void;
  onDone: (m: Member, result: Success) => void;
}) {
  const [key] = useState(uuid);
  const [qty, setQty] = useState(1);
  const [amount, setAmount] = useState('');
  const [reference, setReference] = useState('');
  const [promo, setPromo] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recentSeconds, setRecentSeconds] = useState<number | null>(initialRecentSeconds ?? null);
  const firstRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  let title = '';
  let preview: string[] = [];
  let canConfirm = true;
  if (action.kind === 'award') {
    const p = action.prog;
    if (p.type === 'stamps') {
      const after = p.balance + qty;
      title = p.name;
      preview = [fmt(s.willAdd, { n: plural(s.stampOne ?? '{n} stamp|{n} stamps', qty), programme: p.name }), fmt(s.balanceChange, { from: `${p.balance}/${p.stampsRequired}`, to: `${Math.min(after, p.stampsRequired!)}/${p.stampsRequired}` })];
      if (after >= (p.stampsRequired ?? Infinity) && p.cardRewardName) preview.push(fmt(s.rewardUnlocks, { reward: p.cardRewardName }));
    } else {
      title = p.name;
      let pts = 0;
      if (p.earnMode === 'per_currency_unit') {
        const minor = parseMoneyToMinor(amount);
        pts = minor ? Math.floor((minor * (p.pointsPerUnit ?? 1)) / 100) : 0;
        canConfirm = pts > 0;
      } else pts = qty * (p.pointsPerPurchase ?? 0);
      preview = pts > 0 ? [fmt(s.willAdd, { n: `${pts} ${s.points ?? 'points'}`, programme: p.name }), fmt(s.balanceChange, { from: p.balance, to: p.balance + pts })] : [];
    }
    if (promo && !p.allowWithOtherPromotions) canConfirm = false;
  } else if (action.kind === 'voucher') {
    title = fmt(s.redeemReward, { reward: action.voucher.name });
    preview = [s.redeemVoucher];
  } else {
    title = fmt(s.redeemReward, { reward: action.reward.name });
    preview = [fmt(s.redeemCost, { n: action.reward.cost, from: action.prog.balance, to: action.prog.balance - action.reward.cost })];
  }

  const submit = async (confirmSeparate = false) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      let d: any;
      if (action.kind === 'award') {
        d = await api('/api/terminal/award', {
          membershipId: member.id,
          programmeId: action.prog.id,
          quantity: qty,
          amount: amount || undefined,
          currency,
          referenceId: reference.trim() || undefined,
          usedOtherPromotion: promo,
          confirmSeparatePurchase: confirmSeparate,
          idempotencyKey: key,
        });
        onDone(d.member, awardSuccess(s, d, action.prog));
      } else if (action.kind === 'voucher') {
        d = await api('/api/terminal/redeem', { membershipId: member.id, kind: 'voucher', customerRewardId: action.voucher.id, idempotencyKey: key });
        onDone(d.member, { title: s.redeemedTitle, lines: [d.result.rewardName, ...(d.result.duplicate ? [s.duplicate] : [])], code: d.result.redemptionCode });
      } else {
        d = await api('/api/terminal/redeem', { membershipId: member.id, kind: 'points', rewardId: action.reward.id, idempotencyKey: key });
        onDone(d.member, {
          title: s.redeemedTitle,
          lines: [d.result.rewardName, fmt(s.balanceChange, { from: action.prog.balance, to: d.result.balanceAfter }), ...(d.result.duplicate ? [s.duplicate] : [])],
          code: d.result.redemptionCode,
        });
      }
    } catch (e: any) {
      if (e.code === 'recent_award') {
        setRecentSeconds(e.details?.secondsAgo ?? 0);
      } else if (e.code === 'insufficient_balance') {
        setError(s.insufficient);
      } else if (navigator.onLine === false) {
        setError(s.offline);
      } else {
        setError(fmt(s.error, { message: e.message }));
      }
    } finally {
      setBusy(false);
    }
  };

  const p = action.kind === 'award' ? action.prog : null;
  const maxQty = p?.type === 'stamps' ? (p.maxStampsPerTransaction ?? 1) : 10;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-coffee/45 p-0 sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
      <div className="animate-sheet-up w-full max-w-[480px] rounded-t-[22px] bg-paper p-5 shadow-2xl sm:rounded-[22px] sm:p-6" style={{ paddingBottom: 'max(20px, env(safe-area-inset-bottom))' }}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[13px] text-muted-ink">{member.shortName}</p>
            <h2 id="confirm-title" className="text-[20px] font-semibold">
              {title}
            </h2>
          </div>
          <button type="button" className="btn btn-ghost btn-sm -mr-2" onClick={onClose} disabled={busy} aria-label={s.cancel ?? 'Cancel'}>
            <LuX className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {p && (
          <div className="mt-4 space-y-4">
            {p.type === 'stamps' || p.earnMode === 'per_purchase' ? (
              maxQty > 1 && (
                <div>
                  <p className="label">{p.type === 'stamps' ? s.quantity : s.purchases}</p>
                  <div className="flex items-center gap-3">
                    <button type="button" className="btn btn-secondary h-12 w-12 px-0" onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1} aria-label="−1">
                      <LuMinus className="h-5 w-5" aria-hidden="true" />
                    </button>
                    <span className="w-10 text-center font-display text-[26px] font-semibold tnum" aria-live="polite">
                      {qty}
                    </span>
                    <button type="button" className="btn btn-secondary h-12 w-12 px-0" onClick={() => setQty((q) => Math.min(maxQty, q + 1))} disabled={qty >= maxQty} aria-label="+1">
                      <LuPlus className="h-5 w-5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )
            ) : (
              <div>
                <label htmlFor="amount" className="label">
                  {fmt(s.amount, { currency: currencySymbol })}
                </label>
                <input id="amount" className="input text-[20px] tnum" inputMode="decimal" placeholder="0.00" value={amount} onChange={(e: any) => setAmount(e.target.value)} autoFocus autoComplete="off" />
              </div>
            )}
            <div>
              <label htmlFor="reference" className="label">
                {s.reference} <span className="font-normal text-muted">({s.optional ?? 'optional'})</span>
              </label>
              <input id="reference" className="input" value={reference} onChange={(e: any) => setReference(e.target.value)} maxLength={60} autoComplete="off" />
              <p className="hint">{s.referenceHelp}</p>
            </div>
            <label className="flex cursor-pointer items-start gap-3">
              <input type="checkbox" className="checkbox mt-[3px]" checked={promo} onChange={(e: any) => setPromo(e.target.checked)} />
              <span className="text-[14.5px]">{s.otherPromo}</span>
            </label>
            {promo && !p.allowWithOtherPromotions && <p className="rounded-[10px] bg-warning-tint px-3 py-2 text-[13.5px] text-warning-ink">{s.otherPromoBlocked}</p>}
          </div>
        )}

        {preview.length > 0 && (
          <div className="mt-5 rounded-[14px] bg-cream px-4 py-3.5">
            {preview.map((line, i) => (
              <p key={i} className={i === 0 ? 'text-[16px] font-semibold' : 'mt-0.5 text-[14.5px] text-muted-ink tnum'}>
                {line}
              </p>
            ))}
          </div>
        )}

        {recentSeconds !== null ? (
          <div className="mt-5 rounded-[14px] border border-warning/40 bg-warning-tint p-4">
            <p className="text-[14.5px] text-ink">{fmt(s.recentConfirm, { n: recentSeconds })}</p>
            <div className="mt-3 flex flex-col-reverse gap-2 sm:grid sm:grid-cols-2">
              <button type="button" className="btn btn-secondary" onClick={onClose} disabled={busy}>
                {s.cancel ?? 'Cancel'}
              </button>
              <button type="button" className="btn btn-primary" onClick={() => submit(true)} disabled={busy}>
                {s.yesSeparate}
              </button>
            </div>
          </div>
        ) : (
          <button
            ref={firstRef}
            type="button"
            className="btn btn-primary btn-lg mt-5 w-full text-[17px]"
            style={{ minHeight: 58 }}
            onClick={() => submit(false)}
            disabled={busy || !canConfirm}
          >
            {busy && <LuLoaderCircle className="h-5 w-5 animate-spin" aria-hidden="true" />}
            {action.kind === 'award' ? s.confirmAward : s.confirmRedeem}
          </button>
        )}
        {error && <ErrorBox message={error} />}
      </div>
    </div>
  );
}

function SuccessPanel({ s, success, countdown, busy, busyText, onNext, onUndo, onAgain, onOpen }: {
  s: S;
  success: Success;
  countdown: number;
  busy: boolean;
  busyText: string;
  onNext: () => void;
  onUndo?: () => void;
  onAgain?: () => void;
  onOpen?: () => void;
}) {
  return (
    <div className="card px-6 py-9 text-center" role="status" aria-live="polite">
      <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-success text-white animate-stamp-in">
        <LuCheck className="h-10 w-10" aria-hidden="true" />
      </span>
      {success.who && <p className="mt-4 text-[15px] text-muted-ink">{success.who}</p>}
      <h2 className={`${success.who ? 'mt-0.5' : 'mt-4'} text-[26px] font-semibold`}>{success.title}</h2>
      <ul className="mt-2 space-y-1">
        {success.lines.map((l, i) => (
          <li key={i} className={i === 0 ? 'text-[17px] font-medium' : 'text-[15px] text-muted-ink'}>
            {l}
          </li>
        ))}
      </ul>
      {success.progress && (
        <div className="mx-auto mt-4 max-w-xs">
          <div className="flex gap-1" aria-hidden="true">
            {Array.from({ length: success.progress.need }, (_, i) => (
              <span key={i} className={`h-2.5 flex-1 rounded-full ${i < success.progress!.have ? 'bg-terracotta' : 'bg-beige'}`} />
            ))}
          </div>
          <p className="mt-1.5 text-[13.5px] text-muted-ink tnum">{fmt(s.stampProgress, { have: success.progress.have, need: success.progress.need })}</p>
        </div>
      )}
      {success.code && (
        <p className="mt-4 text-[13px] text-muted-ink">
          {s.redemptionCode}: <span className="font-semibold tracking-[0.08em] text-ink">{success.code}</span>
        </p>
      )}
      <button type="button" className="btn btn-primary btn-lg mt-7 w-full max-w-xs" onClick={onNext} autoFocus disabled={busy}>
        {s.nextCustomer}
      </button>
      {(onUndo || onAgain) && (
        <div className="mx-auto mt-3 grid w-full max-w-xs grid-cols-2 gap-2">
          {onUndo && (
            <button type="button" className="btn btn-secondary" onClick={onUndo} disabled={busy}>
              <LuUndo2 className="h-[18px] w-[18px] shrink-0" aria-hidden="true" /> {s.undo}
            </button>
          )}
          {onAgain && (
            <button type="button" className={`btn btn-secondary ${onUndo ? '' : 'col-span-2'}`} onClick={onAgain} disabled={busy}>
              <LuPlus className="h-[18px] w-[18px] shrink-0" aria-hidden="true" /> {s.oneMore}
            </button>
          )}
        </div>
      )}
      {onOpen && (
        <button type="button" className="mt-3 text-[14px] link" onClick={onOpen} disabled={busy}>
          {s.openCard}
        </button>
      )}
      <p className="mt-3 text-[13px] text-muted-ink">{busy ? busyText : fmt(s.resetIn, { n: countdown })}</p>
    </div>
  );
}

function Scanner({ s, onCode, onClose }: { s: S; onCode: (raw: string) => void; onClose: () => void }) {
  const { videoRef, problem, ready } = useQrScanner(onCode);
  const message = problem === 'denied' ? s.cameraDenied : problem === 'insecure' ? s.cameraInsecure : problem === 'nocamera' ? s.cameraMissing : problem ? s.cameraUnsupported : null;
  return (
    <div>
      {message ? (
        <div role="alert" className="rounded-[12px] bg-warning-tint px-4 py-3 text-[14.5px] text-warning-ink">
          {message}
        </div>
      ) : (
        <div className="relative overflow-hidden rounded-[14px] bg-coffee">
          <video ref={videoRef} className="aspect-[4/3] w-full object-cover" muted playsInline autoPlay aria-label={s.scanning} />
          <div className="pointer-events-none absolute inset-8 rounded-[18px] border-2 border-cream/80" aria-hidden="true" />
          <p className="absolute inset-x-0 bottom-3 text-center text-[13.5px] text-cream" aria-live="polite">
            {ready ? s.scanning : s.cameraStarting}
          </p>
        </div>
      )}
      <button type="button" className="btn btn-secondary mt-3 w-full" onClick={onClose}>
        {s.stopScan}
      </button>
    </div>
  );
}
