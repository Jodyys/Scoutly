import { BriefcaseBusiness } from "lucide-react";
import Link from "next/link";

export function Brand({ href = "/" }: { href?: string }) {
  return (
    <Link className="brand" href={href} aria-label="AutoApply, beranda">
      <span className="brand-mark"><BriefcaseBusiness aria-hidden="true" size={20} strokeWidth={2.25} /></span>
      <span>Auto<span className="brand-accent">Apply</span></span>
    </Link>
  );
}
