import Link from 'next/link';
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react';
import { Check, X, type LucideIcon } from 'lucide-react';
import { initials } from '@/lib/format';

// Presentational building blocks. No hooks here, so server components can use them too.

export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ');

// ── Buttons ───────────────────────────────────────────────────────────────────

export type ButtonKind = 'main' | 'line' | 'soft' | 'bad' | 'inverse';

const BUTTON_KIND: Record<ButtonKind, string> = {
  main: 'border-action bg-action text-action-fg hover:bg-action/90',
  line: 'border-control bg-surface text-ink hover:bg-sunk',
  soft: 'border-accent-soft bg-accent-soft text-accent hover:border-accent',
  bad: 'border-bad bg-surface text-bad hover:bg-bad-soft',
  inverse: 'border-white bg-white text-[#0B4F49] hover:bg-white/90',
};

/** Disabled buttons keep a readable label: muted text on the sunk surface. */
export const buttonClass = (kind: ButtonKind = 'main', className?: string) => cx('inline-flex min-h-[46px] items-center justify-center gap-2 rounded-control border px-[18px] text-[15px] font-semibold transition-colors disabled:border-line disabled:bg-sunk disabled:text-mute', BUTTON_KIND[kind], className);

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  kind?: ButtonKind;
  icon?: LucideIcon;
}

export function Button({ kind, icon: Icon, className, children, type = 'button', ...rest }: ButtonProps) {
  return (
    <button type={type} className={buttonClass(kind, className)} {...rest}>
      {Icon && <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />}
      {children}
    </button>
  );
}

export function ButtonLink({ href, kind, icon: Icon, className, children }: { href: string; kind?: ButtonKind; icon?: LucideIcon; className?: string; children: ReactNode }) {
  const inner = (
    <>
      {Icon && <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />}
      {children}
    </>
  );
  if (/^(https?:|mailto:)/.test(href)) {
    return (
      <a href={href} className={buttonClass(kind, className)}>
        {inner}
      </a>
    );
  }
  return (
    <Link href={href} className={buttonClass(kind, className)}>
      {inner}
    </Link>
  );
}

export function IconButton({ icon: Icon, label, className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { icon: LucideIcon; label: string }) {
  return (
    <button type="button" aria-label={label} title={label} className={cx('inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-control text-mute transition-colors hover:bg-sunk hover:text-ink disabled:opacity-50', className)} {...rest}>
      <Icon className="h-5 w-5" aria-hidden="true" />
    </button>
  );
}

export const textLinkClass = 'font-semibold text-accent underline-offset-4 hover:underline';

// ── Surfaces ──────────────────────────────────────────────────────────────────

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cx('rounded-card border border-line bg-surface p-5 sm:p-6', className)}>{children}</section>;
}

/** The drop card: two tiles stepping up behind the top-right corner, like the logo. */
export function StackCard({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className="relative pt-[30px] text-ink">
      <div aria-hidden="true" className="absolute right-[26px] top-0 h-20 w-[26%] rounded-[14px] bg-tile-c" />
      <div aria-hidden="true" className="absolute right-[16%] top-[14px] h-20 w-[32%] rounded-[14px] bg-tile-b" />
      <div className={cx('relative rounded-card border border-line bg-surface p-[18px] sm:p-7', className)}>{children}</div>
    </div>
  );
}

export function Tag({ children, icon: Icon, tone = 'plain' }: { children: ReactNode; icon?: LucideIcon; tone?: 'plain' | 'accent' | 'hot' }) {
  const tones = { plain: 'bg-sunk text-mute', accent: 'bg-accent-soft text-accent', hot: 'bg-hot-soft text-hot' };
  return (
    <span className={cx('inline-flex items-center gap-1.5 rounded-tag px-2.5 py-1 text-[13px] font-semibold', tones[tone])}>
      {Icon && <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
      {children}
    </span>
  );
}

export function CountBadge({ count, label }: { count?: number; label: string }) {
  if (!count) return null;
  return (
    <span className="inline-flex h-[22px] min-w-[22px] items-center justify-center rounded-tag bg-hot-soft px-1.5 text-[13px] font-bold text-hot">
      <span aria-hidden="true">{count > 9 ? '9+' : count}</span>
      <span className="sr-only">{label}</span>
    </span>
  );
}

export function Avatar({ name, src, className, tone = 'plain' }: { name: string | null | undefined; src?: string | null; className?: string; tone?: 'plain' | 'action' | 'surface' }) {
  const size = className ?? 'h-10 w-10 rounded-[11px] text-sm';
  if (src) return <img src={src} alt="" className={cx('shrink-0 object-cover', size)} />;
  const tones = { plain: 'bg-sunk text-ink', action: 'bg-action text-action-fg', surface: 'border border-line bg-surface text-ink' };
  return (
    <span aria-hidden="true" className={cx('inline-flex shrink-0 items-center justify-center font-display font-bold', tones[tone], size)}>
      {initials(name)}
    </span>
  );
}

/** Small tile holding an icon, used for results and list rows. */
export function IconTile({ icon: Icon, tone = 'plain', label, className }: { icon: LucideIcon; tone?: 'plain' | 'accent' | 'bad' | 'hot' | 'tile-b' | 'tile-c' | 'action'; label?: string; className?: string }) {
  const tones = { plain: 'bg-sunk text-mute', accent: 'bg-accent-soft text-accent', bad: 'bg-bad-soft text-bad', hot: 'bg-hot-soft text-hot', 'tile-b': 'bg-tile-b text-tile-ink', 'tile-c': 'bg-tile-c text-tile-ink', action: 'bg-action text-action-fg' };
  return (
    <span role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} className={cx('inline-flex shrink-0 items-center justify-center', tones[tone], className ?? 'h-9 w-9 rounded-control [&>svg]:h-[18px] [&>svg]:w-[18px]')}>
      <Icon aria-hidden="true" />
    </span>
  );
}

