import { useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Button } from "../../components/ui/button";
import { accountMessages } from "../../messages/account";
import { type TeamApi } from "./api";

export function JoinRequestPanel({ api }: { api: TeamApi }) {
  const router = useRouter();
  const [taxiParkName, setTaxiParkName] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let active = true;
    void api
      .readJoinRequest()
      .then((request) => {
        if (active) {
          setTaxiParkName(request?.taxiParkName ?? null);
        }
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [api]);

  if (!taxiParkName) {
    return null;
  }

  return (
    <div className="mt-6">
      <p className="font-sans text-body tracking-body text-foreground">{accountMessages.joinRequest(taxiParkName)}</p>
      <Button
        type="button"
        className="mt-4"
        disabled={pending}
        onClick={() => {
          setPending(true);
          void api
            .confirmJoinRequest()
            .then(async () => {
              setTaxiParkName(null);
              await router.invalidate();
            })
            .catch(() => undefined)
            .finally(() => setPending(false));
        }}
      >
        {accountMessages.confirmJoin}
      </Button>
    </div>
  );
}
