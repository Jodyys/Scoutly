import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { listCollectorEvents, listJobSources } from "@/features/sources/service";
import { SourcesManager } from "@/features/sources/sources-manager";

export const metadata: Metadata = { title: "Sumber" };

export default async function SourcesPage() {
  const { user } = await requireUser();
  const [sources, events] = await Promise.all([
    listJobSources(user.id),
    listCollectorEvents(user.id, 15),
  ]);

  return (
    <div className="stack profile-page">
      <header className="dash-header">
        <div className="dash-header-copy">
          <h1>Sumber</h1>
          <p>Kelola Email Job Alert dan Jooble untuk mengambil lowongan baru.</p>
        </div>
      </header>
      <SourcesManager sources={sources} events={events} />
    </div>
  );
}
