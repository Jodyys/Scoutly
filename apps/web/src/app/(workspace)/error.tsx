"use client";

import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";

export default function WorkspaceError({ reset }: { reset: () => void }) {
  return <div className="stack"><Notice tone="error">Halaman belum dapat dimuat.</Notice><Button variant="outline" onClick={reset}>Coba lagi</Button></div>;
}
