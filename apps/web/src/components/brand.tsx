import { Radar } from "lucide-react";
import Link from "next/link";

export function Brand({ href = "/" }: { href?: string }) {
  return (
    <Link className="brand" href={href} aria-label="Scoutly, beranda">
      <span className="brand-mark"><Radar aria-hidden="true" size={20} strokeWidth={2.25} /></span>
      <span>Scout<span className="brand-accent">ly</span></span>
    </Link>
  );
}
