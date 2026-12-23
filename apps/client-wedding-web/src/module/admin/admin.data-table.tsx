import { AdminEmpty } from "./admin.empty.tsx";
import { ArrowLeft, Users, SearchX } from "lucide-react";
import { Overview, segments } from "./admin.overview.tsx";
import { downloadGuests, invitationLink } from "./admin.actions.ts";
import { toast } from "sonner";
import { Link, Outlet, useBlocker, useNavigate } from "@tanstack/react-router";
import { createContext, useContext, useMemo, useState } from "react";
import { matchesGuestFilter, projectedRsvpLabel, projectedAttendance, compareFacebookGuests, facebookFilterLabel, matchesFacebookFilter } from "./admin.table-values.ts";
import { RelationshipEditor } from "./admin.relationship-editor.tsx";
import { flexRender, getCoreRowModel, getFilteredRowModel, getSortedRowModel, useReactTable, type ColumnDef, type ColumnFiltersState, type SortingState } from "@tanstack/react-table";
import { ArrowUpDown, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table.tsx";
import { AlertDialog, AlertDialogContent, AlertDialogTitle, AlertDialogDescription, AlertDialogCancel } from "@/components/ui/alert-dialog.tsx";
import { isAdminDraftDirty, validateAdminDraft, type AdminGuestDraft, type AdminGuestView, type AdminGuestsViewProps } from "./admin.ui.tsx";

type TextField = Exclude<keyof AdminGuestDraft, "facebookGroupAdded">;
const choices: Partial<Record<TextField, string[]>> = {
  invitationStatus: ["Yes", "Maybe"], guestType: ["Church", "Family", "Friends", "Work"], ownerKey: ["Kevin", "Cher"], rsvpStatus: ["", "Yes", "No"],
};
const fields: [keyof AdminGuestDraft, string][] = [["displayName", "Actual name"], ["nickname", "Nickname"], ["invitationStatus", "Invited"], ["guestType", "Type"], ["ownerKey", "Side"], ["internalNotes", "Internal notes"], ["rsvpStatus", "RSVP"], ["rsvpEmail", "RSVP email"], ["rsvpNotes", "RSVP notes"]];
const compactButton = "h-8 rounded-md px-2 text-xs normal-case tracking-normal";
const timestampFormatter = new Intl.DateTimeFormat("en-AU", {
  timeZone: "Australia/Sydney", day: "numeric", month: "short", year: "numeric",
  hour: "numeric", minute: "2-digit", timeZoneName: "short",
});
const badgeColors: Record<string, string> = {
  Yes: "admin-positive",
  Maybe: "admin-pending",
  No: "admin-negative",
  "": "admin-neutral",
  Church: "admin-neutral",
  Family: "admin-neutral",
  Friends: "admin-neutral",
  Work: "admin-neutral",
  Kevin: "admin-neutral",
  Cher: "admin-neutral",
};

function Choice({ value, options, label, onChange, disabled = false, badge = false }: { value: string; options: string[]; label: string; onChange: (value: string) => void; disabled?: boolean; badge?: boolean }) {
  const items = options.map((option) => ({ value: option || "__empty", label: option || "No reply" }));
  return <Select items={items} value={value || "__empty"} onValueChange={(next) => onChange(next === "__empty" ? "" : next ?? "")} disabled={disabled}>
    <SelectTrigger aria-label={label} size="sm" className={badge ? "w-fit border-0 bg-transparent p-0 shadow-none [&>svg]:hidden" : "w-full min-w-24 text-xs"}>{value in badgeColors ? <Badge variant="secondary" className={`border-0 text-xs font-normal ${badgeColors[value]}`}>{value || "No reply"}</Badge> : <SelectValue />}</SelectTrigger>
    <SelectContent>{items.map((item) => {
      const option = item.value === "__empty" ? "" : item.value;
      return <SelectItem key={item.value} value={item.value}>{option in badgeColors ? <Badge variant="secondary" className={`border-0 text-xs font-normal ${badgeColors[option]}`}>{item.label}</Badge> : item.label}</SelectItem>;
    })}</SelectContent>
  </Select>;
}

function Editor({ field, draft, label, disabled, onChange }: { field: keyof AdminGuestDraft; draft: AdminGuestDraft; label: string; disabled: boolean; onChange: (field: keyof AdminGuestDraft, value: string | boolean) => void }) {
  if (field === "facebookGroupAdded") return <input type="checkbox" aria-label={label} checked={draft.facebookGroupAdded} disabled={disabled} onChange={(event) => onChange(field, event.target.checked)} />;
  const options = choices[field];
  if (options) return <Choice label={label} value={draft[field]} options={options} disabled={disabled} onChange={(value) => onChange(field, value)} />;
  if (field === "internalNotes" || field === "rsvpNotes") return <Textarea aria-label={label} value={draft[field]} disabled={disabled} rows={4} maxLength={field === "internalNotes" ? 2000 : 1000} className="min-h-24 w-full min-w-36 resize-y rounded-md px-2 py-2 text-xs" onChange={(event) => onChange(field, event.target.value)} />;
  return <Input aria-label={label} required={field === "displayName"} value={draft[field]} disabled={disabled} type={field === "rsvpEmail" ? "email" : "text"} maxLength={field === "rsvpEmail" ? 254 : 200} className="h-7 min-w-40 rounded-md px-2 text-xs" onChange={(event) => onChange(field, event.target.value)} />;
}

function filterTitle(id: string) {
  if (id === "facebookGroupAdded") return "Notified";
  if (id === "projectedRsvp") return "Projected RSVP";
  return fields.find(([key]) => key === id)?.[1] ?? id;
}

function filterLabel(id: string, value: string | boolean) {
  if (typeof value === "boolean") return facebookFilterLabel(value);
  return id === "projectedRsvp" ? projectedRsvpLabel(value) : value || "No reply";
}

function MultiFilter({ field, options, values, onChange }: { field: string; options: string[]; values: string[]; onChange: (values: string[]) => void }) {
  const items = options.map((value) => ({ value: value || "__empty", label: filterLabel(field, value) }));
  return <Select multiple items={items} value={values.map((value) => value || "__empty")} onValueChange={(next) => onChange(next.map((value) => value === "__empty" ? "" : value))}>
    <SelectTrigger aria-label={`Filter by ${filterTitle(field)}`} size="sm" className="w-full text-xs"><span>{values.length === 1 ? filterLabel(field, values[0]!) : values.length ? `${values.length} selected` : "All"}</span></SelectTrigger>
    <SelectContent>{items.map((item) => <SelectItem key={item.value} value={item.value}><Badge variant="secondary" className={`border-0 text-xs font-normal ${badgeColors[item.value === "__empty" ? "" : item.value]}`}>{item.label}</Badge></SelectItem>)}</SelectContent>
  </Select>;
}

type AdminTableMeta = Pick<AdminGuestsViewProps, "onProject" | "rowStates" | "isLoading"> & { selectGuest: (id: string) => void; drafts: AdminGuestsViewProps["drafts"] };

function useGuestFilters() {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>(() => {
    const key = new URLSearchParams(location.search).get("segment") ?? "";
    return Object.hasOwn(segments,key) ? Object.entries(segments[key as keyof typeof segments]).map(([id,value]) => ({id,value:[value]})) : [];
  });
  const [search, setSearch] = useState("");
  const [moreFilters, setMoreFilters] = useState(false);
  return { sorting, setSorting, columnFilters, setColumnFilters, search, setSearch, moreFilters, setMoreFilters };
}

const Filters = createContext<ReturnType<typeof useGuestFilters> | null>(null);

export function GuestRoutes() {
  const filters = useGuestFilters();
  return <Filters.Provider value={filters}><Outlet /></Filters.Provider>;
}

export function AdminGuestsView(props: AdminGuestsViewProps) {
  if (props.overview) {
    if (props.message) return <p role="alert">{props.message}</p>;
    if (props.isLoading) return <p role="status">Loading overview…</p>;
    return <Overview guests={props.guests}/>;
  }
  return props.editor ? <GuestEditor {...props}/> : <GuestList {...props}/>;
}

function GuestList(props: AdminGuestsViewProps) {
  const { sorting, setSorting, columnFilters, setColumnFilters, search, setSearch, moreFilters, setMoreFilters } = useContext(Filters)!;
  const navigate = useNavigate();
  const selectGuest = (guestId: string) => void navigate({ to: "/admin/guests/$guestId/edit", params: {guestId}, search: true });
  // Only cell identities are memoized; every render reads current drafts/callbacks from meta.
  const columns = useMemo<ColumnDef<AdminGuestView>[]>(() => {
  const columns: ColumnDef<AdminGuestView>[] = ([["displayName", "Guest"], ["invitationStatus", "Invited"], ["rsvpStatus", "RSVP"], ["projectedRsvp", "Projected RSVP"], ["guestType", "Type"], ["ownerKey", "Side"]] as const).map(([field, title]) => ({
    accessorKey: field,
    header: ({ column }) => <button className="flex items-center gap-1 text-xs font-medium" onClick={() => column.toggleSorting()}>{title}<ArrowUpDown className="size-3" aria-hidden />{column.getIsSorted() === "asc" ? " ↑" : column.getIsSorted() === "desc" ? " ↓" : ""}</button>,
    cell: ({ row, table }) => {
      const { selectGuest, drafts } = table.options.meta as AdminTableMeta;
      const guest = row.original;
      if (field === "projectedRsvp") {
        const { onProject, rowStates, isLoading } = table.options.meta as AdminTableMeta;
        return <select aria-label={`Projected RSVP for ${guest.displayName}`}
          className="rounded-md border bg-card px-2 py-1 text-xs disabled:opacity-50"
          disabled={isLoading || rowStates[guest.id]?.status === "saving"}
          value={guest.projectedRsvp} onClick={event => event.stopPropagation()}
          onChange={event => {
            const value = event.currentTarget.value;
            if (value === "" || value === "Yes" || value === "No") onProject(guest.id, value);
          }}>
          {choices.rsvpStatus!.map(value => <option key={value} value={value}>{projectedRsvpLabel(value)}</option>)}
        </select>;
      }
      if (field === "displayName") return <button aria-label={`Open guest ${guest.displayName}`} className="grid min-h-8 content-center text-left font-medium hover:underline focus-visible:underline" onClick={(event) => { event.stopPropagation(); selectGuest(guest.id); }}><span>{guest.displayName}</span>{guest.nickname ? <span className="text-xs font-normal text-muted-foreground">{guest.nickname}</span> : null}{drafts[guest.id] && isAdminDraftDirty(drafts[guest.id]!, guest) ? <span className="text-xs font-normal text-muted-foreground">Unsaved changes</span> : null}</button>;
      return <Badge variant="secondary" className={`border-0 font-normal ${badgeColors[guest[field]]}`}>{guest[field] || "No reply"}</Badge>;
    },
    filterFn: (row, id, values: string[]) => matchesGuestFilter(row.getValue<string>(id), values),
  }));
   columns.push({ accessorKey: "facebookGroupAdded", header: ({ column }) => <button className="flex items-center gap-1 text-xs font-medium" onClick={() => column.toggleSorting()}>Notified<ArrowUpDown className="size-3" aria-hidden />{column.getIsSorted() === "asc" ? " ↑" : column.getIsSorted() === "desc" ? " ↓" : ""}</button>, sortingFn: (a, b) => compareFacebookGuests(a.original, b.original), filterFn: (row, id, values: boolean[]) => matchesFacebookFilter(row.getValue<boolean>(id), values), cell: ({ row }) => row.original.facebookGroupAdded ? "Yes" : "No" });
   return columns;
   }, []);
   const meta: AdminTableMeta = { selectGuest, drafts: props.drafts, onProject: props.onProject, rowStates: props.rowStates, isLoading: props.isLoading };
   const forecast = projectedAttendance(props.guests);
   const table = useReactTable({ data: props.guests as AdminGuestView[], columns, meta, globalFilterFn: (row, _id, value: string) => [row.original.displayName, row.original.nickname, row.original.internalNotes, row.original.rsvpEmail, row.original.rsvpNotes].some((text) => text.toLowerCase().includes(value.toLowerCase())), state: { sorting, columnFilters, globalFilter: search }, onSortingChange: setSorting, onColumnFiltersChange: setColumnFilters, onGlobalFilterChange: setSearch, getCoreRowModel: getCoreRowModel(), getFilteredRowModel: getFilteredRowModel(), getSortedRowModel: getSortedRowModel(), getRowId: (row) => row.id });
  return <div className="grid min-w-0 grid-cols-1 gap-4">
    <header className="flex flex-wrap items-center justify-between gap-2"><h1 className="font-serif text-3xl">Guests <span className="ml-1 align-middle text-sm font-medium text-muted-foreground">{props.total} guests</span></h1><div className="flex flex-wrap gap-2"><Button variant="outline" className={compactButton} disabled={!table.getRowModel().rows.length} onClick={() => downloadGuests(table.getRowModel().rows.map(row => row.original))}>Export CSV</Button><Button className={compactButton} variant="ghost" onClick={props.onHistory}>RSVP history</Button><Button className={compactButton} render={<Link to="/admin/guests/new" search={true}/>} nativeButton={false}><Plus className="size-3" />Add guest</Button></div></header>
    <div className="text-sm" aria-live="polite">
      <strong>All invited guests</strong> · {forecast.attending} expected to attend · {forecast.declining} expected to decline · {forecast.unknown} unknown
      <p className="text-xs text-muted-foreground">Actual replies take priority. Set a projected RSVP for anyone who hasn’t replied. Changes save automatically.</p>
    </div>
    <div className="flex flex-wrap items-end gap-3 rounded-xl border bg-card p-4">
       <label className="grid flex-1 gap-1 text-xs min-w-40">Search guests<Input className="h-8 rounded-md text-xs" placeholder="Name, notes or email…" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
      <Button variant="outline" className={compactButton + " order-1"} aria-expanded={moreFilters} onClick={() => setMoreFilters(!moreFilters)}>More filters{columnFilters.filter((filter) => ["guestType", "ownerKey", "facebookGroupAdded"].includes(filter.id)).length ? " •" : ""}</Button>
      {(["invitationStatus", "rsvpStatus", "projectedRsvp", ...(moreFilters ? ["guestType", "ownerKey"] as const : [])] as const).map((field) => {
        const title = filterTitle(field);
        return <div key={field} className="grid min-w-28 shrink-0 gap-1 text-xs"><span>{title}</span><MultiFilter field={field} values={(table.getColumn(field)?.getFilterValue() as string[] | undefined) ?? []} options={choices[field === "projectedRsvp" ? "rsvpStatus" : field]!} onChange={(values) => table.getColumn(field)?.setFilterValue(values.length ? values : undefined)} /></div>;
       })}
       {moreFilters ? <div className="grid w-36 shrink-0 gap-1 text-xs"><span>Notified</span><Select items={[{ value: "all", label: "All" }, { value: "true", label: "Yes" }, { value: "false", label: "No" }]} value={((table.getColumn("facebookGroupAdded")?.getFilterValue() as boolean[] | undefined)?.[0])?.toString() ?? "all"} onValueChange={(value) => table.getColumn("facebookGroupAdded")?.setFilterValue(value === "true" ? [true] : value === "false" ? [false] : undefined)}><SelectTrigger aria-label="Filter by Notified" size="sm" className="w-full text-xs"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All</SelectItem><SelectItem value="true">Yes</SelectItem><SelectItem value="false">No</SelectItem></SelectContent></Select></div> : null}
    {search || columnFilters.length ? <div aria-label="Active filters" className="order-2 basis-full flex min-w-0 flex-wrap items-center gap-2 pb-0.5">
       {columnFilters.flatMap((filter) => (filter.value as (string | boolean)[]).map((value) => <Badge key={`${filter.id}:${value}`} variant="secondary" className={`gap-1 border-0 text-xs font-normal ${typeof value === "string" ? badgeColors[value] : ""}`}>
         {filterTitle(filter.id)}: {filterLabel(filter.id, value)}
         <button type="button" aria-label={`Remove ${filterTitle(filter.id)} filter: ${filterLabel(filter.id, value)}`} className="rounded-sm p-0.5 hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-ring" onClick={() => { const remaining = (filter.value as (string | boolean)[]).filter((entry) => entry !== value); table.getColumn(filter.id)?.setFilterValue(remaining.length ? remaining : undefined); }}><X className="size-3" aria-hidden /></button>
      </Badge>))}
      {search ? <Badge variant="secondary" className="gap-1 border-0 bg-muted text-xs font-normal">Search: {search}<button type="button" aria-label="Remove search filter" className="rounded-sm p-0.5 hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-ring" onClick={() => setSearch("")}><X className="size-3" aria-hidden /></button></Badge> : null}
      <Button className={compactButton} variant="ghost" onClick={() => { setSearch(""); setColumnFilters([]); }}><X className="size-3" />Clear filters</Button>
    </div> : null}
    </div>
    {props.message ? <p role="status" className="text-sm text-destructive">{props.message}</p> : null}
    {table.getRowModel().rows.length ? <div className="overflow-hidden rounded-xl border bg-card [&_[data-slot=table-container]]:max-h-[65vh]"><Table className="text-sm max-sm:[&_tr>*:nth-child(n+5)]:hidden max-sm:[&_tr>*:nth-child(2)]:hidden"><TableHeader className="sticky top-0 z-10 bg-muted">{table.getHeaderGroups().map((group) => <TableRow key={group.id} className="border-0 bg-muted">{group.headers.map((header) => <TableHead key={header.id} className="h-10 px-3">{flexRender(header.column.columnDef.header, header.getContext())}</TableHead>)}</TableRow>)}</TableHeader><TableBody>{table.getRowModel().rows.map((row) => <TableRow key={row.id} className="cursor-pointer border-border" onClick={() => selectGuest(row.id)}>{row.getVisibleCells().map((cell) => <TableCell key={cell.id} className="px-3 py-2 align-middle">{flexRender(cell.column.columnDef.cell, cell.getContext())}</TableCell>)}</TableRow>)}</TableBody></Table></div> : props.isLoading ? <p role="status">Loading guests…</p> : props.message ? null :
      props.guests.length ? <AdminEmpty icon={SearchX} title="No matching guests" description="Try another name or clear the filters to see everyone.">
        <Button variant="outline" onClick={() => { setSearch(""); setColumnFilters([]); }}>Clear search and filters</Button>
      </AdminEmpty> : <AdminEmpty icon={Users} title="Your guest list is empty" description="Use Add guest to start building your invitation list." />}
    {!!table.getRowModel().rows.length && <p role="status" className="text-xs text-muted-foreground">Showing {table.getFilteredRowModel().rows.length} of {props.total} guests</p>}
  </div>;
}

function GuestEditor(props: AdminGuestsViewProps) {
  const guest = props.guests.find(g => g.id === props.guestId);
  const [deleteTarget, setDeleteTarget] = useState<AdminGuestView | null>(null);
  const [relationshipDirty, setRelationshipDirty] = useState(false);
  const row = guest && props.rowStates[guest.id];
  const draft = guest ? props.drafts[guest.id] ?? guest : props.newDraft;
  const dirty = guest ? isAdminDraftDirty(draft,guest) : props.newDirty;
  const saving = props.newSaving || row?.status === "saving" || !!props.deletingId;
  const busy = saving || props.membershipBusy;
  const unsaved = dirty || relationshipDirty;
  useBlocker({
    shouldBlockFn: () => saving || (unsaved && !window.confirm("Discard unsaved changes and leave this page?")),
    enableBeforeUnload: unsaved || saving,
  });
  const back = <Link to="/admin/guests" search={true} className="inline-flex w-fit items-center gap-2 text-sm text-muted-foreground hover:text-primary"><ArrowLeft size={16}/>Back to guests</Link>;
  if (props.isLoading) return <p role="status">Loading guest…</p>;
  if (props.editor === "edit" && !guest) return <div className="grid gap-5">{back}<AdminEmpty icon={SearchX} title={props.message ? "Couldn’t load guest" : "Guest not found"} description={props.message ?? "This guest may have been removed from the list."}/></div>;

  const link = guest && invitationLink(guest.displayName);
  const validation = validateAdminDraft(draft);
  const error = props.message || props.newError || row?.error || (dirty && validation);
  const control = (field: keyof AdminGuestDraft, title: string) =>
    <label key={field} className={field === "facebookGroupAdded" ? "flex items-center gap-3 text-sm" : "grid min-w-0 content-start gap-1.5 text-sm"}>
      {title}
      <Editor field={field} label={guest ? title + " for " + guest.displayName : "New guest " + title}
        draft={draft} disabled={busy} onChange={guest ? (key,value) => props.onDraftChange(guest.id,key,value) : props.onNewChange}/>
    </label>;
  const card = "grid min-w-0 content-start gap-4 rounded-xl border bg-card p-5";
  return <div className="mx-auto grid max-w-4xl grid-cols-1 gap-5">
    {back}
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="break-words text-3xl">{guest ? guest.displayName : "Add guest"}</h1>
      {link && <Button variant="outline" onClick={async () => {
        try { await navigator.clipboard.writeText(link); toast.success("Invitation link copied"); }
        catch { window.prompt("Copy invitation link",link); }
      }}>Copy invitation link</Button>}
    </header>
    <section className={card}>
      <h2 className="text-lg">Guest details</h2>
      <div className="grid gap-4 sm:grid-cols-2">{fields.slice(0,2).map(([key,title]) => control(key,title))}</div>
      <div className="grid gap-4 sm:grid-cols-3">{fields.slice(2,5).map(([key,title]) => control(key,title))}</div>
      {guest && <div className="flex flex-wrap items-center gap-3">{control("facebookGroupAdded","Notified")}<span className="text-xs text-muted-foreground">Mark manually after notifying the guest.</span></div>}
      {control("internalNotes","Internal notes")}
    </section>
    {guest && <>
      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg">RSVP response</h2>
          <Button variant="outline" disabled={busy} onClick={() => {
            if (window.confirm("Reload the saved RSVP and discard only your RSVP edits?")) props.onReloadRsvp(guest.id);
          }}>Reload RSVP</Button>
        </div>
        <div className="grid gap-4 sm:grid-cols-[1fr_2fr]">{fields.slice(6,8).map(([key,title]) => control(key,title))}</div>
        {control("rsvpNotes","RSVP notes")}
        {guest.dietaryRequirements && <p className="break-words text-sm">Dietary requirements · {guest.dietaryRequirements}</p>}
      </section>
      <section className={card}>
        <h2 className="text-lg">Relationships</h2>
        <p className="text-sm text-muted-foreground">Relationship changes save immediately.</p>
        <RelationshipEditor id={guest.id} props={props} onDirtyChange={setRelationshipDirty}/>
      </section>
      <div className="flex flex-wrap justify-between gap-2 text-xs text-muted-foreground">
        <span>Created {timestampFormatter.format(new Date(guest.createdAt))}</span>
        <span>Updated {timestampFormatter.format(new Date(guest.updatedAt))}</span>
      </div>
    </>}
    <footer className="sticky bottom-0 z-10 flex flex-wrap items-center gap-2 border-t bg-background py-4">
      {error && <p role="alert" className="w-full text-sm text-destructive">{error}</p>}
      {guest && <Button variant="ghost" className="text-destructive" disabled={busy} onClick={() => setDeleteTarget(guest)}>Delete</Button>}
      <span role="status" className="mr-auto text-xs text-muted-foreground">{dirty ? "Unsaved changes" : row?.status === "saved" ? "Saved" : ""}</span>
      <Button variant="outline" render={<Link to="/admin/guests" search={true}/>} nativeButton={false}>{dirty || !guest ? "Cancel" : "Done"}</Button>
      <Button disabled={busy || !dirty || !!validation} onClick={() => guest ? props.onSave(guest.id) : props.onNewCreate()}>
        {saving ? "Saving…" : guest ? "Save changes" : "Create guest"}
      </Button>
    </footer>
    <AlertDialog open={!!deleteTarget} onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}>
      <AlertDialogContent>
        <AlertDialogTitle className="text-base font-semibold">Delete {deleteTarget?.nickname || deleteTarget?.displayName}?</AlertDialogTitle>
        <AlertDialogDescription className="text-sm text-muted-foreground">This removes the guest and their RSVP response. This cannot be undone.</AlertDialogDescription>
        <div className="flex justify-end gap-2"><AlertDialogCancel render={<Button variant="outline" />}>Cancel</AlertDialogCancel><Button className="bg-destructive text-white hover:bg-destructive/90" onClick={() => { if (deleteTarget) props.onDelete(deleteTarget.id); setDeleteTarget(null); }}>Delete guest</Button></div>
      </AlertDialogContent>
    </AlertDialog>
  </div>;
}
