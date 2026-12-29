import NetInfo from "@react-native-community/netinfo";
import { randomUUID } from "expo-crypto";
import { sessionStorage } from "@/lib/sessionStorage";
import { supabase } from "@/lib/supabase";
import type { CreateIncidentRequest } from "@/types/incidents";

interface Draft {
  id: string;
  created_at: string;
  values: CreateIncidentRequest;
}
const key = (uid: string) => "pending-reports-" + uid;
const read = async (uid: string): Promise<Draft[]> =>
  JSON.parse((await sessionStorage.getItem(key(uid))) ?? "[]");
const save = (uid: string, items: Draft[]) =>
  items.length
    ? sessionStorage.setItem(key(uid), JSON.stringify(items))
    : sessionStorage.removeItem(key(uid));
let tail = Promise.resolve();
function serial<T>(work: () => Promise<T>) {
  const result = tail.then(work);
  tail = result.then(
    () => {},
    () => {},
  );
  return result;
}
async function send(uid: string, draft: Draft) {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (session?.user.id !== uid) return false;
  const { latitude, longitude, ...details } = draft.values;
  const { error, status } = await supabase.from("incidents").insert({
    ...details,
    location: "POINT(" + longitude + " " + latitude + ")",
    id: draft.id,
    created_at: draft.created_at,
    reported_by: uid,
    status: "active",
    confirmed_count: 0,
  });
  if (!error) return true;
  if (error.code === "23505") {
    const { data } = await supabase
      .from("incidents")
      .select("id")
      .eq("id", draft.id)
      .eq("reported_by", uid)
      .maybeSingle();
    return !!data;
  }
  if (status === 0 || status >= 500 || status === 429) return false;
  throw Error("Report rejected. Check the details and sign-in status.");
}
export function submitReport(uid: string, values: CreateIncidentRequest) {
  return serial(async () => {
    const items = await read(uid);
    if (items.length >= 5) throw Error("Five reports are waiting. Sync or remove them first.");
    const draft = { id: randomUUID(), created_at: new Date().toISOString(), values };
    await save(uid, [...items, draft]);
    let sent = false;
    try {
      const net = await NetInfo.fetch();
      if (net.isConnected !== false && net.isInternetReachable !== false)
        sent = await send(uid, draft);
    } catch (e) {
      if (e instanceof Error && e.message.startsWith("Report rejected")) {
        await save(uid, items);
        throw e;
      }
    }
    if (sent) await save(uid, items);
    return sent;
  });
}
export function syncReports(uid: string) {
  return serial(async () => {
    const pending = await read(uid);
    let sent = 0;
    for (const draft of [...pending]) {
      if (Date.now() - Date.parse(draft.created_at) > 86400000) continue;
      if (await send(uid, draft).catch(() => false)) {
        pending.splice(pending.indexOf(draft), 1);
        sent++;
      }
    }
    if (sent) await save(uid, pending);
    return { sent, pending: pending.length };
  });
}
export const discardPending = (uid: string) => serial(() => save(uid, []));
