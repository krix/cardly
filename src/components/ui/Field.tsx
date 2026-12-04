import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';
import { AlertCircle } from 'lucide-react';
import { cn } from '@/lib/cn';

export const inputClasses =
  'min-h-12 w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-base text-ink placeholder:text-muted/65 transition-colors hover:border-primary/40 focus:border-primary focus:outline-none disabled:opacity-60';

interface FieldProps {
  label: string;
  htmlFor?: string;
  hint?: string;
  error?: string;
  attention?: boolean;
  attentionLabel?: string;
  children: ReactNode;
  className?: string;
}

export function Field({
  label,
  htmlFor,
  hint,
  error,
  attention = false,
  attentionLabel = 'Bitte prüfen',
  children,
  className,
}: FieldProps) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <div className="flex min-h-5 items-center justify-between gap-2">
        <label htmlFor={htmlFor} className="text-sm font-bold text-ink">
          {label}
        </label>
        {attention ? (
          <span className="inline-flex items-center gap-1 text-[0.7rem] font-bold text-gold">
            <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
            {attentionLabel}
          </span>
        ) : null}
      </div>
      {children}
      {error ? (
        <p className="flex items-center gap-1 text-xs font-bold text-signal" role="alert">
          <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs leading-relaxed text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(inputClasses, className)} {...props} />;
}

export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn(inputClasses, 'appearance-none pr-9', className)} {...props}>
      {children}
    </select>
  );
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(inputClasses, 'min-h-28 resize-y', className)} {...props} />;
}
