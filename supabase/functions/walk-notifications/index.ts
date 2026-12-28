import { createClient } from "npm:@supabase/supabase-js@2.78.0";

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const token = req.headers.get("Authorization")?.replace(/^Bearer /i, "");
  if (!token) return new Response("Unauthorized", { status: 401 });
  const db = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    {
      auth: { persistSession: false, autoRefreshToken: false },
    },
  );
  const {
    data: { user },
    error: authError,
  } = await db.auth.getUser(token);
  if (!user || authError) return new Response("Unauthorized", { status: 401 });
  try {
    const { walkId, event } = await req.json();
    if (
      typeof walkId !== "string" ||
      !["walk_started", "walk_alert", "walk_completed"].includes(event)
    ) {
      return new Response("Invalid request", { status: 400 });
    }
    const { data: walk, error } = await db
      .from("walks")
      .select("id,status,started_at")
      .eq("id", walkId)
      .eq("user_id", user.id)
      .single();
    if (error || !walk) return new Response("Forbidden", { status: 403 });
    const expected = { walk_started: "active", walk_alert: "alert", walk_completed: "completed" }[
      event as string
    ];
    if (walk.status !== expected || !walk.started_at)
      return new Response("Invalid walk state", { status: 409 });
    const { data: watchers, error: watcherError } = await db
      .from("walk_watchers")
      .select("watcher_user_id")
      .eq("walk_id", walkId);
    if (watcherError) throw watcherError;
    const ids = (watchers || []).map((w) => w.watcher_user_id).filter(Boolean);
    if (!ids.length) return Response.json({ queued: 0 });
    const { data: profiles, error: profileError } = await db
      .from("profiles")
      .select("push_token")
      .in("id", ids);
    if (profileError) throw profileError;
    const tokens = [
      ...new Set(
        (profiles || [])
          .map((p) => p.push_token)
          .filter(
            (t) => typeof t === "string" && /^(ExponentPushToken|ExpoPushToken)\[.+\]$/.test(t),
          ),
      ),
    ];
    if (!tokens.length) return Response.json({ queued: 0 });
    // Bind each SOS to a real alert. Retries of the same alert share a dispatch key.
    let dispatchKey = event;
    if (event === "walk_alert") {
      const { data: alert, error: alertError } = await db
        .from("walk_alerts")
        .select("id")
        .eq("walk_id", walkId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (alertError || !alert) return new Response("Missing alert", { status: 409 });
      dispatchKey = "walk_alert:" + alert.id;
    }
    const { error: claimError } = await db
      .from("walk_push_dispatches")
      .insert({ walk_id: walkId, event: dispatchKey });
    if (claimError?.code === "23505") return Response.json({ queued: 0, duplicate: true });
    if (claimError) throw claimError;
    const title =
      event === "walk_alert"
        ? "Walk alert"
        : event === "walk_completed"
          ? "Walk ended"
          : "Walk started";
    const response = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        tokens.map((to) => ({
          to,
          title,
          body: "Open Safe Street to see the walk status.",
          sound: "default",
          channelId: event === "walk_alert" ? "walk-alerts" : "walk-updates",
          data: { type: event, walkId },
        })),
      ),
    });
    if (!response.ok) return new Response("Push provider failed", { status: 502 });
    const result = await response.json();
    const tickets = Array.isArray(result.data) ? result.data : [];
    return Response.json({
      queued: tickets.filter((ticket: { status: string }) => ticket.status === "ok").length,
    });
  } catch {
    return new Response("Unable to process push request", { status: 500 });
  }
});
