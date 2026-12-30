import type { Metadata } from "next";
import Link from "next/link";
import { Chrome, ClipboardList, Puzzle } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/lib/supabase/server";
import { demoPath } from "@/features/extension/demo-request";

export const metadata: Metadata = { title: "Integrasi" };
const sources = ["JobStreet", "LinkedIn", "Glints", "Indeed"];

export default async function IntegrationsPage() {
  await requireUser();
  return <div className="stack job-page">
    <header className="page-heading"><h1>Integrasi</h1><p>Hubungkan alur penyimpanan lowongan dari Chrome dengan Job Inbox.</p></header>
    <section className="panel form-section stack">
      <div className="section-heading"><span className="section-icon"><Chrome size={19} /></span><div><h2>AutoApply untuk Chrome</h2><p>Simpan lowongan dan tinjau autofill di halaman demo lokal.</p></div></div>
      <ol className="integration-steps">
        <li>Di <code>chrome://extensions</code>, aktifkan <strong>Developer mode</strong>.</li>
        <li>Pilih <strong>Load unpacked</strong> dan buka folder hasil build <code>apps/extension/dist</code>.</li>
        <li>Buka demo, klik ikon AutoApply, lalu pilih <strong>Baca tab aktif</strong>.</li>
        <li>Periksa pratinjau dan pilih <strong>Simpan ke Job Inbox</strong>.</li>
        <li>Untuk autofill, pilih <strong>Periksa form autofill</strong>, tinjau pemetaan, lalu pilih <strong>Isi form yang dipilih</strong>.</li>
      </ol>
      <a className={buttonVariants()} href={demoPath} target="_blank" rel="noreferrer">Buka demo lokal</a>
    </section>
    <section className="panel form-section stack">
      <div className="section-heading"><span className="section-icon"><Puzzle size={19} /></span><div><h2>Dukungan sumber</h2><p>Penyimpanan tautan dan detail manual tersedia untuk sumber di bawah ini.</p></div></div>
      <table className="integration-table"><thead><tr><th scope="col">Sumber</th><th scope="col">Pembacaan tab aktif</th></tr></thead><tbody>
        <tr><th scope="row">Demo AutoApply</th><td>Terbatas ke localhost</td></tr>
        {sources.map((source) => <tr key={source}><th scope="row">{source}</th><td>Direncanakan</td></tr>)}
      </tbody></table>
      <Link href="/lowongan/tambah" className={buttonVariants({ variant: "outline", size: "small" })}><ClipboardList size={16} /> Tambah lowongan manual</Link>
    </section>
  </div>;
}
