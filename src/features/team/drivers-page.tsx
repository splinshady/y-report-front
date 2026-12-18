import { Link } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { AccountAvatar } from "../../components/ui/avatar";
import { Button } from "../../components/ui/button";
import { FieldLabel } from "../../components/ui/field-label";
import { Input } from "../../components/ui/input";
import { PageTitle, textLinkClassName } from "../../components/ui/type";
import { paths } from "../../routes/paths";
import { driverQueryError, type Driver, type DriverLists, type TeamApi } from "./api";
import { teamMessages } from "./messages";

const emptyLists: DriverLists = { current: [], former: [], requested: [] };

const driverTabs = [
  { id: "current", label: teamMessages.current },
  { id: "former", label: teamMessages.former },
  { id: "requested", label: teamMessages.requested },
] as const;

type DriverTab = (typeof driverTabs)[number]["id"];

function fieldMessage(error: unknown): string | null {
  if (!(error instanceof Error)) {
    return null;
  }
  if (error.message === "invalid") {
    return teamMessages.invalid;
  }
  if (error.message === "missing") {
    return teamMessages.missing;
  }
  if (error.message === "conflict") {
    return teamMessages.conflict;
  }
  if (error.message === "pending") {
    return teamMessages.pending;
  }
  return null;
}

function DriverCard({ driver, action }: { driver: Driver; action: ReactNode }) {
  const displayName = [driver.firstName, driver.lastName].filter(Boolean).join(" ");

  return (
    <li className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 shadow-sm sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-center gap-4">
        <span className="rounded-full ring-2 ring-border">
          <AccountAvatar name={displayName} image={driver.image} size="account" labelled={false} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-sans text-base font-semibold tracking-tight text-foreground">{displayName}</p>
          <p className="mt-1 truncate font-sans text-sm text-muted-foreground">{driver.phone ?? ""}</p>
          <p className="truncate font-sans text-sm text-muted-foreground">{driver.email}</p>
        </div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </li>
  );
}

export function DriversPage({ api, actorUserId }: { api: TeamApi; actorUserId?: string }) {
  const [lists, setLists] = useState<DriverLists>(emptyLists);
  const [tab, setTab] = useState<DriverTab>("current");
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void api
      .list()
      .then((loaded) => {
        if (active) {
          setLists(loaded);
        }
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [api]);

  async function reload() {
    setLists(await api.list());
  }

  async function submitAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (driverQueryError(query)) {
      setMessage(teamMessages.invalid);
      return;
    }

    try {
      await api.add(query);
      setQuery("");
      setMessage(null);
      setTab("requested");
      await reload();
    } catch (error) {
      const text = fieldMessage(error);
      if (text) {
        setMessage(text);
      }
    }
  }

  async function exclude(userId: string) {
    try {
      await api.exclude(userId);
      setMessage(null);
      await reload();
    } catch (error) {
      const text = fieldMessage(error);
      if (text) {
        setMessage(text);
      }
    }
  }

  async function returnDriver(userId: string) {
    try {
      await api.returnDriver(userId);
      setMessage(null);
      setTab("requested");
      await reload();
    } catch (error) {
      const text = fieldMessage(error);
      if (text) {
        setMessage(text);
      }
    }
  }

  const visible = lists[tab];

  return (
    <>
      <Link to={paths.settings} className={`inline-flex min-h-touch items-center ${textLinkClassName}`}>
        {teamMessages.backToSettings}
      </Link>
      <PageTitle className="mt-4">{teamMessages.title}</PageTitle>
      <form className="mt-6 flex flex-col gap-4" onSubmit={(event) => void submitAdd(event)}>
        <div className="grid gap-1.5">
          <FieldLabel htmlFor="driver-query">{teamMessages.query}</FieldLabel>
          <Input id="driver-query" value={query} onChange={(event) => setQuery(event.target.value)} />
        </div>
        <Button type="submit">{teamMessages.add}</Button>
        {message ? <p className="font-sans text-body tracking-body text-foreground">{message}</p> : null}
      </form>
      <div role="tablist" aria-label={teamMessages.title} className="mt-8 grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
        {driverTabs.map((item) => {
          const selected = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-label={item.label}
              className={`inline-flex min-h-touch flex-col items-center justify-center rounded-lg px-2 py-2 text-center font-sans text-sm leading-tight ${
                selected ? "bg-background font-medium text-foreground shadow-sm" : "text-muted-foreground"
              }`}
              onClick={() => setTab(item.id)}
            >
              <span>{item.label}</span>
              <span className="mt-0.5 text-xs tabular-nums" aria-hidden>
                {lists[item.id].length}
              </span>
            </button>
          );
        })}
      </div>
      {visible.length === 0 ? (
        <p className="mt-4 rounded-2xl border border-dashed border-border px-4 py-10 text-center font-sans text-sm text-muted-foreground">
          {teamMessages.empty}
        </p>
      ) : (
        <ul className="mt-4 flex flex-col gap-3" role="tabpanel">
          {visible.map((driver) => (
            <DriverCard
              key={driver.userId}
              driver={driver}
              action={
                tab === "current" && driver.userId !== actorUserId ? (
                  <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={() => void exclude(driver.userId)}>
                    {teamMessages.exclude}
                  </Button>
                ) : tab === "former" ? (
                  <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={() => void returnDriver(driver.userId)}>
                    {teamMessages.returnDriver}
                  </Button>
                ) : null
              }
            />
          ))}
        </ul>
      )}
    </>
  );
}
