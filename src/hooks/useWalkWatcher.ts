import { useState, useEffect } from "react";
import { walkService } from "@/services/walk.service";
import { WALK_CONFIG } from "@/constants/walk";

export const useWalkWatcher = (walkId: string) => {
  const [walk, setWalk] = useState<Walk | null>(null);
  const [liveLocation, setLiveLocation] = useState<LiveLocation | null>(null);
  const [watchers, setWatchers] = useState<WalkWatcher[]>([]);
  const [alerts, setAlerts] = useState<WalkAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    setLoading(true);
    setWalk(null);
    setAlerts([]);
    setWatchers([]);
    setError(null);
    setLiveLocation(null);
    let ended = false;
    const refresh = async () => {
      try {
        const [data, members, events] = await Promise.all([
          walkService.getWalk(walkId),
          walkService.getWatchers(walkId),
          walkService.getAlerts(walkId),
        ]);
        if (stopped) return;
        ended = data.status === "completed" || data.status === "cancelled";
        setWalk(data);
        setWatchers(members);
        setAlerts(events);
        setLiveLocation(
          data.last_lat != null && data.last_lng != null
            ? {
                latitude: data.last_lat,
                longitude: data.last_lng,
                timestamp: data.last_location_update ? Date.parse(data.last_location_update) : 0,
              }
            : null,
        );
        setError(null);
      } catch {
        if (!stopped) setError("Unable to load walk. Check access and connection.");
      } finally {
        if (!stopped) {
          setLoading(false);
          if (!ended) timer = setTimeout(refresh, WALK_CONFIG.LOCATION_UPDATE_INTERVAL);
        }
      }
    };
    void refresh();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [walkId]);
  return { walk, liveLocation, watchers, alerts, loading, error };
};
