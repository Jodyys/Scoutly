import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { listCollectorEvents, listJobSources } from "@/features/sources/service";
import { SourcesManager } from "@/features/sources/sources-manager";

export const metadata: Metadata = { title: "Sumber & Otomasi" };

export default async function SourcesPage() {
  const { user } = await requireUser();
  const [sources, events] = await Promise.all([
    listJobSources(user.id),
    listCollectorEvents(user.id, 15),
  ]);

  return (
    <div className="stack profile-page">
      <header className="page-heading">
        <h1>Sumber &amp; Otomasi</h1>
        <p>Kelola sumber lowongan RSS/API yang diizinkan, normalisasi otomatis, deduplikasi, dan jadwal pemindaian.</p>
      </header>
      <SourcesManager sources={sources} events={events} />
    </div>
  );
}
