import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export function AdminEmpty({ icon: Icon, title, description, children }: {
  icon: LucideIcon;
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return <div className="flex flex-col items-center rounded-xl border bg-card px-5 py-14 text-center">
    <div className="mb-4 grid size-12 place-items-center rounded-full bg-accent text-accent-foreground">
      <Icon size={23} strokeWidth={1.7} aria-hidden />
    </div>
    <div role="status">
      <h3 className="text-base font-semibold tracking-tight">{title}</h3>
      <p className="mx-auto mt-1 max-w-sm text-sm leading-6 text-muted-foreground">{description}</p>
    </div>
    {children && <div className="mt-5">{children}</div>}
  </div>;
}
