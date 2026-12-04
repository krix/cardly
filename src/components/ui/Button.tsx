import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { LoaderCircle } from 'lucide-react';
import { cn } from '@/lib/cn';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

const variants: Record<ButtonVariant, string> = {
  primary:
    'bg-primary text-on-primary shadow-soft hover:brightness-[1.04] active:translate-y-px disabled:hover:brightness-100',
  secondary:
    'border border-line bg-surface text-ink hover:border-primary/60 hover:bg-surface-2 active:translate-y-px',
  ghost: 'text-ink hover:bg-surface-2 active:translate-y-px',
  danger:
    'bg-signal text-white hover:brightness-[1.04] active:translate-y-px dark:text-[#240b06]',
};

const sizes: Record<ButtonSize, string> = {
  sm: 'h-10 rounded-xl px-3 text-sm',
  md: 'h-12 rounded-2xl px-4 text-[0.95rem]',
  lg: 'h-14 rounded-2xl px-5 text-base',
  icon: 'h-11 w-11 rounded-xl p-0',
};

export function buttonClasses(
  variant: ButtonVariant = 'primary',
  size: ButtonSize = 'md',
  fullWidth = false,
  className = '',
): string {
  return cn(
    'inline-flex select-none items-center justify-center gap-2 font-bold tracking-[-0.01em] transition-[transform,filter,background-color,border-color,color] duration-150 disabled:pointer-events-none disabled:opacity-50',
    variants[variant],
    sizes[size],
    fullWidth && 'w-full',
    className,
  );
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  loading?: boolean;
  children?: ReactNode;
}

export function Button({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  loading = false,
  className,
  children,
  disabled,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClasses(variant, size, fullWidth, className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? <LoaderCircle className="h-5 w-5 animate-spin" aria-hidden="true" /> : null}
      {children}
    </button>
  );
}
