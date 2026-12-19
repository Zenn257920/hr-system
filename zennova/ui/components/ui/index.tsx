'use client';

import { usePrefs } from '../Preferences';
import {
  useState,
  useId,
  useEffect,
  useRef,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
} from 'react';
import { initials } from '../../lib/format';
import type { AttendanceStatus, LeaveStatus } from '../../types';

/** Shared UI primitives — every page uses these instead of re-styling raw elements. */

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'accent' | 'ghost' | 'danger';
};

export function Button({ variant = 'primary', className = '', ...props }: ButtonProps) {
  const { t } = usePrefs();
  const styles = {
    primary: 'bg-primary text-white hover:bg-primary-dark',
    accent: 'bg-accent text-white hover:brightness-110',
    ghost: 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50',
    danger: 'bg-red-600 text-white hover:bg-red-700',
  }[variant];
  return (
    <button
      className={`inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-[9px] px-4 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${styles} ${className}`}
      {...props}
      children={typeof props.children === 'string' ? t(props.children) : props.children}
    />
  );
}

type InputProps = InputHTMLAttributes<HTMLInputElement> & { label: string };

export function Input({ label, id, className = '', ...props }: InputProps) {
  const { t } = usePrefs();
  const unique = useId();
  const inputId = id ?? unique;
  const [show, toggle] = useState(false);
  return (
    <div className="relative min-w-0">
      <label htmlFor={inputId} className="block text-sm font-medium text-slate-700">
        {t(label)}
        <input
          id={inputId}
          className={`mt-1 min-h-11 w-full rounded-[9px] border border-slate-200 bg-white px-3 py-2 text-base text-slate-900 placeholder:text-slate-400 ${className}`}
          {...props}
          onInvalid={(e) => {
            const field = e.currentTarget;
            if (document.documentElement.lang === 'my')
              field.setCustomValidity(
                t(
                  field.validity.valueMissing ? 'Please complete this field.' : 'Check this value.',
                ),
              );
            props.onInvalid?.(e);
          }}
          onInput={(e) => {
            e.currentTarget.setCustomValidity('');
            props.onInput?.(e);
          }}
          placeholder={props.placeholder ? t(props.placeholder) : undefined}
          type={show ? 'text' : props.type}
          style={props.type === 'password' ? { paddingRight: 68 } : props.style}
        />
      </label>
      {props.type === 'password' && (
        <button
          type="button"
          className="absolute right-2 bottom-0 min-h-11 px-1 text-sm text-primary"
          aria-pressed={show}
          onClick={() => toggle(!show)}
        >
          {t(show ? 'Hide' : 'Show')}
        </button>
      )}
    </div>
  );
}

export function Select({
  label,
  children,
  ...props
}: { label: string; children: ReactNode } & React.SelectHTMLAttributes<HTMLSelectElement>) {
  const { t } = usePrefs();
  return (
    <label className="block text-sm font-medium text-slate-700">
      {t(label)}
      <select
        className="mt-1 min-h-11 w-full rounded-[9px] border border-slate-200 bg-white px-3 py-2 text-base text-slate-900"
        {...props}
      >
        {children}
      </select>
    </label>
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-[14px] bg-white p-4 ring-1 ring-slate-200 sm:p-5 ${className}`}>
      {children}
    </section>
  );
}

const STATUS_STYLES: Record<AttendanceStatus | LeaveStatus, string> = {
  Cancelled: 'bg-slate-100 text-slate-600',
  Upcoming: 'bg-blue-50 text-blue-700',
  NotCheckedIn: 'bg-slate-100 text-slate-700',
  Present: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  Late: 'bg-amber-50 text-amber-700 ring-amber-200',
  Absent: 'bg-red-50 text-red-700 ring-red-200',
  OnLeave: 'bg-violet-50 text-violet-700 ring-violet-200',
  Pending: 'bg-amber-50 text-amber-700 ring-amber-200',
  Approved: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  Rejected: 'bg-red-50 text-red-700 ring-red-200',
};

export function StatusPill({ status }: { status: AttendanceStatus | LeaveStatus }) {
  const { t } = usePrefs();
  const label =
    status === 'OnLeave' ? 'On Leave' : status === 'NotCheckedIn' ? 'Not Checked In' : status;
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${STATUS_STYLES[status]}`}
    >
      {t(label)}
    </span>
  );
}

export function Avatar({ name }: { name: string }) {
  return (
    <span
      aria-hidden
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-50 text-sm font-bold text-primary"
    >
      {initials(name)}
    </span>
  );
}

export function Spinner() {
  const { t } = usePrefs();
  return (
    <div
      className="flex items-center justify-center py-16 rounded-xl bg-slate-100 animate-pulse"
      role="status"
      aria-label={t('Loading')}
    >
      <span className="h-8 w-8 animate-spin rounded-full border-4 border-blue-100 border-t-primary" />
    </div>
  );
}

export function EmptyState({ message }: { message: string }) {
  const { t } = usePrefs();
  const hint =
    message === t('No projects yet.')
      ? t('Create a project to start assigning tasks.')
      : message === t('No matching records.')
        ? t('Try another search or clear the filters.')
        : '';
  return (
    <div className="flex flex-col items-center gap-3 py-8 text-center text-sm text-slate-600">
      <svg
        aria-hidden
        width="28"
        height="28"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      >
        <rect x="4" y="4" width="16" height="17" rx="3" />
        <path d="M8 2v5m8-5v5M4 10h16M9 15h6" />
      </svg>
      <p className="font-medium">{t(message)}</p>
      {hint && <p className="text-xs">{hint}</p>}
    </div>
  );
}

export function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const { t } = usePrefs();
  const ref = useRef<HTMLDivElement>(null);
  // Keep latest onClose in a ref and run the focus effect ONCE on mount.
  // Callers pass inline onClose arrows, so depending on onClose re-ran this
  // effect on every parent re-render (the QR screen re-renders every second),
  // stealing focus back from inputs and closing the mobile keyboard.
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useEffect(() => {
    const prev = document.activeElement as HTMLElement;
    const firstField = ref.current?.querySelector<HTMLElement>('input,select,textarea');
    (firstField ?? ref.current?.querySelector<HTMLElement>('button'))?.focus();
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    addEventListener('keydown', h);
    return () => {
      removeEventListener('keydown', h);
      prev?.focus();
    };
  }, []);
  return (
    <div
      ref={ref}
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="text-slate-900 max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 shadow-xl sm:rounded-3xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('Close')}
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Right slide-over drawer (full-width sheet on mobile). Focus effect runs
 * once on mount — see Modal for why depending on onClose breaks inputs. */
export function Drawer({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const { t } = usePrefs();
  const ref = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useEffect(() => {
    const prev = document.activeElement as HTMLElement;
    ref.current?.querySelector<HTMLElement>('button')?.focus();
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    addEventListener('keydown', h);
    return () => {
      removeEventListener('keydown', h);
      prev?.focus();
    };
  }, []);
  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={title}>
      <button
        type="button"
        aria-label={t('Close')}
        onClick={onClose}
        tabIndex={-1}
        className="absolute inset-0 cursor-pointer bg-slate-900/50"
      />
      <div
        ref={ref}
        className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-white shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-slate-100 p-5">
          <h2 className="min-w-0 text-lg font-bold text-slate-900">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('Close')}
            className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  const { t } = usePrefs();
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{t(title)}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{t(subtitle)}</p>}
      </div>
      {action}
    </header>
  );
}
