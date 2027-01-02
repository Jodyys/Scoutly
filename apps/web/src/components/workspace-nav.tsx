"use client";

import { useState } from "react";
import { Activity, BriefcaseBusiness, ClipboardList, FileText, LayoutDashboard, Plus, Radar, Settings, SlidersHorizontal, UserRound } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { navLabels, type Locale } from "@/lib/i18n-shared";

const navGroups = [
  {
    id: "core",
    label: { id: "Utama", en: "Workspace" },
    items: [
      { href: "/dashboard", icon: LayoutDashboard },
      { href: "/lowongan", icon: BriefcaseBusiness },
      { href: "/lamaran", icon: ClipboardList },
    ],
  },
  {
    id: "candidate",
    label: { id: "Kandidat", en: "Candidate" },
    items: [
      { href: "/profil", icon: UserRound },
      { href: "/cv", icon: FileText },
      { href: "/preferensi", icon: SlidersHorizontal },
    ],
  },
  {
    id: "system",
    label: { id: "Sistem", en: "System" },
    items: [
      { href: "/sumber", icon: Radar },
      { href: "/logs", icon: Activity },
      { href: "/pengaturan", icon: Settings },
    ],
  },
];

export function WorkspaceNav({ locale = "id" }: { locale?: Locale }) {
  const pathname = usePathname();
  const labels = navLabels[locale];
  return (
    <nav className="workspace-nav" aria-label="Workspace navigation">
      {navGroups.map((group) => (
        <div key={group.id} className="workspace-nav-group">
          <span className="workspace-nav-group-label">{group.label[locale]}</span>
          <div className="workspace-nav-items">
            {group.items.map(({ href, icon: Icon }) => {
              const isCurrent =
                pathname === href ||
                pathname.startsWith(`${href}/`) ||
                (href === "/profil" && pathname === "/onboarding");
              return (
                <Link key={href} href={href} aria-current={isCurrent ? "page" : undefined} className="nav-link-motion">
                  {isCurrent && (
                    <motion.span
                      layoutId="sidebar-active-pill"
                      className="nav-active-pill"
                      transition={{ type: "spring", stiffness: 420, damping: 32 }}
                      aria-hidden="true"
                    />
                  )}
                  <Icon size={16} strokeWidth={1.9} aria-hidden="true" className="nav-link-content" />
                  <span className="nav-link-content">{labels[href] ?? href}</span>
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );
}

export function WorkspaceHeaderTitle({ locale = "id" }: { locale?: Locale }) {
  const pathname = usePathname();
  const labels = navLabels[locale];
  const matched = navGroups
    .flatMap((g) => g.items)
    .find(
      ({ href }) =>
        pathname === href ||
        pathname.startsWith(`${href}/`) ||
        (href === "/profil" && pathname === "/onboarding"),
    );
  const title = matched ? labels[matched.href] : locale === "en" ? "Workspace" : "Ruang Kerja";
  return (
    <div className="workspace-breadcrumb">
      <span className="workspace-breadcrumb-root">Scoutly</span>
      <span className="workspace-breadcrumb-sep" aria-hidden="true">/</span>
      <span className="workspace-breadcrumb-current">{title}</span>
    </div>
  );
}

export function MobileMenuDrawer({ locale = "id" }: { locale?: Locale }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const labels = navLabels[locale];
  const links = [
    { href: "/sumber", icon: Radar },
    { href: "/cv", icon: FileText },
    { href: "/preferensi", icon: SlidersHorizontal },
    { href: "/logs", icon: Activity },
    { href: "/pengaturan", icon: Settings },
  ];

  return (
    <div className="mobile-menu-details">
      <button
        type="button"
        className="mobile-menu-btn"
        aria-label={locale === "en" ? "Open menu" : "Buka menu"}
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        <SlidersHorizontal size={17} strokeWidth={2} aria-hidden="true" />
      </button>
      {open && (
        <>
          <div className="mobile-menu-backdrop" onClick={() => setOpen(false)} aria-hidden="true" />
          <div className="mobile-menu-popover" role="menu">
            {links.map(({ href, icon: Icon }) => {
              const active = pathname === href || pathname.startsWith(`${href}/`);
              return (
                <Link
                  key={href}
                  href={href}
                  role="menuitem"
                  className={`mobile-menu-item${active ? " active" : ""}`}
                  onClick={() => setOpen(false)}
                >
                  <span className="mobile-menu-icon" aria-hidden="true">
                    <Icon size={15} strokeWidth={2} />
                  </span>
                  <span>{labels[href] ?? href}</span>
                </Link>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

export function MobileBottomNav({ locale = "id" }: { locale?: Locale }) {
  const pathname = usePathname();
  const labels = navLabels[locale];
  const isCurrent = (href: string) =>
    pathname === href ||
    pathname.startsWith(`${href}/`) ||
    (href === "/profil" && pathname === "/onboarding");

  return (
    <nav className="mobile-bottom-nav" aria-label={locale === "en" ? "Mobile navigation" : "Navigasi mobile"}>
      <Link href="/dashboard" aria-current={isCurrent("/dashboard") ? "page" : undefined}>
        <LayoutDashboard size={20} strokeWidth={1.9} aria-hidden="true" />
        <span>{locale === "en" ? "Home" : "Beranda"}</span>
      </Link>
      <Link href="/lowongan" aria-current={isCurrent("/lowongan") ? "page" : undefined}>
        <BriefcaseBusiness size={20} strokeWidth={1.9} aria-hidden="true" />
        <span>{labels["/lowongan"] ?? "Lowongan"}</span>
      </Link>
      <motion.div whileHover={{ scale: 1.07 }} whileTap={{ scale: 0.91 }} transition={{ type: "spring", stiffness: 500, damping: 24 }} style={{ justifySelf: "center" }}>
        <Link href="/lowongan/tambah" className="mobile-fab" aria-label={locale === "en" ? "Add Job" : "Tambah Lowongan"}>
          <Plus size={24} strokeWidth={2.4} aria-hidden="true" />
        </Link>
      </motion.div>
      <Link href="/lamaran" aria-current={isCurrent("/lamaran") ? "page" : undefined}>
        <ClipboardList size={20} strokeWidth={1.9} aria-hidden="true" />
        <span>{labels["/lamaran"] ?? "Lamaran"}</span>
      </Link>
      <Link href="/profil" aria-current={isCurrent("/profil") ? "page" : undefined}>
        <UserRound size={20} strokeWidth={1.9} aria-hidden="true" />
        <span>{labels["/profil"] ?? "Profil"}</span>
      </Link>
    </nav>
  );
}

