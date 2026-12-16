import React from 'react';
import { Loader2, X } from 'lucide-react';

export function Card({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-2xl border border-[#EEDCE3] bg-white p-5 shadow-[0_1px_3px_rgba(25,35,28,0.04)] ${className}`}
    >
      {children}
    </div>
  );
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  className = '',
  disabled,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}) {
  const base =
    'inline-flex items-center justify-center gap-2 font-medium rounded-xl transition-colors focus:outline-none focus:ring-2 focus:ring-[#BE4B76]/30 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';
  const variants = {
    primary: 'bg-[#BE4B76] text-white hover:bg-[#a33b62]',
    secondary: 'bg-[#FBEAF0] text-[#7C2748] hover:bg-[#F5D8E3]',
    outline:
      'border border-[#E9D2DB] bg-white text-[#49343E] hover:bg-[#FAF0F4]',
    ghost: 'text-[#6E5260] hover:bg-[#F9EDF1] hover:text-[#291A21]',
    danger: 'bg-red-50 text-red-700 hover:bg-red-100 border border-red-200',
  };
  const sizes = {
    sm: 'px-3 py-1.5 text-xs',
    md: 'px-4 py-2 text-sm',
    lg: 'px-5 py-2.5 text-sm',
  };
  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}

export function Input({
  label,
  error,
  hint,
  className = '',
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & {
  label?: string;
  error?: string;
  hint?: string;
}) {
  return (
    <label className="block space-y-1.5">
      {label && (
        <span className="block text-xs font-semibold uppercase tracking-wide text-[#6E5260]">
          {label}
        </span>
      )}
      <input
        {...props}
        className={`w-full rounded-xl border border-[#E9D2DB] bg-white px-3.5 py-2 text-sm text-[#291A21] placeholder:text-[#AE929E] focus:border-[#BE4B76] focus:outline-none focus:ring-2 focus:ring-[#BE4B76]/15 ${className}`}
      />
      {hint && !error && <span className="block text-xs text-[#967986]">{hint}</span>}
      {error && <span className="block text-xs text-red-600">{error}</span>}
    </label>
  );
}

export function Select({
  label,
  children,
  className = '',
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & {
  label?: string;
}) {
  return (
    <label className="block space-y-1.5">
      {label && (
        <span className="block text-xs font-semibold uppercase tracking-wide text-[#6E5260]">
          {label}
        </span>
      )}
      <select
        {...props}
        className={`w-full rounded-xl border border-[#E9D2DB] bg-white px-3.5 py-2 text-sm text-[#291A21] focus:border-[#BE4B76] focus:outline-none focus:ring-2 focus:ring-[#BE4B76]/15 ${className}`}
      >
        {children}
      </select>
    </label>
  );
}

export function Textarea({
  label,
  className = '',
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label?: string;
}) {
  return (
    <label className="block space-y-1.5">
      {label && (
        <span className="block text-xs font-semibold uppercase tracking-wide text-[#6E5260]">
          {label}
        </span>
      )}
      <textarea
        {...props}
        className={`w-full rounded-xl border border-[#E9D2DB] bg-white px-3.5 py-2 text-sm text-[#291A21] placeholder:text-[#AE929E] focus:border-[#BE4B76] focus:outline-none focus:ring-2 focus:ring-[#BE4B76]/15 ${className}`}
      />
    </label>
  );
}

export function Badge({
  children,
  tone = 'neutral',
}: {
  children: React.ReactNode;
  tone?: 'neutral' | 'sage' | 'amber' | 'blue' | 'red';
}) {
  const styles = {
    neutral: 'bg-[#F9EDF1] text-[#5E4450]',
    sage: 'bg-[#FBEAF0] text-[#7C2748]',
    amber: 'bg-amber-50 text-amber-800 border border-amber-200/70',
    blue: 'bg-sky-50 text-sky-800 border border-sky-200/70',
    red: 'bg-red-50 text-red-700 border border-red-200/70',
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${styles[tone]}`}
    >
      {children}
    </span>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  maxWidth = 'max-w-lg',
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidth?: string;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`w-full ${maxWidth} max-h-[90vh] flex flex-col rounded-2xl border border-[#EEDCE3] bg-white shadow-2xl overflow-hidden`}
      >
        <div className="flex items-start justify-between border-b border-[#EEDCE3] px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-[#291A21]">{title}</h2>
            {subtitle && (
              <p className="mt-0.5 text-xs text-[#7D5E6D]">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#7D5E6D] hover:bg-[#F9EDF1] hover:text-[#291A21]"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  );
}

export function ProgressBar({
  value,
  max,
  color = '#BE4B76',
  height = 'h-2',
}: {
  value: number;
  max: number;
  color?: string;
  height?: string;
}) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div className={`w-full overflow-hidden rounded-full bg-[#F6E9EE] ${height}`}>
      <div
        className="h-full rounded-full transition-all duration-500"
        style={{ width: `${pct}%`, backgroundColor: color }}
      />
    </div>
  );
}

export function ProgressRing({
  value,
  max,
  size = 112,
  strokeWidth = 9,
  color = '#BE4B76',
  centerLabel,
  centerSub,
}: {
  value: number;
  max: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  centerLabel: string;
  centerSub?: string;
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  const offset = circumference * (1 - ratio);

  return (
    <div
      className="relative inline-flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#F6E9EE"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-500"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2">
        <span className="text-base font-bold text-[#291A21] tabular-nums leading-tight">
          {centerLabel}
        </span>
        {centerSub && (
          <span className="text-[11px] text-[#7D5E6D] leading-tight mt-0.5">
            {centerSub}
          </span>
        )}
      </div>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#E8CDD7] bg-[#FFF9FB] px-6 py-10 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FBEAF0] text-[#BE4B76]">
        {icon}
      </div>
      <h3 className="text-base font-semibold text-[#291A21]">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-[#7D5E6D] leading-relaxed">
        {description}
      </p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function PageLoader({ label = 'Loading...' }: { label?: string }) {
  return (
    <div className="flex min-h-[300px] flex-col items-center justify-center gap-3 text-[#7D5E6D]">
      <Loader2 className="h-7 w-7 animate-spin text-[#BE4B76]" />
      <p className="text-sm font-medium">{label}</p>
    </div>
  );
}
