import Link from "next/link";

export function Brand({ href = "/" }: { href?: string }) {
  return (
    <Link className="brand" href={href} aria-label="Scoutly, beranda">
      <span className="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 64 64" width="28" height="28" fill="none">
          <rect width="64" height="64" rx="16" fill="#1C1917" />
          <path d="M18 44L32 16L46 44L32 37L18 44Z" fill="#E85D3F" />
          <path d="M32 16L46 44L32 37V16Z" fill="#F97352" />
          <circle cx="32" cy="46.5" r="3" fill="#FAF8F5" />
        </svg>
      </span>
      <span>Scout<span className="brand-accent">ly</span></span>
    </Link>
  );
}
