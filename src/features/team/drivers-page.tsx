import { Link } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Button } from "../../components/ui/button";
import { FieldLabel } from "../../components/ui/field-label";
import { Input } from "../../components/ui/input";
import { PageTitle, textLinkClassName } from "../../components/ui/type";
import { paths } from "../../routes/paths";
import { driverQueryError, type Driver, type DriverLists, type TeamApi } from "./api";
import { teamMessages } from "./messages";

const emptyLists: DriverLists = { current: [], former: [] };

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
  return null;
}

function DriverLine({ driver, action }: { driver: Driver; action: ReactNode }) {
  return (
    <li className="flex flex-col gap-2">
      <p className="font-sans text-body tracking-body text-foreground">{driver.name}</p>
      <p className="font-sans text-body tracking-body text-muted-foreground">{driver.phone ?? ""}</p>
      <p className="font-sans text-body tracking-body text-muted-foreground">{driver.email}</p>
      {action}
    </li>
  );
}

export function DriversPage({ api }: { api: TeamApi }) {
  const [lists, setLists] = useState<DriverLists>(emptyLists);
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
      await reload();
    } catch (error) {
      const text = fieldMessage(error);
      if (text) {
        setMessage(text);
      }
    }
  }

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
      <section className="mt-6">
        <h2 className="font-sans text-body font-medium tracking-body text-foreground">{teamMessages.current}</h2>
        <ul className="mt-3 flex flex-col gap-4">
          {lists.current.map((driver) => (
            <DriverLine
              key={driver.userId}
              driver={driver}
              action={
                <Button type="button" onClick={() => void exclude(driver.userId)}>
                  {teamMessages.exclude}
                </Button>
              }
            />
          ))}
        </ul>
      </section>
      <section className="mt-6">
        <h2 className="font-sans text-body font-medium tracking-body text-foreground">{teamMessages.former}</h2>
        <ul className="mt-3 flex flex-col gap-4">
          {lists.former.map((driver) => (
            <DriverLine
              key={driver.userId}
              driver={driver}
              action={
                <Button type="button" onClick={() => void returnDriver(driver.userId)}>
                  {teamMessages.returnDriver}
                </Button>
              }
            />
          ))}
        </ul>
      </section>
    </>
  );
}
