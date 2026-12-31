"use client";

import { Activity, BriefcaseBusiness, ClipboardList, FileText, LayoutDashboard, Radar, Settings, SlidersHorizontal, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { navLabels, type Locale } from "@/lib/i18n-shared";

const pages = [
  { href: "/dashboard", icon: LayoutDashboard },
  { href: "/lowongan", icon: BriefcaseBusiness },
  { href: "/sumber", icon: Radar },
  { href: "/lamaran", icon: ClipboardList },
  { href: "/profil", icon: UserRound },
  { href: "/cv", icon: FileText },
  { href: "/preferensi", icon: SlidersHorizontal },
  { href: "/logs", icon: Activity },
  { href: "/pengaturan", icon: Settings },
];

export function WorkspaceNav({ locale = "id" }: { locale?: Locale }) {
  const pathname = usePathname();
  const labels = navLabels[locale];
  return <nav className="workspace-nav" aria-label="Workspace navigation">{pages.map(({ href, icon: Icon }) => {
    const isCurrent = pathname === href || pathname.startsWith(`${href}/`) || (href === "/profil" && pathname === "/onboarding");
    return <Link key={href} href={href} aria-current={isCurrent ? "page" : undefined}><Icon size={19} aria-hidden="true" />{labels[href] ?? href}</Link>;
  })}</nav>;
}
