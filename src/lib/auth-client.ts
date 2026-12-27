import { createAuthClient } from "better-auth/react";
import { paths } from "../routes/paths";

export const authClient = createAuthClient({
  baseURL: window.location.origin,
});

export function signInWithYandex() {
  return authClient.signIn.social({
    provider: "yandex",
    callbackURL: `${window.location.origin}${paths.account}`,
  });
}
