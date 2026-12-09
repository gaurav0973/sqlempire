import { Star } from "./icons";

export function Stars({ count, size = 14, className = "" }: { count: number; size?: number; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-0.5 ${className}`} role="img" aria-label={`${count} of 3 stars`}>
      {[0, 1, 2].map((i) => (
        <Star key={i} size={size} filled={i < count} className={i < count ? "text-gold" : "text-line-strong"} />
      ))}
    </span>
  );
}
