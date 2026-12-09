export function Logo({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <path d="M32 3 57 13v18c0 15-10.6 26.4-25 30C17.6 57.4 7 46 7 31V13z" fill="var(--primary)" />
      <path d="M32 9 51 16.5V31c0 11.8-8 21-19 24-11-3-19-12.2-19-24V16.5z" fill="none" stroke="var(--gold)" strokeWidth="2" />
      <ellipse cx="32" cy="23" rx="11" ry="4" fill="none" stroke="var(--gold)" strokeWidth="3" />
      <path d="M21 23v15c0 2.2 4.9 4 11 4s11-1.8 11-4V23" fill="none" stroke="var(--gold)" strokeWidth="3" />
      <path d="M21 30.5c0 2.2 4.9 4 11 4s11-1.8 11-4" fill="none" stroke="var(--gold)" strokeWidth="3" />
    </svg>
  );
}
