import { Link } from "@tanstack/react-router";
import { Calendar, FileText, Settings, User } from "lucide-react";
import { navigationMessages } from "../messages/navigation";
import { paths } from "../routes/paths";
import { pageGutterClassName } from "./page-layout";
import { controlClassName } from "../lib/interactive";

const navItemClassName =
  `flex min-h-touch min-w-0 flex-1 flex-col items-center justify-center gap-0.5 whitespace-nowrap sm:flex-none sm:flex-row ${controlClassName} hover:text-foreground`;

const tabs = [
  { to: paths.schedule, label: navigationMessages.schedule, icon: Calendar },
  { to: paths.reports, label: navigationMessages.reports, icon: FileText },
  { to: paths.settings, label: navigationMessages.settings, icon: Settings },
  { to: paths.account, label: navigationMessages.account, icon: User },
] as const;

export function AppNav() {
  return (
    <nav
      aria-label={navigationMessages.menu}
      className={`flex w-full flex-nowrap items-center border-t border-border bg-background pb-[env(safe-area-inset-bottom)] font-sans text-xs sm:border-t-0 sm:border-b sm:gap-x-6 sm:pb-0 sm:pt-[env(safe-area-inset-top)] ${pageGutterClassName}`}
    >
      <div className="flex min-w-0 flex-1 flex-nowrap sm:gap-x-6">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <Link
              key={tab.to}
              to={tab.to}
              className={navItemClassName}
              activeProps={{ className: "font-medium text-foreground" }}
              inactiveProps={{ className: "text-muted-foreground" }}
            >
              <Icon className="size-5 sm:hidden" aria-hidden />
              {tab.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
