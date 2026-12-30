import Link from "next/link";
import { Brand } from "@/components/brand";
import { WorkspaceNav } from "@/components/workspace-nav";
import { requireUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireUser();
  const email = user.email ?? "";
  const avatar = email.slice(0, 1).toUpperCase() || "A";

  return <div className="workspace-shell">
    <aside className="workspace-sidebar"><Brand href="/dashboard" /><WorkspaceNav /></aside>
    <div className="workspace-pane">
      <header className="workspace-header">
        <span className="workspace-label">Ruang kerja</span>
        <Link href="/pengaturan" className="account-link" aria-label="Pengaturan akun"><span className="account-avatar" aria-hidden="true">{avatar}</span><span className="account-email">{email || "Akun saya"}</span></Link>
      </header>
      <main className="workspace-main" id="utama">{children}</main>
    </div>
  </div>;
}
