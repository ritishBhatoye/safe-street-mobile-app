import { supabase } from "@/lib/supabase";
import { parseIncidentLocation } from "@/utils/incidentLocation";
import * as Location from "expo-location";
import type { Incident } from "@/types/incidents";

const priority = { safe: "low", caution: "medium", danger: "high", critical: "critical" } as const;

export const homeService = {
  async getCurrentLocation(): Promise<Location.LocationObject | null> {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") return null;
      return await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    } catch {
      return null;
    }
  },

  calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const rad = Math.PI / 180;
    const a =
      Math.sin(((lat2 - lat1) * rad) / 2) ** 2 +
      Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lon2 - lon1) * rad) / 2) ** 2;
    return 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, a)));
  },

  async getNearbyIncidents(
    latitude: number,
    longitude: number,
    radiusKm = 5,
  ): Promise<NearbyIncidentType[]> {
    const { data, error } = await supabase.rpc("nearby_incidents", {
      lat: latitude,
      long: longitude,
      radius_km: radiusKm,
    });
    if (error) throw error;
    const since = Date.now() - 7 * 86400000;
    return (data || [])
      .flatMap((row: Incident) => {
        const coords = parseIncidentLocation(row.location);
        if (!coords || row.status !== "active" || Date.parse(row.created_at) < since) return [];
        return [
          {
            id: row.id,
            title: row.title,
            type: row.type,
            priority: priority[row.severity] || "medium",
            location: row.address || row.city || "Reported location",
            ...coords,
            created_at: row.created_at,
            distance: this.calculateDistance(
              latitude,
              longitude,
              coords.latitude,
              coords.longitude,
            ),
          },
        ];
      })
      .sort((a: NearbyIncidentType, b: NearbyIncidentType) => a.distance! - b.distance!);
  },

  async getHotspots(latitude: number, longitude: number, radiusKm = 10): Promise<HotspotType[]> {
    const reports = await this.getNearbyIncidents(latitude, longitude, radiusKm);
    const groups = new Map<string, HotspotType>();
    for (const report of reports) {
      const key = `${report.latitude.toFixed(2)},${report.longitude.toFixed(2)}`;
      const existing = groups.get(key);
      if (existing) existing.incident_count++;
      else
        groups.set(key, {
          location: report.location,
          latitude: report.latitude,
          longitude: report.longitude,
          incident_count: 1,
          distance: report.distance,
        });
    }
    return Array.from(groups.values())
      .filter((group) => group.incident_count >= 3)
      .sort((a, b) => b.incident_count - a.incident_count)
      .slice(0, 3);
  },

  async getCommunityActivity(): Promise<CommunityActivityType> {
    const since = new Date(Date.now() - 86400000).toISOString();
    const { count, error } = await supabase
      .from("incidents")
      .select("id", { count: "exact", head: true })
      .gte("created_at", since);
    if (error) throw error;
    const { data } = await supabase.rpc("daily_confirms");
    return { new_reports_24h: count ?? 0, confirmations_24h: data ?? null };
  },

  async getSafetyScore(latitude: number, longitude: number): Promise<SafetyScoreType | null> {
    const incidents = await this.getNearbyIncidents(latitude, longitude, 2);
    // No reports does not mean a location is safe.
    if (incidents.length === 0) return null;
    const weights = { critical: 2, high: 1.5, medium: 1, low: 0.5 };
    const score = Math.max(
      0,
      Math.round(
        100 -
          incidents.reduce(
            (sum, incident) =>
              sum + weights[incident.priority] * (incident.distance! < 1 ? 1.5 : 1) * 5,
            0,
          ),
      ),
    );
    const [location] = await Location.reverseGeocodeAsync({ latitude, longitude }).catch(() => []);
    return {
      score,
      location: location?.city || location?.district || "Current location",
      trend: "unknown",
    };
  },
};