// ── Page furniture ────────────────────────────────────────────────────────────

/** Content column of a signed-in screen. */
export function Page({ children, className = 'max-w-[1040px]' }: { children: ReactNode; className?: string }) {
  return <div className={cx('mx-auto flex w-full flex-col gap-6 px-4 pb-14 pt-6 sm:px-6 lg:gap-7 lg:px-12 lg:pt-9', className)}>{children}</div>;
}

export function PageHeader({ title, sub, right }: { title: ReactNode; sub?: ReactNode; right?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex max-w-[620px] flex-col gap-1.5">
        <h1 className="text-balance font-display text-[28px] font-bold leading-[1.1] tracking-[-0.01em] sm:text-4xl">{title}</h1>
        {sub && <p className="text-pretty text-base text-mute">{sub}</p>}
      </div>
      {right}
    </header>
  );
}

export function H2({ children, className, id }: { children: ReactNode; className?: string; id?: string }) {
  return (
    <h2 id={id} className={cx('font-display font-semibold leading-tight', className ?? 'text-[22px]')}>
      {children}
    </h2>
  );
}

export function EmptyState({ icon: Icon, title, body, action }: { icon?: LucideIcon; title: ReactNode; body?: ReactNode; action?: ReactNode }) {
  return (
    <Card className="flex flex-col items-center gap-2 !py-14 text-center">
      {Icon && <Icon className="mb-1 h-9 w-9 text-accent" aria-hidden="true" />}
      <H2>{title}</H2>
      {body && <p className="max-w-[46ch] text-mute">{body}</p>}
      {action && <div className="mt-3 flex flex-wrap justify-center gap-2.5">{action}</div>}
    </Card>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-busy="true" className={cx('animate-pulse rounded-card bg-sunk', className)} />;
}

// ── Forms ─────────────────────────────────────────────────────────────────────

export const inputClass = 'h-12 w-full min-w-0 rounded-control border border-control bg-surface px-3.5 text-base text-ink placeholder:text-mute read-only:bg-sunk disabled:bg-sunk disabled:text-mute';

export function Field({ id, label, help, className, ...input }: InputHTMLAttributes<HTMLInputElement> & { id: string; label: string; help?: ReactNode }) {
  return (
    <div className={cx('flex min-w-0 flex-col gap-1.5', className)}>
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      <input id={id} className={inputClass} aria-describedby={help ? `${id}-help` : undefined} {...input} />
      {help && (
        <span id={`${id}-help`} className="text-[13px] leading-snug text-mute">
          {help}
        </span>
      )}
    </div>
  );
}

/** A small set of mutually exclusive views or filters. */
export function Segmented<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (value: T) => void; options: { value: T; label: ReactNode }[] }) {
  return (
    <div role="group" aria-label={label} className="flex max-w-full flex-wrap gap-1 rounded-option bg-sunk p-1">
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)} className={cx('min-h-11 whitespace-nowrap rounded-[9px] px-3.5 text-[15px] font-semibold transition-colors sm:px-4', o.value === value ? 'bg-surface text-ink' : 'text-mute hover:text-ink')}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

// ── Quiz options ──────────────────────────────────────────────────────────────

export type OptionState = 'idle' | 'selected' | 'correct' | 'wrong' | 'dim';

const OPTION_STATE: Record<OptionState, string> = {
  idle: 'border-line bg-surface text-ink enabled:hover:border-control',
  selected: 'border-ink bg-surface text-ink',
  correct: 'border-accent bg-accent-soft text-ink',
  wrong: 'border-bad bg-bad-soft text-ink',
  dim: 'border-line bg-surface text-mute',
};

/** Answer option. Correct and wrong carry an icon and words, never colour alone. */
export function OptionButton({ index, state, correctLabel, wrongLabel, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { index: number; state: OptionState; correctLabel: string; wrongLabel: string }) {
  return (
    <button type="button" className={cx('flex min-h-[54px] w-full items-center gap-3.5 rounded-option border-2 px-3.5 py-2 text-left text-base font-semibold transition-colors', OPTION_STATE[state])} {...rest}>
      <span aria-hidden="true" className={cx('inline-flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-lg font-display text-[15px]', state === 'selected' ? 'bg-ink text-surface' : 'bg-sunk text-ink')}>
        {String.fromCharCode(65 + index)}
      </span>
      <span className="min-w-0 flex-1 break-words">{children}</span>
      {state === 'correct' && (
        <span className="inline-flex shrink-0 items-center gap-1.5 text-sm text-accent">
          <Check className="h-5 w-5" aria-hidden="true" />
          {correctLabel}
        </span>
      )}
      {state === 'wrong' && (
        <span className="inline-flex shrink-0 items-center gap-1.5 text-sm text-bad">
          <X className="h-5 w-5" aria-hidden="true" />
          {wrongLabel}
        </span>
      )}
    </button>
  );
}
