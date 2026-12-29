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
    // The same transaction that records the walk event enqueues its pushes.
    const { data: queued, error: countError } = await db.rpc("push_count", {
      wid: walkId,
      dispatch: dispatchKey,
    });
    if (countError) throw countError;
    return Response.json({ queued });
  } catch {
    return new Response("Unable to process push request", { status: 500 });
  }
});
