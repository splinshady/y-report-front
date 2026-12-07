import { Link } from "@tanstack/react-router";
import { authClient } from "../lib/auth-client";
import { accountMessages } from "../messages/account";
import { navigationMessages } from "../messages/navigation";
import { paths } from "../routes/paths";
import { ThemeSwitch } from "./theme-switch";
import { AccountAvatar } from "./ui/avatar";
import { pageGutterClassName } from "./page-layout";
import { controlClassName } from "../lib/interactive";

const navItemClassName =
  `flex min-h-touch min-w-0 flex-1 items-center justify-center whitespace-nowrap sm:flex-none ${controlClassName} hover:text-foreground`;

export function AppNav({ hasTaxiPark }: { hasTaxiPark: boolean }) {
  const { data } = authClient.useSession();
  const name = data?.user.name;
  const avatarLabel = name ? accountMessages.avatar(name) : accountMessages.avatarFallback;

  return (
    <nav
      aria-label={navigationMessages.menu}
      className={`flex w-full flex-nowrap items-center border-b border-border bg-background font-sans text-xs sm:gap-x-6 ${pageGutterClassName}`}
      style={{ paddingTop: "env(safe-area-inset-top)" }}
    >
      <div className="flex min-w-0 flex-1 flex-nowrap sm:gap-x-6">
      <Link
        to={paths.home}
        activeOptions={{ exact: true }}
        className={navItemClassName}
        activeProps={{ className: "font-medium text-foreground" }}
        inactiveProps={{ className: "text-muted-foreground" }}
      >
        {navigationMessages.home}
      </Link>
      {hasTaxiPark ? (
        <Link
          to={paths.schedule}
          className={navItemClassName}
          activeProps={{ className: "font-medium text-foreground" }}
          inactiveProps={{ className: "text-muted-foreground" }}
        >
          {navigationMessages.schedule}
        </Link>
      ) : null}
      {hasTaxiPark ? (
        <Link
          to={paths.reports}
          className={navItemClassName}
          activeProps={{ className: "font-medium text-foreground" }}
          inactiveProps={{ className: "text-muted-foreground" }}
        >
          {navigationMessages.reports}
        </Link>
      ) : null}
      <Link
        to={paths.settings}
        className={navItemClassName}
        activeProps={{ className: "font-medium text-foreground" }}
        inactiveProps={{ className: "text-muted-foreground" }}
      >
        {navigationMessages.settings}
      </Link>
      <Link
        to={paths.account}
        className={navItemClassName}
        activeProps={{ className: "font-medium text-foreground" }}
        inactiveProps={{ className: "text-muted-foreground" }}
      >
        {navigationMessages.account}
      </Link>
      </div>
      <ThemeSwitch compact />
      <Link
        to={paths.account}
        aria-label={avatarLabel}
        className={`ml-2 flex min-h-touch shrink-0 items-center ${controlClassName}`}
      >
        <AccountAvatar name={name} image={data?.user.image} size="menu" labelled={false} />
      </Link>
    </nav>
  );
}
