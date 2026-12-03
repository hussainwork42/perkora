import { LuChevronLeft } from 'react-icons/lu';

/**
 * In-app back button. Installed on the home screen, Perkora has no browser bar, so every page
 * that isn't a starting point gets one. Goes back in history when the previous page was ours,
 * otherwise to a sensible parent page. With `direct`, it always goes to that page (used where the
 * way back must be the same every time, like a café card back to the customer's cafés).
 */
export default function BackButton({ fallback, label, tone = 'plain', direct = false }: { fallback: string; label: string; tone?: 'plain' | 'onColour'; direct?: boolean }) {
  return (
    <a
      href={fallback}
      onClick={(e: any) => {
        if (direct) return;
        try {
          const ref = document.referrer ? new URL(document.referrer) : null;
          if (ref && ref.origin === location.origin && ref.href !== location.href && history.length > 1) {
            e.preventDefault();
            history.back();
          }
        } catch {
          /* use the link */
        }
      }}
      className={
        tone === 'onColour'
          ? 'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-black/20 text-white backdrop-blur hover:bg-black/30'
          : 'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink hover:bg-sand'
      }
      aria-label={label}
      title={label}
    >
      <LuChevronLeft className="h-6 w-6" aria-hidden="true" />
    </a>
  );
}
