import { Plus } from "lucide-react";
import Link from "next/link";
import { Brand } from "@/components/brand";
import { LocaleToggle } from "@/components/locale-toggle";
import { MotionShell } from "@/components/motion-shell";
import { MobileBottomNav, WorkspaceHeaderTitle, WorkspaceNav } from "@/components/workspace-nav";
import { requireUser } from "@/lib/auth";
import { getLocale } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export default async function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  const [{ user }, locale] = await Promise.all([requireUser(), getLocale()]);
  const email = user.email ?? "";
  const avatar = email.slice(0, 1).toUpperCase() || "S";

  return (
    <div className="workspace-shell">
      <aside className="workspace-sidebar">
        <div className="workspace-sidebar-top">
          <Brand href="/dashboard" />
          <div className="mobile-top-actions">
            <LocaleToggle locale={locale} />
            <Link href="/pengaturan" className="mobile-avatar-btn" aria-label={locale === "en" ? "Settings" : "Pengaturan"}>
              {avatar}
            </Link>
          </div>
        </div>
        <WorkspaceNav locale={locale} />
        <div className="workspace-sidebar-footer">
          <Link
            href="/pengaturan"
            className="account-link"
            aria-label={locale === "en" ? "Account settings" : "Pengaturan akun"}
          >
            <span className="account-avatar" aria-hidden="true">{avatar}</span>
            <span className="account-meta">
              <span className="account-email">{email || "Scoutly"}</span>
              <span className="account-sub">{locale === "en" ? "Account & Settings" : "Akun & Pengaturan"}</span>
            </span>
          </Link>
        </div>
      </aside>
      <div className="workspace-pane">
        <header className="workspace-header">
          <WorkspaceHeaderTitle locale={locale} />
          <div className="workspace-header-actions">
            <Link href="/lowongan/tambah" className="button button-primary button-small">
              <Plus size={14} aria-hidden="true" />
              <span>{locale === "en" ? "Add Job" : "Tambah Lowongan"}</span>
            </Link>
            <LocaleToggle locale={locale} />
          </div>
        </header>
        <main className="workspace-main" id="utama"><MotionShell>{children}</MotionShell></main>
      </div>
      <MobileBottomNav locale={locale} />
    </div>
  );
}

