import { supabase } from "@/lib/supabase";

export const walkService = {
  // Create a new walk
  async createWalk(data: CreateWalkRequest): Promise<Walk> {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error("Not authenticated");

    const { data: walk, error } = await supabase
      .rpc("create_walk", {
        destination: data.destination_address,
        dest_lat: data.destination_lat,
        dest_lng: data.destination_lng,
        duration_minutes: data.estimated_duration ?? null,
        watchers: data.watchers ?? [],
      })
      .single();
    if (error) throw error;
    return walk as Walk;
  },

  // Start the walk (update with starting location)
  async startWalk(data: StartWalkRequest): Promise<Walk> {
    const { data: walk, error } = await supabase
      .from("walks")
      .update({
        start_lat: data.start_lat,
        start_lng: data.start_lng,
        start_address: data.start_address,
        last_lat: data.start_lat,
        last_lng: data.start_lng,
        last_location_update: new Date().toISOString(),
        started_at: new Date().toISOString(),
      })
      .eq("id", data.walk_id)
      .eq("status", "active")
      .is("started_at", null)
      .select()
      .single();

    if (error) throw error;

    // Create started checkpoint
    await this.createCheckpoint(data.walk_id, "started", data.start_lat, data.start_lng).catch(
      () => {},
    );

    // Send notifications to watchers
    await this.notifyWatchersWalkStarted(data.walk_id, walk);

    return walk;
  },

  // Update last known location (not stored historically)
  async updateLastLocation(walkId: string, location: LiveLocation): Promise<void> {
    const { error } = await supabase
      .from("walks")
      .update({
        last_lat: location.latitude,
        last_lng: location.longitude,
        last_location_update: new Date().toISOString(),
      })
      .eq("id", walkId)
      .in("status", ["active", "alert"])
      .select("id")
      .single();

    if (error) throw error;
  },

  // Complete walk
  async completeWalk(walkId: string): Promise<Walk> {
    const { data: walk, error } = await supabase
      .from("walks")
      .update({
        status: "completed",
        completed_at: new Date().toISOString(),
      })
      .eq("id", walkId)
      .in("status", ["active", "alert"])
      .select()
      .single();

    if (error) throw error;

    // Create arrived checkpoint
    await this.createCheckpoint(walkId, "arrived").catch(() => {});

    // Send notifications to watchers
    await this.notifyWatchersCompleted(walkId);

    return walk;
  },

  // Cancel walk
  async cancelWalk(walkId: string): Promise<Walk> {
    const { data: walk, error } = await supabase
      .from("walks")
      .update({
        status: "cancelled",
        completed_at: new Date().toISOString(),
      })
      .eq("id", walkId)
      .in("status", ["active", "alert"])
      .select()
      .single();

    if (error) throw error;
    return walk;
  },

  // Get active walk for user
  async getActiveWalk(): Promise<Walk | null> {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return null;

    const { data, error } = await supabase
      .from("walks")
      .select("*")
      .eq("user_id", user.id)
      .in("status", ["active", "alert"])
      .order("started_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) throw error;
    return data;
  },

  // Get walk by ID (for watchers)
  async getWalk(walkId: string): Promise<Walk> {
    const { data, error } = await supabase.from("walks").select("*").eq("id", walkId).single();

    if (error) throw error;
    return data;
  },

  // Get watchers for a walk
  async getWatchers(walkId: string): Promise<WalkWatcher[]> {
    const { data, error } = await supabase.from("walk_watchers").select("*").eq("walk_id", walkId);

    if (error) throw error;
    return data || [];
  },

  // Create alert
  async createAlert(walkId: string, alertType: AlertType, message: string): Promise<WalkAlert> {
    const { data, error } = await supabase
      .rpc("create_walk_alert", {
        target_walk_id: walkId,
        kind: alertType,
        alert_message: message,
      })
      .single();
    if (error) throw error;
    await this.notifyWatchersAlert(walkId, alertType, message);
    return data as WalkAlert;
  },

  // Get alerts for a walk
  async getAlerts(walkId: string): Promise<WalkAlert[]> {
    const { data, error } = await supabase
      .from("walk_alerts")
      .select("*")
      .eq("walk_id", walkId)
      .order("created_at", { ascending: false });

    if (error) throw error;
    return data || [];
  },

  // Create checkpoint
  async createCheckpoint(
    walkId: string,
    type: CheckpointType,
    lat?: number,
    lng?: number,
  ): Promise<WalkCheckpoint> {
    const { data, error } = await supabase
      .from("walk_checkpoints")
      .insert({
        walk_id: walkId,
        checkpoint_type: type,
        lat,
        lng,
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  // Push requests are authenticated on the server; delivery is best effort.
  async notifyWatchersWalkStarted(walkId: string, _walk: Walk): Promise<void> {
    await this.notify(walkId, "walk_started");
  },
  async notifyWatchersAlert(
    walkId: string,
    _alertType: AlertType,
    _message: string,
  ): Promise<void> {
    await this.notify(walkId, "walk_alert");
  },
  async notifyWatchersCompleted(walkId: string): Promise<void> {
    await this.notify(walkId, "walk_completed");
  },
  async notify(walkId: string, event: string): Promise<void> {
    try {
      const { error } = await supabase.functions.invoke("walk-notifications", {
        body: { walkId, event },
      });
      if (error) console.warn("Push delivery not confirmed:", error.message);
    } catch {
      console.warn("Push delivery not confirmed");
    }
  },
};
