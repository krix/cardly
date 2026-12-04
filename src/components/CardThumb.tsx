import { ImageOff } from 'lucide-react';
import { useObjectUrl } from '@/hooks/useObjectUrl';
import { cn } from '@/lib/cn';
import { initials } from '@/lib/format';

export function CardThumb({
  blob,
  alt,
  player,
  className,
  eager = false,
}: {
  blob?: Blob;
  alt: string;
  player: string;
  className?: string;
  eager?: boolean;
}) {
  const url = useObjectUrl(blob);

  return (
    <div className={cn('relative overflow-hidden bg-surface-2', className)}>
      {url ? (
        <img
          src={url}
          alt={alt}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[linear-gradient(145deg,var(--app-surface-2),var(--app-surface))] text-muted">
          <span className="font-display text-3xl font-extrabold text-ink/35">{initials(player)}</span>
          <ImageOff className="h-5 w-5 opacity-60" aria-hidden="true" />
        </div>
      )}
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,transparent_62%,rgba(3,12,8,0.28))]" />
    </div>
  );
}
