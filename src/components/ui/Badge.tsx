import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

type BadgeTone = 'neutral' | 'mint' | 'signal' | 'gold' | 'ink';

const tones: Record<BadgeTone, string> = {
  neutral: 'border-line bg-surface-2 text-muted',
  mint: 'border-primary/30 bg-primary/10 text-primary',
  signal: 'border-signal/30 bg-signal/10 text-signal',
  gold: 'border-gold/35 bg-gold/10 text-gold',
  ink: 'border-ink/15 bg-ink/8 text-ink',
};

export function Badge({
  children,
  tone = 'neutral',
  className,
}: {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold leading-none',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
