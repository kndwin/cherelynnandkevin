import { runtime as xstateRuntime } from "@typeonce/effect-xstate";
import { AppHttpClient } from "@/platform/http.client.ts";
import { Atom } from "effect/unstable/reactivity";
import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Outlet } from "@tanstack/react-router";
import type { ReactNode } from "react";
import type { ComponentProps } from "react";
import { checkInMachine } from "./check-in.machine.ts";
import type { AttendingSelection, CheckInEvent, CheckInField } from "./check-in.machine.ts";
import {
  parseGuestNamesFromSearch,
  withGuestNamesInSearch,
  withoutGuestNamesFromSearch,
} from "./check-in.url.ts";
import { CheckInView, RsvpSectionView } from "./check-in.ui.tsx";
import { WeddingHomeView, WeddingCalendarButton } from "@/module/wedding/wedding-home.ui.tsx";
import { RelatedGuests } from "./check-in.related.tsx";
import { GamesPanel, GamesProvider } from "@/module/games/games.panel.tsx";

const HomeContext = createContext<ReactNode>(null);
export const WeddingHomePanel = () => useContext(HomeContext);

const checkInRuntime = xstateRuntime(Atom.runtime(AppHttpClient.layer));

const readGuestNamesFromLocation = (): { readonly firstName: string; readonly lastName: string } => {
  if (typeof window === "undefined") {
    return { firstName: "", lastName: "" };
  }
  return parseGuestNamesFromSearch(window.location.search);
};

const useCheckInMachine = (initialNames: { readonly firstName: string; readonly lastName: string }) => {
  const [actor] = useState(() =>
    checkInRuntime.createActor({ logic: checkInMachine, options: { input: initialNames } }),
  );
  const stopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (stopTimerRef.current !== null) {
      clearTimeout(stopTimerRef.current);
      stopTimerRef.current = null;
    }

    actor.start();

    return () => {
      stopTimerRef.current = setTimeout(() => {
        actor.stop();
      }, 0);
    };
  }, [actor]);

  const snapshot = useSyncExternalStore(
    (notify) => {
      const subscription = actor.subscribe(notify);

      return () => subscription.unsubscribe();
    },
    () => actor.getSnapshot(),
    () => actor.getSnapshot(),
  );

  return [snapshot, (event: CheckInEvent) => actor.send(event)] as const;
};

