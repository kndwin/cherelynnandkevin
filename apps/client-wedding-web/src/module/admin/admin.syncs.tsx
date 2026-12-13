import { AdminEmpty } from "./admin.empty.tsx";
import { Sheet, RefreshCw, ArrowUpRight, Clock3 } from "lucide-react";
import { useCallback, useEffect, useState, useRef } from "react";
import { toast } from "sonner";
import type { AdminSyncStatus } from "@cherelynnandkevin/client-api-contract/admin/http";
import { AdminApiError, getSyncStatus, triggerSync } from "./admin.api.ts";
import { useAdminSession } from "./admin.layout.tsx";
import { sydneyTime } from "./admin.time.ts";
import { Button } from "@/components/ui/button.tsx";

export function AdminSyncs() {
  const expire = useAdminSession();
  const [status, setStatus] = useState<AdminSyncStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const report = useCallback((cause: unknown) => { if (cause instanceof AdminApiError && cause.status === 401) expire(cause.message); else setError(cause instanceof Error ? cause.message : "Could not load sync status."); }, [expire]);
  const request = useRef(0);
  const [refreshing, setRefreshing] = useState(false);
  const refresh = useCallback(async () => {
    const id = ++request.current;
    setRefreshing(true);
    try {
      const next = await getSyncStatus();
      if (id === request.current) { setStatus(next); setError(null); }
    } catch (cause) {
      if (id === request.current) report(cause);
    } finally {
      if (id === request.current) setRefreshing(false);
    }
  }, [report]);

  useEffect(() => {
    void refresh();
    return () => { request.current++; };
  }, [refresh]);
  useEffect(() => {
    if (busy || refreshing) return;
    const timer = setTimeout(() => void refresh(), status?.activeRun ? 3000 : 15000);
    return () => clearTimeout(timer);
  }, [busy, refreshing, refresh, status]);

  const trigger = async () => {
    if (!window.confirm("Replace the Website Guests worksheet with the current guest list? Edits made in that tab will be overwritten.")) return;
    setBusy(true);
    try {
      const run = await triggerSync();
      setStatus(current => current && { ...current, activeRun: run, latestRun: run });
      toast.success("Sync queued");
      await refresh();
    } catch (cause) {
      report(cause);
      toast.error(cause instanceof Error ? cause.message : "Could not queue sync.");
      if (cause instanceof AdminApiError && cause.status === 409) await refresh();
    } finally { setBusy(false); }
  };
  const latest = status?.latestRun;
  const active = status?.activeRun;
  const configured = status?.configured;
  return <section className="grid min-w-0 grid-cols-1 gap-5">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-3xl">Google Sheets sync</h1>
      <Button variant="outline" disabled={busy || refreshing} onClick={() => void refresh()}>
        <RefreshCw size={16} className={refreshing ? "animate-spin" : ""}/>Refresh status
      </Button>
    </header>
    {error && <p role="alert" className="rounded-xl border bg-card p-4 text-sm text-destructive">{error}</p>}
    {!status ? !error && <p role="status">Loading sync status…</p> : <>
      <section className="overflow-hidden rounded-xl border bg-card">
        <div className="flex flex-wrap items-start gap-4 p-5 sm:p-6">
          <div className="grid size-12 place-items-center rounded-xl bg-accent text-primary"><Sheet size={24}/></div>
          <div className="min-w-0 flex-1 basis-60">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-xl">Website Guests</h2>
              <span role="status" className={"rounded-md px-2 py-1 text-xs font-medium " + (error ? "admin-negative" : configured ? "admin-positive" : "admin-pending")}>
                {error ? "Status unavailable" : active ? active.status === "queued" ? "Queued" : "Syncing" : configured ? "Configured" : "Setup required"}
              </span>
            </div>
            <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">Each export replaces this worksheet with the latest guest list and RSVPs. Changes in Sheets won’t update the website.</p>
          </div>
          {configured && <Button disabled={busy || refreshing || !!active || !!error} onClick={() => void trigger()}>
            <ArrowUpRight size={16}/>{busy ? "Queuing…" : active ? "Sync in progress" : "Sync now"}
          </Button>}
        </div>
        {configured ? <dl className="grid gap-5 border-t p-5 text-sm sm:grid-cols-3 sm:p-6">
          <div><dt className="mb-1 text-muted-foreground">Next hourly sync · Sydney</dt><dd>{sydneyTime(status.nextScheduledAt)}</dd></div>
          <div><dt className="mb-1 text-muted-foreground">Latest run</dt><dd className="capitalize">{latest?.status ?? "No runs yet"}</dd></div>
          <div><dt className="mb-1 text-muted-foreground">Guests exported</dt><dd>{latest?.guestCount ?? "—"}</dd></div>
        </dl> : <div className="border-t bg-muted/40 p-5 sm:p-6">
          <h3 className="font-semibold">Set up hourly exports</h3>
          <ol className="mt-3 grid list-decimal gap-2 pl-5 text-sm leading-6 text-muted-foreground marker:text-primary">
            <li>Share the spreadsheet with the Google service account as an editor.</li>
            <li>Configure the service account email, private key and spreadsheet ID on the server.</li>
            <li>Restart the server and refresh the status here.</li>
          </ol>
        </div>}
      </section>
      {latest?.status === "failed" && <p role="alert" className="break-words text-sm text-destructive">{latest.error || "The last export failed."}</p>}
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg">Run history</h2>
        <span className="text-xs text-muted-foreground">Sydney time · Updates every {active ? 3 : 15} seconds</span>
      </div>
      {status.history.length > 0 && <div className="overflow-x-auto rounded-xl border bg-card"><table className="w-full text-left text-sm"><thead><tr><th>Trigger</th><th>Outcome</th><th>Queued (Sydney)</th><th>Started (Sydney)</th><th>Finished (Sydney)</th><th>Guests</th><th>Error</th></tr></thead><tbody>{status.history.map((run) => <tr key={run.id} className="border-b"><td className="p-2">{run.trigger === "manual" ? "Manual" : "Scheduled"}</td><td className="p-2"><span className={"rounded-md px-2 py-1 text-xs font-medium " + (run.status === "succeeded" ? "admin-positive" : run.status === "failed" ? "admin-negative" : "admin-pending")}>{run.status}</span></td><td className="p-2">{sydneyTime(run.queuedAt)}</td><td className="p-2">{sydneyTime(run.startedAt)}</td><td className="p-2">{sydneyTime(run.finishedAt)}</td><td className="p-2">{run.guestCount ?? "—"}</td><td className="p-2">{run.error ?? "—"}</td></tr>)}</tbody></table></div>}
      {!status.history.length && <AdminEmpty icon={Clock3} title="No exports yet" description="After your first sync, you’ll see when it ran, how many guests were exported and any errors." />}
    </>}
  </section>;
}
