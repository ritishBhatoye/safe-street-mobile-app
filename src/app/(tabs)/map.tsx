import React, { useState, useCallback, useRef } from "react";
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import MapView, { Circle, Marker, PROVIDER_DEFAULT, Region } from "react-native-maps";
import * as Location from "expo-location";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "@/lib/supabase";
import { parseIncidentLocation } from "@/utils/incidentLocation";
import { useScreenRefresh } from "@/hooks/useScreenRefresh";
import { useRouter } from "expo-router";
import { homeService } from "@/services/home.service";
import { Incident } from "@/types/incidents";

export default function MapScreen() {
  const mapRef = useRef<MapView>(null);
  const [location, setLocation] = useState<Location.LocationObject | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [loadingIncidents, setLoadingIncidents] = useState(false);

  const router = useRouter();
  const revision = useRef(0);
  const [hotspots, setHotspots] = useState<HotspotType[]>([]);
  const load = useCallback(async () => {
    const request = ++revision.current;
    setErrorMsg(null);
    setLoadingIncidents(true);
    let message = "Unable to get your location. Check location services and permissions.";
    try {
      const position = await homeService.getCurrentLocation();
      if (!position || revision.current !== request) throw new Error(message);
      const { latitude, longitude } = position.coords;
      message = "Unable to load nearby incidents. Check your connection and retry.";
      const [{ data, error }, zones] = await Promise.all([
        supabase.rpc("nearby_incidents", { lat: latitude, long: longitude, radius_km: 50 }),
        homeService.getHotspots(latitude, longitude, 10).catch(() => []),
      ]);
      if (error) throw error;
      if (revision.current !== request) return;
      setLocation(position);
      setHotspots(zones);
      setIncidents(
        (data || []).flatMap((item: Incident) => {
          const location = parseIncidentLocation(item.location);
          return location && item.status === "active" ? [{ ...item, location }] : [];
        }),
      );
    } catch {
      if (revision.current === request) setErrorMsg(message);
    } finally {
      if (revision.current === request) {
        setIsLoading(false);
        setLoadingIncidents(false);
      }
    }
  }, []);
  useScreenRefresh(load);

  // Default to Punjab, India if no location yet
  const initialRegion: Region = {
    latitude: location?.coords.latitude ?? 30.7333,
    longitude: location?.coords.longitude ?? 76.7794,
    latitudeDelta: 0.5,
    longitudeDelta: 0.5,
  };

  const getMarkerColor = (severity: string) => {
    switch (severity) {
      case "critical":
        return "#EF4444";
      case "danger":
        return "#F97316";
      case "caution":
        return "#EAB308";
      case "safe":
        return "#22C55E";
      default:
        return "#6B7280";
    }
  };

  const recenterMap = () => {
    if (location && mapRef.current) {
      mapRef.current.animateToRegion(
        {
          latitude: location.coords.latitude,
          longitude: location.coords.longitude,
          latitudeDelta: 0.05,
          longitudeDelta: 0.05,
        },
        1000,
      );
    }
  };

  if (isLoading) {
    return (
      <SafeAreaView className="flex-1 bg-gray-50" edges={["top"]}>
        <View className="flex-1 items-center justify-center px-6">
          <Ionicons name="location" size={64} color="#3B82F6" />
          <Text className="text-gray-900 font-dm-sans-bold text-xl mt-4 text-center">
            Getting Your Location
          </Text>
          <Text className="text-gray-600 font-dm-sans text-center mt-2">Please wait...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (errorMsg) {
    return (
      <SafeAreaView className="flex-1 bg-gray-50" edges={["top"]}>
        <View className="flex-1 items-center justify-center px-6">
          <Ionicons name="location-outline" size={64} color="#EF4444" />
          <Text className="text-gray-900 font-dm-sans-bold text-xl mt-4 text-center">
            Map unavailable
          </Text>
          <Text className="text-gray-600 font-dm-sans text-center mt-2">{errorMsg}</Text>
          <TouchableOpacity accessibilityRole="button" onPress={load} className="p-4">
            <Text className="text-blue-700">Try again</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <View className="flex-1">
      <MapView
        ref={mapRef}
        style={styles.map}
        provider={PROVIDER_DEFAULT}
        initialRegion={initialRegion}
        showsUserLocation
        showsMyLocationButton={false}
        showsCompass
        showsScale
        zoomEnabled
        scrollEnabled
        pitchEnabled
        rotateEnabled
      >
        {hotspots.map((zone) => (
          <Circle
            key={zone.latitude + "," + zone.longitude}
            center={{ latitude: zone.latitude, longitude: zone.longitude }}
            radius={500}
            strokeColor="#c2410c"
            fillColor={zone.incident_count >= 6 ? "#dc262655" : "#ea580c33"}
          />
        ))}
        {/* Incident Markers */}
        {incidents.map((incident) => (
          <Marker
            key={incident.id}
            coordinate={{
              latitude: incident.location.latitude,
              longitude: incident.location.longitude,
            }}
            onCalloutPress={() =>
              router.push({
                pathname: "/(tabs)/reports/detail",
                params: { reports: JSON.stringify([incident]), initialIndex: "0" },
              })
            }
            title={incident.title}
            description={`${incident.severity} - ${incident.city || "Unknown location"}`}
          >
            <View style={{ alignItems: "center" }}>
              <View
                style={{
                  backgroundColor: getMarkerColor(incident.severity),
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  alignItems: "center",
                  justifyContent: "center",
                  borderWidth: 2,
                  borderColor: "white",
                  shadowColor: "#000",
                  shadowOffset: { width: 0, height: 2 },
                  shadowOpacity: 0.3,
                  shadowRadius: 3,
                  elevation: 5,
                }}
              >
                <Ionicons name="alert-circle" size={18} color="white" />
              </View>
            </View>
          </Marker>
        ))}
      </MapView>

      {/* Floating header */}
      <SafeAreaView className="absolute top-0 left-0 right-0" edges={["top"]}>
        <View className="bg-white/95 backdrop-blur-sm mx-4 mt-4 rounded-2xl px-4 py-3 shadow-lg">
          <View className="flex-row items-center justify-between">
            <View className="flex-1">
              <Text className="text-gray-900 font-dm-sans-bold text-lg">Safe Street Map</Text>
              <Text className="text-gray-600 font-dm-sans text-sm">
                {incidents.length} active incidents
              </Text>
            </View>
            {loadingIncidents && <ActivityIndicator size="small" color="#3B82F6" />}
          </View>
        </View>
      </SafeAreaView>

      {/* Recenter Button */}
      {location && (
        <View className="absolute bottom-32 right-4">
          <TouchableOpacity
            onPress={recenterMap}
            className="bg-white rounded-full p-3 shadow-lg"
            style={{
              shadowColor: "#000",
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.25,
              shadowRadius: 3.84,
              elevation: 5,
            }}
          >
            <Ionicons name="locate" size={24} color="#3B82F6" />
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  map: {
    width: "100%",
    height: "100%",
  },
});
