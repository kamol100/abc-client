import "server-only";
import { auth } from "@/auth/auth";
import { accountKindFromToken } from "@/lib/auth/account-kind";
import { ANONYMOUS_HELP_ACTOR, helpActorFromSettings, type HelpActor } from "@/lib/help/authorization";

function sessionToken(session: unknown): string | null {
  if (!session || typeof session !== "object" || !("token" in session)) return null;
  const token = session.token;
  return typeof token === "string" && token !== "" ? token : null;
}

export async function loadHelpActor(): Promise<HelpActor> {
  const session = await auth();
  // A subscriber has no staff settings; `/user-settings` would refuse the token.
  if (accountKindFromToken(session) === "client") return ANONYMOUS_HELP_ACTOR;
  const token = sessionToken(session);
  const base = process.env.NEXTAPI_URL;
  if (!token || !base) return ANONYMOUS_HELP_ACTOR;
  try {
    const response = await fetch(`${base}/api/v1/user-settings`, {
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
        "X-Requested-With": "XMLHttpRequest",
      },
      cache: "no-store",
    });
    if (!response.ok) return ANONYMOUS_HELP_ACTOR;
    return helpActorFromSettings(await response.json());
  } catch {
    return ANONYMOUS_HELP_ACTOR;
  }
}
