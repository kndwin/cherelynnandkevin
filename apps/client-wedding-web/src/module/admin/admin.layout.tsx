import "@fontsource-variable/inter/index.css";
import "./admin.css";
import { createContext, useLayoutEffect, useCallback, useContext, useEffect, useState, type ComponentProps } from "react";
import { LayoutDashboard, Users, Activity, RefreshCw, LogOut } from "lucide-react";
import { Link, Outlet } from "@tanstack/react-router";
import { toast } from "sonner";

import { AdminApiError, adminLogin, adminLogout, adminSession } from "./admin.api.ts";
import { AdminLoginView } from "./admin.ui.tsx";

const SessionContext = createContext<(message: string) => void>(() => {});
export const useAdminSession = () => useContext(SessionContext);

export function AdminLayout() {
  // Include menus and dialogs rendered in portals outside the route tree.
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = "admin";
    return () => { delete document.documentElement.dataset.theme; };
  }, []);
  const [authenticated, setAuthenticated] = useState(false);
  const [checking, setChecking] = useState(true);
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const expireSession = useCallback((reason: string) => {
    setAuthenticated(false);
    setMessage(reason);
  }, []);

  useEffect(() => {
    let active = true;
    void adminSession().then(() => {
      if (active) setAuthenticated(true);
    }).catch((error: unknown) => {
      if (active && !(error instanceof AdminApiError && error.status === 401)) {
        setMessage(error instanceof Error ? error.message : "Could not check admin session.");
      }
    }).finally(() => { if (active) setChecking(false); });
    return () => { active = false; };
  }, []);

  const login: NonNullable<ComponentProps<"form">["onSubmit"]> = (event) => {
    event.preventDefault();
    setSubmitting(true);
    setMessage(null);
    void adminLogin(password).then(() => {
      setPassword("");
      setAuthenticated(true);
    }).catch((error: unknown) => {
      setMessage(error instanceof Error ? error.message : "Could not sign in.");
    }).finally(() => setSubmitting(false));
  };

  const logout = () => {
    setSubmitting(true);
    void adminLogout().then(() => {
      setAuthenticated(false);
      setMessage(null);
      toast.success("Logged out");
    }).catch((error: unknown) => {
      toast.error(error instanceof Error ? error.message : "Could not log out.");
    }).finally(() => setSubmitting(false));
  };

  if (checking) return <main className="grid min-h-screen place-items-center bg-background text-foreground"><p role="status" className="text-sm">Loading admin…</p></main>;
  if (!authenticated) return <AdminLoginView isError={message !== null} isSubmitting={submitting} message={message} onFormSubmit={login} onPasswordChange={setPassword} password={password} />;

  return <SessionContext.Provider value={expireSession}>
    <main className="min-h-screen bg-background text-foreground md:grid md:grid-cols-[190px_minmax(0,1fr)]">
      <aside className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b bg-card px-4 py-4 md:border-r md:border-b-0 md:h-screen md:flex-col md:items-stretch md:justify-start md:py-8">
        <div className="md:mb-7 md:px-3"><div className="font-serif text-2xl text-primary">C &amp; K</div><span className="text-[10px] uppercase tracking-[.22em] text-muted-foreground">4 September 2027</span></div>
        <nav aria-label="Admin navigation" className="order-last flex w-full gap-1 overflow-auto md:order-none md:flex-col">
          {([
            ["/admin","Overview",LayoutDashboard], ["/admin/guests","Guests",Users],
            ["/admin/operations","Operations",Activity], ["/admin/syncs","Syncs",RefreshCw],
          ] as const).map(([to,label,Icon]) => <Link key={to} to={to} activeOptions={{exact:to !== "/admin/guests", includeSearch:false}} className="flex flex-1 items-center justify-center gap-3 rounded-lg p-2 text-xs hover:bg-muted md:justify-start md:p-3 md:text-sm" activeProps={{className:"bg-accent text-accent-foreground font-semibold"}}><Icon className="hidden size-4 md:block"/>{label}</Link>)}
        </nav>
        <button className="flex items-center gap-2 text-sm md:mt-auto md:p-3" disabled={submitting} onClick={logout}><LogOut size={16}/>Log out</button>
      </aside>
      <div className="mx-auto w-full min-w-0 max-w-[1500px] p-4 md:p-6 xl:p-10"><Outlet /></div>
    </main>
  </SessionContext.Provider>;
}
