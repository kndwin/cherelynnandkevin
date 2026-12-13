import { ArrowUpRight, Mail, MessageCircle, UserRoundCheck } from "lucide-react";
import { Link } from "@tanstack/react-router";
import type { AdminGuestView } from "./admin.ui.tsx";

export const segments = {
  all: {},
  attending: { invitationStatus: "Yes", rsvpStatus: "Yes" },
  declined: { invitationStatus: "Yes", rsvpStatus: "No" },
  awaiting: { invitationStatus: "Yes", rsvpStatus: "" },
  tentative: { invitationStatus: "Maybe" },
  notify: { invitationStatus: "Yes", rsvpStatus: "", facebookGroupAdded: false },
  remind: { invitationStatus: "Yes", rsvpStatus: "", facebookGroupAdded: true },
  unnotified: { invitationStatus: "Yes", facebookGroupAdded: false },
  Cher: { ownerKey: "Cher" }, Kevin: { ownerKey: "Kevin" },
  Family: { guestType: "Family" }, Friends: { guestType: "Friends" },
  Church: { guestType: "Church" }, Work: { guestType: "Work" },
} as const;
type Segment = keyof typeof segments;
const today = () => new Intl.DateTimeFormat("sv-SE",{timeZone:"Australia/Sydney"}).format(new Date());

export function Overview({ guests }: { guests: readonly AdminGuestView[] }) {
  const count = (key: Segment) => guests.filter(g => Object.entries(segments[key]).every(([k,v]) => g[k as keyof AdminGuestView] === v)).length;
  const invited = guests.filter(g => g.invitationStatus === "Yes").length;
  const replied = invited - count("awaiting");
  const percent = invited ? Math.round(100 * replied / invited) : 0;
  const days = Math.round((Date.parse("2027-09-04") - Date.parse(today())) / 86400000);
  const link = (key: Segment) => ({ to: "/admin/guests" as const, search: { segment: key } });
  const yes = invited ? 100 * count("attending") / invited : 0;
  const answered = invited ? 100 * replied / invited : 0;
  const chart = invited
    ? `conic-gradient(var(--primary) ${yes}%, var(--declined) ${yes}% ${answered}%, var(--awaiting) ${answered}%)`
    : "var(--muted)";
  const panel = "min-w-0 rounded-xl border bg-card p-5 sm:p-6";
  return <div className="grid grid-cols-1 gap-5">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div><h1 className="text-3xl">Wedding overview</h1>
        <p className="mt-2 text-sm text-muted-foreground">4 September 2027 · {days > 0 ? days + " days to go" : days === 0 ? "Wedding day" : "Wedding complete"}</p>
      </div>
      <Link {...link("all")} className="flex items-center gap-2 text-sm font-medium text-primary hover:underline">View all guests ({guests.length}) <ArrowUpRight size={16}/></Link>
    </header>
    <div className="grid gap-5 xl:grid-cols-2">
      <section className={panel}>
        <h2 className="text-xl">RSVP progress</h2>
        <p className="mt-1 text-sm text-muted-foreground">{replied} of {invited} invited guests have replied</p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-6">
          <div className="grid size-44 place-items-center rounded-full" style={{background:chart}} role="img" aria-label={invited ? percent+"% replied" : "No invitations"}>
            <div className="grid size-36 place-content-center rounded-full bg-card text-center">
              <strong className="text-3xl font-semibold tracking-tight">{invited ? percent+"%" : "—"}</strong>
              <span className="text-xs text-muted-foreground">Replied</span>
            </div>
          </div>
          <div className="min-w-48 flex-1">
            {([["attending","Attending","primary"],["declined","Declined","declined"],["awaiting","Awaiting RSVP","awaiting"]] as const).map(([key,label,color]) =>
              <Link key={key} {...link(key)} className="flex items-center gap-2 border-b py-3 text-sm last:border-0 hover:text-primary">
                <span className="size-2.5 rounded-full" style={{background:`var(--${color})`}}/>{label}
                <strong className="ml-auto">{count(key)}</strong><ArrowUpRight size={15}/>
              </Link>)}
          </div>
        </div>
      </section>
      <section className={panel}>
        <h2 className="text-xl">What’s left</h2>
        <p className="mt-1 text-sm text-muted-foreground">{count("awaiting")} outstanding replies · {count("tentative")} tentative invitations</p>
        <div className="mt-3">
          {([["notify","Send invitations","No reply or notification recorded",Mail],["remind","Follow up","Notified and awaiting a reply",MessageCircle],["tentative","Review tentative guests","Decide who to invite",UserRoundCheck]] as const).map(([key,label,detail,Icon]) =>
            <Link key={key} {...link(key)} className="flex items-center gap-3 border-b py-3 last:border-0 hover:text-primary">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-primary"><Icon size={17}/></span>
              <div className="grid gap-0.5"><span className="text-sm font-medium">{label}</span><span className="text-xs text-muted-foreground">{detail}</span></div>
              <strong className="ml-auto text-lg">{count(key)}</strong><ArrowUpRight size={16}/>
            </Link>)}
        </div>
      </section>
    </div>
    <section className={panel}>
      <h2 className="text-xl">Replies by group</h2>
      <p className="mt-1 text-sm text-muted-foreground">Each bar shows replies received out of invited guests.</p>
      <div className="mt-5 grid gap-6 lg:grid-cols-2 lg:gap-12">
        {([["Cher","Kevin"],["Family","Friends","Church","Work"]] as const).map(group =>
          <div key={group[0]} className="grid content-start gap-4">
            {group.map(key => {
              const side = key === "Cher" || key === "Kevin";
              const members = guests.filter(g => g.invitationStatus === "Yes" && (side ? g.ownerKey : g.guestType) === key);
              const done = members.filter(g => g.rsvpStatus).length;
              return <Link key={key} {...link(key)} className="grid gap-2 text-sm hover:text-primary">
                <span className="flex items-center gap-2">{side ? key+"’s side" : key}
                  <span className="ml-auto text-xs text-muted-foreground">{done} of {members.length} replied</span>
                  <span className="text-xs font-semibold">{members.length-done} left</span><ArrowUpRight size={14}/>
                </span>
                <span className="h-2 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-primary" style={{width:members.length ? 100*done/members.length+"%" : "0%"}}/></span>
              </Link>;
            })}
          </div>)}
      </div>
    </section>
  </div>;
}
