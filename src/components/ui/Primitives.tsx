import type { ReactNode } from 'react';
import { Check, Minus, X } from 'lucide-react';
import type { AppLanguage, TrackStatus } from '../../types/models';
import { getT } from '../../i18n/translations';

export function Panel({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`bg-surface border border-line rounded-xl p-5 sm:p-6 ${className}`}>
      {children}
    </div>
  );
}

export function SectionTitle({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="space-y-1 min-w-0">
        <h1 className="text-2xl font-semibold text-ink tracking-tight">{title}</h1>
        {subtitle && <p className="text-sm text-ink-secondary leading-relaxed">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0 flex items-center gap-2">{action}</div>}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="border border-dashed border-line-strong rounded-xl py-10 px-6 text-center space-y-3 bg-surface-muted/40">
      <h3 className="text-base font-semibold text-ink">{title}</h3>
      <p className="text-sm text-ink-secondary max-w-md mx-auto leading-relaxed">{description}</p>
      {actionLabel && onAction && (
        <div className="pt-1">
          <button
            type="button"
            onClick={onAction}
            className="px-4 py-2 text-sm font-medium bg-accent text-accent-ink rounded-lg hover:bg-accent-hover transition-colors cursor-pointer whitespace-nowrap"
          >
            {actionLabel}
          </button>
        </div>
      )}
    </div>
  );
}

export function ProgressBar({
  value,
  color = 'var(--accent-primary)',
  height = 'h-2',
}: {
  value: number;
  color?: string;
  height?: string;
}) {
  const safe = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div
      className={`w-full ${height} rounded-full bg-surface-muted overflow-hidden`}
      role="progressbar"
      aria-valuenow={safe}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className="h-full rounded-full transition-all duration-300"
        style={{ width: `${safe}%`, backgroundColor: color }}
      />
    </div>
  );
}

export function StatusToggle3State({
  value,
  onChange,
  lang,
  label,
}: {
  value: TrackStatus;
  onChange: (next: TrackStatus) => void;
  lang: AppLanguage;
  label?: string;
}) {
  const t = getT(lang);
  const options: Array<{ id: TrackStatus; text: string; icon: ReactNode; activeClass: string }> = [
    {
      id: 'completed',
      text: t.completed,
      icon: <Check className="w-3.5 h-3.5" aria-hidden="true" />,
      activeClass: 'bg-[var(--status-done)] text-white',
    },
    {
      id: 'not_completed',
      text: t.notCompleted,
      icon: <X className="w-3.5 h-3.5" aria-hidden="true" />,
      activeClass: 'bg-[var(--status-missed)] text-white',
    },
    {
      id: 'untracked',
      text: t.untracked,
      icon: <Minus className="w-3.5 h-3.5" aria-hidden="true" />,
      activeClass: 'bg-surface text-ink border border-line-strong',
    },
  ];

  return (
    <div
      role="group"
      aria-label={label || 'Status'}
      className="inline-flex items-center gap-1 p-1 rounded-lg bg-surface-muted shrink-0"
    >
      {options.map((opt) => {
        const active = value === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            aria-pressed={active}
            title={opt.text}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap min-h-[32px] ${
              active ? opt.activeClass : 'text-ink-secondary hover:text-ink'
            }`}
          >
            {opt.icon}
            <span className="hidden sm:inline">{opt.text}</span>
          </button>
        );
      })}
    </div>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
  maxWidth = 'max-w-xl',
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 overflow-y-auto"
    >
      <div className={`w-full ${maxWidth} bg-surface border border-line rounded-xl my-auto max-h-[90vh] flex flex-col`}>
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-line shrink-0">
          <h2 className="text-lg font-semibold text-ink">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-2 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-muted transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function Field({
  label,
  children,
  htmlFor,
}: {
  label: string;
  children: ReactNode;
  htmlFor?: string;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-xs font-medium text-ink-secondary">
        {label}
      </label>
      {children}
    </div>
  );
}

export const inputClass =
  'w-full px-3.5 py-2.5 text-sm rounded-lg bg-canvas border border-line text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent transition-colors';

export const buttonPrimaryClass =
  'inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg bg-accent text-accent-ink hover:bg-accent-hover transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed';

export const buttonSecondaryClass =
  'inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg border border-line bg-surface text-ink hover:bg-surface-muted transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50';
