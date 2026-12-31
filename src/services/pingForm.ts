import { AuthorizationError, type SessionUser } from "@/middleware/auth/guards";
import { PING_TYPE_LABEL, type PingableKind } from "@/services/pings";
import { ownsPendingPingableRequest } from "@/services/queries/pings";

const PINGABLE_KINDS = Object.keys(PING_TYPE_LABEL) as PingableKind[];

export async function readPings(
  formData: FormData,
  user: SessionUser,
): Promise<{ pingType: PingableKind; pingId: string }[]> {
  const types = formData.getAll("pingType");
  const ids = formData.getAll("pingId");
  if (types.length !== ids.length) throw new AuthorizationError();

  const pings: { pingType: PingableKind; pingId: string }[] = [];
  for (let i = 0; i < types.length; i++) {
    const typeRaw = types[i];
    const idRaw = ids[i];
    if (!PINGABLE_KINDS.includes(typeRaw as PingableKind)) {
      throw new AuthorizationError();
    }
    const pingType = typeRaw as PingableKind;
    const pingId = String(idRaw);
    const owns = await ownsPendingPingableRequest(user, pingType, pingId);
    if (!owns) throw new AuthorizationError();
    pings.push({ pingType, pingId });
  }
  return pings;
}
