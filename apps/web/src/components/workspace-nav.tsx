"use client";

import { BriefcaseBusiness, ClipboardList, FileText, LayoutDashboard, Puzzle, Settings, SlidersHorizontal, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const pages = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/lowongan", label: "Job Inbox", icon: BriefcaseBusiness },
  { href: "/lamaran", label: "Tracker lamaran", icon: ClipboardList },
  { href: "/profil", label: "Profil saya", icon: UserRound },
  { href: "/cv", label: "CV Manager", icon: FileText },
  { href: "/preferensi", label: "Preferensi kerja", icon: SlidersHorizontal },
  { href: "/integrasi", label: "Integrasi", icon: Puzzle },
  { href: "/pengaturan", label: "Pengaturan", icon: Settings },
];

export function WorkspaceNav() {
  const pathname = usePathname();
  return <nav className="workspace-nav" aria-label="Navigasi ruang kerja">{pages.map(({ href, label, icon: Icon }) => {
    const isCurrent = pathname === href || pathname.startsWith(`${href}/`) || (href === "/profil" && pathname === "/onboarding");
    return <Link key={href} href={href} aria-current={isCurrent ? "page" : undefined}><Icon size={19} aria-hidden="true" />{label}</Link>;
  })}</nav>;
}
