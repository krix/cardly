export function BrandMark({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      aria-hidden="true"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect x="1" y="1" width="38" height="38" rx="11" fill="currentColor" />
      <g transform="rotate(-7 20 20)">
        <rect x="11" y="7" width="18" height="25" rx="2.5" fill="var(--app-canvas)" />
        <rect x="14" y="10" width="7" height="2" rx="1" fill="var(--app-gold)" />
        <path
          d="M14 25.5L17 22.7L19.2 24.4L23.4 18.8L26 21.2"
          stroke="var(--app-primary)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="24.6" cy="15.4" r="1.5" fill="var(--app-mint)" />
      </g>
    </svg>
  );
}
