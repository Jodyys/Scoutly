const globalForScheduler = globalThis as unknown as { __scoutlySchedulerStarted?: boolean };

export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NODE_ENV !== "production" && process.env.SCOUTLY_AUTO_SCAN !== "true") return;
  if (process.env.SCOUTLY_AUTO_SCAN === "false") return;
  if (globalForScheduler.__scoutlySchedulerStarted) return;
  globalForScheduler.__scoutlySchedulerStarted = true;

  const { isDatabaseConfigured } = await import("@/lib/env");
  if (!isDatabaseConfigured()) return;

  const { logEvent } = await import("@/lib/logger");
  const { runDueScansForAllUsers } = await import("@/features/sources/service");

  const rawSeconds = Number(process.env.SCAN_TICK_SECONDS ?? "900");
  const intervalMs = Math.max(60, Number.isFinite(rawSeconds) ? rawSeconds : 900) * 1000;
  let running = false;

  const tick = async () => {
    if (running) return;
    running = true;
    try {
      const summaries = await runDueScansForAllUsers();
      if (summaries.length > 0) {
        logEvent("info", "scheduler.tick", {
          scanned: summaries.length,
          inserted: summaries.reduce((acc, s) => acc + s.inserted, 0),
          errors: summaries.filter((s) => s.status !== "ok").length,
        });
      }
    } catch (error) {
      logEvent("error", "scheduler.tick_failed", { message: String(error) });
    } finally {
      running = false;
    }
  };

  logEvent("info", "scheduler.started", { intervalSeconds: intervalMs / 1000 });
  const startupTimer = setTimeout(() => { void tick(); }, 60_000);
  startupTimer.unref?.();
  const timer = setInterval(() => { void tick(); }, intervalMs);
  timer.unref?.();
}
