import { useEffect, useRef, useState } from 'react';
import { LuCheck, LuGift, LuPlus, LuQrCode, LuRotateCcw, LuScanLine, LuUndo2, LuZap } from 'react-icons/lu';

/**
 * A practice counter on the café preview: the owner taps Scan and sees a stamp land on a
 * customer's card in the café's colours, with Undo and Add one more, then gives the reward.
 * Nothing is sent to the server.
 */
interface Labels {
  customer: string;
  customerHint: string;
  scan: string;
  quick: string;
  scanning: string;
  stamped: string;
  progress: string;
  undo: string;
  oneMore: string;
  next: string;
  undone: string;
  full: string;
  rewardReady: string;
  redeem: string;
  given: string;
  givenBody: string;
  again: string;
  demoNote: string;
}

type Phase = 'idle' | 'scanning' | 'stamped' | 'reward' | 'given';

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m));

export default function CounterDemo({ primary, onPrimary, secondary, need, reward, labels: l }: { primary: string; onPrimary: string; secondary: string; need: number; reward: string; labels: Labels }) {
  const start = Math.max(1, need - 3);
  const [have, setHave] = useState(start);
  const [phase, setPhase] = useState<Phase>('idle');
  const [note, setNote] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const stamp = (n: number) => {
    const next = Math.min(need, n + 1);
    setHave(next);
    setPhase(next >= need ? 'reward' : 'stamped');
  };
  const scan = () => {
    setNote('');
    setPhase('scanning');
    timer.current = setTimeout(() => stamp(have), 750);
  };
  const undo = () => {
    setHave((h) => Math.max(0, h - 1));
    setPhase('idle');
    setNote(l.undone);
  };
  const reset = () => {
    setHave(start);
    setPhase('idle');
    setNote('');
  };

  const Bar = () => (
    <div className="mx-auto mt-4 max-w-[260px]">
      <div className="flex gap-1" aria-hidden="true">
        {Array.from({ length: need }, (_, i) => (
          <span key={i} className="h-2.5 flex-1 rounded-full transition-colors duration-300" style={{ background: i < have ? secondary : 'var(--color-beige)' }} />
        ))}
      </div>
      <p className="mt-1.5 text-[13.5px] text-muted-ink tnum">{fill(l.progress, { have, need })}</p>
    </div>
  );

  return (
    <div className="overflow-hidden rounded-[20px] border border-beige bg-paper shadow-card">
      <div className="flex items-center gap-2 border-b border-beige px-4 py-2.5 text-[12.5px] text-muted-ink">
        <span className="h-2.5 w-2.5 rounded-full" style={{ background: primary }} aria-hidden="true" />
        <span className="font-medium text-ink">Perkora</span>
        <span>·</span>
        <span className="inline-flex items-center gap-1">
          <LuZap className="h-3.5 w-3.5" aria-hidden="true" /> {l.quick}
        </span>
      </div>
      <div className="min-h-[340px] px-5 py-6 text-center" role="status" aria-live="polite">
        {phase === 'idle' && (
          <div className="animate-fade-in">
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-[18px] bg-sand text-espresso">
              <LuQrCode className="h-8 w-8" aria-hidden="true" />
            </span>
            <p className="mt-3 text-[15px] font-medium">{l.customerHint}</p>
            <Bar />
            <button type="button" className="btn btn-lg mt-6 w-full max-w-[280px] shadow-[var(--shadow-raised)]" style={{ background: primary, color: onPrimary }} onClick={scan}>
              <LuScanLine className="h-5 w-5" aria-hidden="true" /> {l.scan}
            </button>
            {note && <p className="mt-3 text-[13.5px] text-muted-ink">{note}</p>}
          </div>
        )}

        {phase === 'scanning' && (
          <div className="animate-fade-in">
            <div className="relative mx-auto aspect-square w-[180px] overflow-hidden rounded-[22px] bg-coffee">
              <div className="absolute inset-5 rounded-[14px] border-2 border-cream/80" aria-hidden="true" />
              <LuQrCode className="absolute left-1/2 top-1/2 h-16 w-16 -translate-x-1/2 -translate-y-1/2 text-cream/70" aria-hidden="true" />
              <span className="absolute inset-x-6 h-0.5 animate-scan-line rounded-full shadow-[0_0_12px_2px_rgb(255_255_255/0.6)]" style={{ background: secondary }} aria-hidden="true" />
            </div>
            <p className="mt-4 text-[15px] text-muted-ink">{l.scanning}</p>
          </div>
        )}

        {phase === 'stamped' && (
          <div className="animate-fade-in">
            <span className="mx-auto flex h-[72px] w-[72px] items-center justify-center rounded-full bg-success text-white animate-stamp-in">
              <LuCheck className="h-9 w-9" aria-hidden="true" />
            </span>
            <p className="mt-3 text-[15px] text-muted-ink">{l.customer}</p>
            <h3 className="text-[24px] font-semibold">{l.stamped}</h3>
            <Bar />
            <button type="button" className="btn btn-primary mt-5 w-full max-w-[280px]" onClick={() => setPhase('idle')}>
              {l.next}
            </button>
            <div className="mx-auto mt-2.5 grid w-full max-w-[280px] grid-cols-2 gap-2">
              <button type="button" className="btn btn-secondary" onClick={undo}>
                <LuUndo2 className="h-[18px] w-[18px] shrink-0" aria-hidden="true" /> {l.undo}
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => stamp(have)}>
                <LuPlus className="h-[18px] w-[18px] shrink-0" aria-hidden="true" /> {l.oneMore}
              </button>
            </div>
          </div>
        )}

        {phase === 'reward' && (
          <div className="animate-fade-in">
            <span className="mx-auto flex h-[72px] w-[72px] items-center justify-center rounded-full text-white animate-stamp-in" style={{ background: secondary }}>
              <LuGift className="h-9 w-9" aria-hidden="true" />
            </span>
            <p className="mt-3 text-[15px] text-muted-ink">
              {l.customer} · {l.full}
            </p>
            <h3 className="text-[22px] font-semibold leading-tight">{fill(l.rewardReady, { reward })}</h3>
            <Bar />
            <button type="button" className="btn btn-lg mt-5 w-full max-w-[280px]" style={{ background: primary, color: onPrimary }} onClick={() => setPhase('given')}>
              <LuGift className="h-5 w-5" aria-hidden="true" /> {l.redeem}
            </button>
          </div>
        )}

        {phase === 'given' && (
          <div className="animate-fade-in">
            <span className="mx-auto flex h-[72px] w-[72px] items-center justify-center rounded-full bg-success text-white animate-stamp-in">
              <LuCheck className="h-9 w-9" aria-hidden="true" />
            </span>
            <h3 className="mt-4 text-[24px] font-semibold">{l.given}</h3>
            <p className="mx-auto mt-1 max-w-[30ch] text-[14.5px] text-muted-ink">{l.givenBody}</p>
            <button type="button" className="btn btn-secondary mt-6" onClick={reset}>
              <LuRotateCcw className="h-4 w-4" aria-hidden="true" /> {l.again}
            </button>
          </div>
        )}
      </div>
      <p className="border-t border-beige px-4 py-2 text-center text-[12px] text-muted">{l.demoNote}</p>
    </div>
  );
}
