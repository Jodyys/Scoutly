import Link from "next/link";
import { Brand } from "@/components/brand";
import { LocaleToggle } from "@/components/locale-toggle";
import { WorkspaceNav } from "@/components/workspace-nav";
import { requireUser } from "@/lib/auth";
import { getLocale } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export default async function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  const [{ user }, locale] = await Promise.all([requireUser(), getLocale()]);
  const email = user.email ?? "";
  const avatar = email.slice(0, 1).toUpperCase() || "S";

  return <div className="workspace-shell">
    <aside className="workspace-sidebar"><Brand href="/dashboard" /><WorkspaceNav locale={locale} /></aside>
    <div className="workspace-pane">
      <header className="workspace-header">
        <span className="workspace-label">{locale === "en" ? "Scoutly Workspace" : "Ruang Kerja Scoutly"}</span>
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
          <LocaleToggle locale={locale} />
          <Link href="/pengaturan" className="account-link" aria-label={locale === "en" ? "Account settings" : "Pengaturan akun"}><span className="account-avatar" aria-hidden="true">{avatar}</span><span className="account-email">{email || "Scoutly"}</span></Link>
        </div>
      </header>
      <main className="workspace-main" id="utama">{children}</main>
    </div>
  </div>;
}
