import { useState, useEffect } from "react";
import * as Location from "expo-location";
import { AppState } from "react-native";
import { WALK_CONFIG } from "@/constants/walk";
import { walkService } from "@/services/walk.service";

export const useLocationTracking = (walkId: string | null, isActive: boolean) => {
  const [foreground, setForeground] = useState(AppState.currentState !== "background");
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "background") setForeground(false);
      if (state === "active") setForeground(true);
    });
    return () => subscription.remove();
  }, []);
  const [currentLocation, setCurrentLocation] = useState<LiveLocation | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    setCurrentLocation(null);
    setError(null);
    if (!walkId || !isActive || !foreground) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const update = async () => {
      try {
        const location = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.High,
        });
        if (cancelled) return;
        const live: LiveLocation = {
          latitude: location.coords.latitude,
          longitude: location.coords.longitude,
          accuracy: location.coords.accuracy ?? undefined,
          timestamp: location.timestamp,
        };
        setCurrentLocation(live);
        const status = await walkService.updateLastLocation(walkId, live);
        if (status === "ended" && !cancelled) {
          setError("This walk has ended. Return to Home.");
          cancelled = true;
          return;
        }
        if (status === "stale" && !cancelled && Math.abs(Date.now() - live.timestamp) > 120000) {
          setError("Waiting for a fresh GPS fix.");
          return;
        }
        if (!cancelled) setError(null);
      } catch {
        if (!cancelled)
          setError("Location sharing failed. Check your connection and location settings.");
      } finally {
        if (!cancelled) timer = setTimeout(update, WALK_CONFIG.LOCATION_UPDATE_INTERVAL);
      }
    };
    Location.requestForegroundPermissionsAsync()
      .then(({ status }) => {
        if (cancelled) return;
        if (status !== "granted") setError("Location permission denied. Sharing is paused.");
        else void update();
      })
      .catch(() => {
        if (!cancelled) setError("Unable to request location permission.");
      });
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [walkId, isActive, foreground]);
  return { currentLocation, error };
};
