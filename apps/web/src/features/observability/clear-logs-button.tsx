"use client";

import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { clearLogsAction, type ClearLogTarget } from "./actions";

export function ClearLogsButton({
  target,
  label,
  pendingLabel = "Menghapus…",
  confirmMessage,
}: {
  target: ClearLogTarget;
  label: string;
  pendingLabel?: string;
  confirmMessage?: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const handleClick = () => {
    if (confirmMessage && !window.confirm(confirmMessage)) return;
    setError(null);
    startTransition(async () => {
      const res = await clearLogsAction(target);
      if (res.error) setError(res.error);
    });
  };

  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
      <Button type="button" variant="outline" size="small" disabled={pending} onClick={handleClick}>
        <Trash2 size={14} aria-hidden="true" /> {pending ? pendingLabel : label}
      </Button>
      {error && <span className="field-error">{error}</span>}
    </span>
  );
}
