import React from "react";
import { View, Text, TouchableOpacity, Alert, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter, Redirect } from "expo-router";
import MapView, { Marker, Polyline } from "@/components/maps/StreetMap";
import { LinearGradient } from "expo-linear-gradient";
import {
  backgroundRunning,
  enableBackgroundWalk,
  stopBackgroundWalk,
} from "@/services/backgroundWalk";
import { useScreenRefresh } from "@/hooks/useScreenRefresh";
import { useWalk } from "@/hooks/useWalk";
import { useLocationTracking } from "@/hooks/useLocationTracking";

export default function ActiveWalkScreen() {
  const router = useRouter();
  const { activeWalk, loading, error, refresh, completeWalk, cancelWalk, createAlert } = useWalk();
  const { currentLocation, error: trackingError } = useLocationTracking(
    activeWalk?.id || null,
    !!activeWalk?.started_at,
  );
  const [background, setBackground] = React.useState(false);
  const [switching, setSwitching] = React.useState(false);
  const id = activeWalk?.id;
  useScreenRefresh(
    React.useCallback(() => {
      if (id)
        void backgroundRunning(id)
          .then(setBackground)
          .catch(() => setBackground(false));
    }, [id]),
  );
  const [now, setNow] = React.useState(Date.now);
  React.useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  if (loading) return <ActivityIndicator size="large" style={{ flex: 1 }} />;
  if (!activeWalk && error)
    return (
      <TouchableOpacity onPress={refresh} className="flex-1 items-center justify-center">
        <Text>Unable to load your walk. Tap to retry.</Text>
      </TouchableOpacity>
    );

  // Redirect if no active walk
  if (!activeWalk) {
    return <Redirect href="/(tabs)/home/walk-with-me" />;
  }

  const handleComplete = () => {
    Alert.alert("Arrived Safely?", "Mark this walk as completed", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Yes, I'm Safe",
        onPress: async () => {
          try {
            await completeWalk(activeWalk.id);
            router.replace("/(tabs)/home");
          } catch {
            Alert.alert("Unable to complete walk", "Please check your connection and retry.");
          }
        },
      },
    ]);
  };

  const handleCancel = () => {
    Alert.alert("Cancel Walk?", "This will stop sharing your location", [
      { text: "No", style: "cancel" },
      {
        text: "Yes, Cancel",
        style: "destructive",
        onPress: async () => {
          try {
            await cancelWalk(activeWalk.id);
            router.replace("/(tabs)/home");
          } catch {
            Alert.alert("Unable to cancel walk", "Please retry.");
          }
        },
      },
    ]);
  };

  const handleSOS = () => {
    Alert.alert(
      "🚨 Emergency SOS",
      "This records an alert for your connected watchers. It does not contact emergency services.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Send SOS",
          style: "destructive",
          onPress: async () => {
            try {
              const { queued } = await createAlert(
                activeWalk.id,
                "sos",
                "Emergency SOS triggered by user",
              );
              Alert.alert(
                "SOS recorded",
                (queued === null
                  ? "Push status unknown."
                  : queued === 0
                    ? "No push notifications were queued."
                    : `${queued} push notification(s) queued. Delivery is unconfirmed.`) +
                  " This does not contact emergency services.",
              );
            } catch {
              Alert.alert(
                "SOS not recorded",
                "Check your connection. Contact emergency services directly if needed.",
              );
            }
          },
        },
      ],
    );
  };

  if (!activeWalk.started_at)
    return (
      <View className="flex-1 items-center justify-center p-6">
        <Text className="mb-4 text-gray-900 dark:text-white">
          This walk did not finish starting. Cancel it before starting another.
        </Text>
        <TouchableOpacity onPress={handleCancel}>
          <Text className="text-red-500">Cancel unfinished walk</Text>
        </TouchableOpacity>
      </View>
    );

  const timeElapsed = activeWalk.started_at
    ? Math.max(0, Math.floor((now - new Date(activeWalk.started_at).getTime()) / 60000))
    : 0;

  return (
    <View className="flex-1">
      {/* Map */}
      <MapView
        style={{ flex: 1 }}
        initialRegion={{
          latitude: currentLocation?.latitude ?? activeWalk.start_lat ?? activeWalk.destination_lat,
          longitude:
            currentLocation?.longitude ?? activeWalk.start_lng ?? activeWalk.destination_lng,
          latitudeDelta: 0.01,
          longitudeDelta: 0.01,
        }}
        position={currentLocation}
      >
        {/* Destination Marker */}
        <Marker
          coordinate={{
            latitude: activeWalk.destination_lat,
            longitude: activeWalk.destination_lng,
          }}
          title="Destination"
        >
          <View className="bg-green-500 w-12 h-12 rounded-full items-center justify-center border-2 border-white">
            <Ionicons name="flag" size={24} color="white" />
          </View>
        </Marker>

        {/* Route Line */}
        {currentLocation && (
          <Polyline
            coordinates={
              activeWalk.planned_path ?? [
                {
                  latitude: currentLocation.latitude,
                  longitude: currentLocation.longitude,
                },
                {
                  latitude: activeWalk.destination_lat,
                  longitude: activeWalk.destination_lng,
                },
              ]
            }
            strokeColor="#3B82F6"
            strokeWidth={3}
            lineDashPattern={[5, 5]}
          />
        )}
      </MapView>

      {/* Top Info Card */}
      <SafeAreaView className="absolute top-0 left-0 right-0" edges={["top"]}>
        <View className="mx-4 mt-4 bg-white/95 backdrop-blur rounded-2xl p-4 shadow-lg">
          <View className="flex-row items-center justify-between mb-2">
            <Text className="text-lg font-dm-sans-bold text-gray-900">Walking to</Text>
            <View className="flex-row items-center">
              <View className="w-2 h-2 rounded-full bg-green-500 mr-2" />
              <Text className="text-sm font-dm-sans text-gray-600">{timeElapsed} min</Text>
            </View>
          </View>
          <Text className="text-gray-600 font-dm-sans">{activeWalk.destination_address}</Text>
          {activeWalk.estimated_duration && (
            <Text className="text-sm text-gray-500 font-dm-sans mt-1">
              ETA: {activeWalk.estimated_duration} minutes
            </Text>
          )}
        </View>
      </SafeAreaView>

      {/* Bottom Actions */}
      <View className="absolute bottom-28 left-0 right-0 pb-4 px-4">
        <Text className="text-center bg-white rounded-lg p-2 mb-2 text-gray-800">
          {trackingError ||
            (background
              ? "Background sharing enabled. GPS and network required."
              : "Foreground only. Keep this walk screen open.")}
        </Text>
        <TouchableOpacity
          accessibilityRole="button"
          disabled={switching}
          onPress={async () => {
            setSwitching(true);
            try {
              if (background) {
                await stopBackgroundWalk(activeWalk.id);
                setBackground(false);
              } else if (await enableBackgroundWalk(activeWalk.id)) setBackground(true);
              else
                Alert.alert(
                  "Background unavailable",
                  "Allow location access at all times in Settings.",
                );
            } catch {
              Alert.alert("Could not change background sharing", "Check your location settings.");
            } finally {
              setSwitching(false);
            }
          }}
        >
          <Text className="bg-white text-blue-800 text-center py-3 mb-2 rounded-lg">
            {background ? "Stop background sharing" : "Allow sharing while locked or minimised"}
          </Text>
        </TouchableOpacity>
        {/* SOS Button */}
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Send emergency SOS to walk watchers"
          onPress={handleSOS}
          className="mb-4 overflow-hidden rounded-full"
        >
          <LinearGradient
            colors={["#EF4444", "#DC2626"]}
            className="py-4 items-center flex-row justify-center"
          >
            <Ionicons name="warning" size={24} color="white" />
            <Text className="text-white font-dm-sans-bold text-lg ml-2">EMERGENCY SOS</Text>
          </LinearGradient>
        </TouchableOpacity>

        {/* Action Buttons */}
        <View className="flex-row gap-3">
          <TouchableOpacity
            onPress={handleCancel}
            className="flex-1 bg-white/95 backdrop-blur rounded-xl py-3 items-center"
          >
            <Text className="text-gray-700 font-dm-sans-semibold">Cancel</Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={handleComplete} className="flex-1 overflow-hidden rounded-xl">
            <LinearGradient colors={["#22C55E", "#16A34A"]} className="py-3 items-center">
              <Text className="text-white font-dm-sans-semibold">I&apos;m Safe</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}