const CheckInPanel = () => {
  // URL guest names prefill only the login fields on fresh load/refresh.
  // Read once for actor input so later typing is never overwritten. The
  // guest must still submit the form for server validation.
  const [initialNames] = useState(readGuestNamesFromLocation);
  const [snapshot, send] = useCheckInMachine(initialNames);
  const [bypassDismissed, setBypassDismissed] = useState(false);
  const bypass =
    import.meta.env.DEV &&
    !bypassDismissed &&
    typeof window !== "undefined" &&
    (() => {
      const p = new URLSearchParams(window.location.search);
      return p.has("bypass") || p.has("preview") || p.has("dev") || p.has("showHome");
    })();

  // Keep one tab-local draft. Only restore after the server confirms identity
  // and revision, so another device's newer reply always takes precedence.
  const draftKey = "wedding.rsvp.draft";
  const { firstName, lastName, rsvpRevision, attending, email, notes, dietaryRequirements } = snapshot.context;
  const identity = JSON.stringify([firstName,lastName,rsvpRevision]);
  const restored = useRef<string | null>(null);
  const clearDraft = () => {
    try { sessionStorage.removeItem(draftKey); } catch { /* Storage may be disabled. */ }
  };
  useEffect(() => {
    if (rsvpRevision === undefined || snapshot.context.stale || (snapshot.matches("success") && snapshot.context.message)) {
      if (snapshot.matches("success") || snapshot.context.stale) clearDraft();
      restored.current = null;
      return;
    }
    if (!snapshot.matches("editingRsvp") || restored.current === identity) return;
    restored.current = identity;
    try {
      const draft = JSON.parse(sessionStorage.getItem(draftKey) ?? "null");
      if (!draft || draft.identity !== identity || Date.now() - draft.time > 3600000) return clearDraft();
      if (!["", "Yes", "No"].includes(draft.attending)) return clearDraft();
      if (![draft.email,draft.notes,draft.dietaryRequirements].every(value => typeof value === "string")) return clearDraft();
      if (!window.confirm("Restore your unsaved RSVP changes from this tab?")) return clearDraft();
      send({ type: "ATTENDING_CHANGED", value: draft.attending });
      for (const field of ["email","notes","dietaryRequirements"] as const) {
        send({ type: "FIELD_CHANGED", field, value: draft[field] });
      }
    } catch { clearDraft(); }
  }, [identity, rsvpRevision, snapshot, send]);

  const remember = (change: object) => {
    if (rsvpRevision === undefined || snapshot.context.stale) return;
    try {
      sessionStorage.setItem(draftKey, JSON.stringify({
        identity, time: Date.now(), attending, email, notes, dietaryRequirements, ...change,
      }));
    } catch { /* The form still works without browser storage. */ }
  };

  const handleFieldChange = (field: CheckInField, value: string) => {
    if (field === "email" || field === "notes" || field === "dietaryRequirements") remember({ [field]: value });
    send({ field, type: "FIELD_CHANGED", value });
  };

  const handleAttendingChange = (value: AttendingSelection) => {
    remember({ attending: value });
    send({ type: "ATTENDING_CHANGED", value });
  };

  const handleLoginSubmit: NonNullable<ComponentProps<"form">["onSubmit"]> = (event) => {
    event.preventDefault();
    send({ type: "SUBMITTED" });
  };

  const handleRsvpSubmit: NonNullable<ComponentProps<"form">["onSubmit"]> = (event) => {
    event.preventDefault();
    send({ type: "RSVP_SUBMITTED" });
  };

  const handleSignOut = () => {
    clearDraft();
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (bypass) {
        url.searchParams.delete("bypass");
        url.searchParams.delete("preview");
        url.searchParams.delete("dev");
        url.searchParams.delete("showHome");
      }
      // Sign-out removes only the guest name params and resets private
      // state; unrelated params are preserved.
      url.search = withoutGuestNamesFromSearch(url.search);
      window.history.replaceState(window.history.state, "", url.toString());
      if (bypass) {
        setBypassDismissed(true);
      }
    } else if (bypass) {
      setBypassDismissed(true);
    }
    send({ type: "RESET" });
  };

  const onAuthenticatedHomeStage =
    snapshot.matches("editingRsvp") ||
    snapshot.matches("submittingRsvp") ||
    snapshot.matches("rsvpFailure") ||
    snapshot.matches("success");

  // After successful authentication, synchronize the URL with the
  // authenticated names while preserving unrelated params. Names in the URL
  // are never authorization; the server already validated the guest before returning stored RSVP values.
  useEffect(() => {
    if (!onAuthenticatedHomeStage || bypass || typeof window === "undefined") {
      return;
    }
    const url = new URL(window.location.href);
    const nextSearch = withGuestNamesInSearch(
      url.search,
      snapshot.context.firstName,
      snapshot.context.lastName,
    );
    if (url.search !== nextSearch) {
      url.search = nextSearch;
      window.history.replaceState(window.history.state, "", url.toString());
    }
  }, [
    onAuthenticatedHomeStage,
    bypass,
    snapshot.context.firstName,
    snapshot.context.lastName,
  ]);

  // Bypass/preview has no authenticated identity, so no actionable RSVP form.
  if (bypass) {
    return <HomeContext.Provider value={<WeddingHomeView
      firstName="Guest"
      onSignOut={handleSignOut}
      rsvpSection={
        <div id="calendar" className="py-8 text-center">
          <WeddingCalendarButton />
        </div>
      }
    />}><Outlet /></HomeContext.Provider>;
  }

  // Auth success immediately lands on the home page with the RSVP section
  // embedded at the bottom. The full page stays visible through
  // saving/error/success; values are preserved for retry and idempotent
  // resubmit.
  if (onAuthenticatedHomeStage) {
    return (
      <GamesProvider key={`${snapshot.context.firstName}:${snapshot.context.lastName}`} firstName={snapshot.context.firstName} lastName={snapshot.context.lastName}><HomeContext.Provider value={<WeddingHomeView
        firstName={snapshot.context.firstName || "Guest"}
        gamesSection={<GamesPanel />}
        onSignOut={handleSignOut}
        rsvpSection={
          <div className="bg-background text-[#37430f]">
          <RsvpSectionView
            calendarAction={snapshot.matches("success") && snapshot.context.message !== null ? <WeddingCalendarButton /> : null}
            attending={snapshot.context.attending}
            email={snapshot.context.email}
            firstName={snapshot.context.firstName}
            isError={snapshot.matches("rsvpFailure")}
            isSubmitting={snapshot.matches("submittingRsvp")}
            message={snapshot.context.message}
            notes={snapshot.context.notes}
            dietaryRequirements={snapshot.context.dietaryRequirements}
            onAttendingChange={handleAttendingChange}
            onFieldChange={handleFieldChange}
            onFormSubmit={handleRsvpSubmit}
          />
          <RelatedGuests firstName={snapshot.context.firstName} lastName={snapshot.context.lastName} sitePassword={snapshot.context.sitePassword} revision={snapshot.context.rsvpRevision} />
          </div>
        }
      />}><Outlet /></HomeContext.Provider></GamesProvider>
    );
  }

  return (
    <CheckInView
      firstName={snapshot.context.firstName}
      isError={snapshot.matches("loginFailure")}
      isSubmitting={snapshot.matches("authenticating")}
      lastName={snapshot.context.lastName}
      message={snapshot.context.message}
      onFieldChange={handleFieldChange}
      onFormSubmit={handleLoginSubmit}
    />
  );
};

export { CheckInPanel };
