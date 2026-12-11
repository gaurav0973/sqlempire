/**
 * The SQL Empire mark: table rows with one picked out and an arrow after it, the same picture the canvas
 * draws. It takes its colour from the text around it, with the cream highlight on the picked row, so it
 * works on both themes. The standalone version (with its own dark background) is app/icon.svg.
 */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" focusable="false" className={className}>
      <rect
        x="1"
        y="1"
        width="62"
        height="62"
        rx="14"
        stroke="currentColor"
        strokeOpacity=".25"
        strokeWidth="2"
      />
      <rect x="13" y="15" width="30" height="8" rx="4" fill="currentColor" fillOpacity=".35" />
      <rect x="13" y="28" width="34" height="8" rx="4" fill="var(--highlight)" />
      <rect x="13" y="41" width="22" height="8" rx="4" fill="currentColor" fillOpacity=".35" />
      <path
        d="M51 27.5 56 32l-5 4.5"
        stroke="var(--highlight)"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
