import React, { useEffect, useState } from "react";
import { Text, View, Pressable, Alert, Linking } from "react-native";
import * as Location from "expo-location";
import { supabase } from "@/lib/supabase";
import { notificationService } from "@/services/notification.service";

export function IncidentAlerts({ userId }: { userId: string }) {
  const [radius, setRadius] = useState<number | null>(null);
  const [busy, setBusy] = useState(true);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let mounted = true;
    void supabase
      .from("incident_subscriptions")
      .select("radius_km")
      .eq("user_id", userId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (mounted) {
          setRadius(data?.radius_km ?? null);
          setFailed(!!error);
          setBusy(false);
        }
      });
    return () => {
      mounted = false;
    };
  }, [userId]);
  async function probe(send: boolean) {
    setBusy(true);
    try {
      if (send) {
        await notificationService.configureChannels();
        if (!(await notificationService.getExpoPushToken(userId))) {
          Alert.alert(
            "Push unavailable",
            "Check permission, network and native push credentials on this device.",
          );
          return;
        }
      }
      const { data, error } = await supabase.rpc("check_my_push", { send_test: send });
      if (error) throw error;
      const messages: Record<string, string> = {
        queued: "Queued. Only one test is allowed per minute. Check the notification tray.",
        ticket: "Accepted by Expo. Check the receipt again in about 15 minutes.",
        provider_accepted:
          "The push provider accepted this test. Confirm it appeared on your device.",
        none: "No test in the last 24 hours.",
        unregistered: "Register this device by sending a test first.",
      };
      Alert.alert(
        "Notification test",
        messages[data] ?? "Delivery not confirmed. Check device permissions and push credentials.",
      );
    } catch {
      Alert.alert("Unable to check notifications", "Check your network and retry.");
    } finally {
      setBusy(false);
    }
  }
  async function save(km: number) {
    setBusy(true);
    try {
      if (km === 0) {
        const { error } = await supabase
          .from("incident_subscriptions")
          .delete()
          .eq("user_id", userId);
        if (error) throw error;
      } else {
        await notificationService.configureChannels();
        if (!(await notificationService.getExpoPushToken(userId))) throw Error("permission");
        if (!(await Location.requestForegroundPermissionsAsync()).granted)
          throw Error("permission");
        const { coords } = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        const { error } = await supabase.from("incident_subscriptions").upsert({
          user_id: userId,
          radius_km: km,
          lat: Number(coords.latitude.toFixed(3)),
          lng: Number(coords.longitude.toFixed(3)),
          updated_at: new Date().toISOString(),
        });
        if (error) throw error;
      }
      setRadius(km || null);
      setFailed(false);
    } catch (e) {
      if (e instanceof Error && e.message === "permission")
        Alert.alert(
          "Alerts unavailable",
          "Allow notifications and location, and use a build configured for push.",
          [
            { text: "Cancel" },
            { text: "Open settings", onPress: () => void Linking.openSettings() },
          ],
        );
      else Alert.alert("Could not save alerts", "Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <View className="my-4 rounded-2xl bg-white dark:bg-gray-800 p-4">
      <Text className="font-dm-sans-bold text-lg dark:text-white">Nearby incident alerts</Text>
      <Text accessibilityLiveRegion="polite" className="my-2 text-gray-700 dark:text-gray-200">
        {busy
          ? "Updating…"
          : failed
            ? "Could not load preferences"
            : radius
              ? radius + " km around your saved point"
              : "Off"}
      </Text>
      <Text className="text-gray-700 dark:text-gray-200">
        Choose a radius to save your approximate current location for new community reports. Tap
        again to move the area. Off deletes the saved point.
      </Text>
      <View className="flex-row flex-wrap mt-3">
        {[0, 1, 3, 5, 10].map((km) => (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: !failed && (radius ?? 0) === km, disabled: busy }}
            key={km}
            disabled={busy}
            onPress={() => save(km)}
            className={
              (!failed && (radius ?? 0) === km ? "bg-blue-700" : "bg-gray-100") +
              " rounded-xl p-3 mr-1 mb-1 min-h-12"
            }
          >
            <Text className={!failed && (radius ?? 0) === km ? "text-white" : "text-gray-800"}>
              {km ? km + " km" : "Off"}
            </Text>
          </Pressable>
        ))}
      </View>
      <View className="flex-row flex-wrap justify-between">
        <Pressable accessibilityRole="button" disabled={busy} onPress={() => probe(true)}>
          <Text className="py-4 text-blue-700 dark:text-blue-300">Send me a test</Text>
        </Pressable>
        <Pressable accessibilityRole="button" disabled={busy} onPress={() => probe(false)}>
          <Text className="py-4 text-blue-700 dark:text-blue-300">Check receipt</Text>
        </Pressable>
      </View>
    </View>
  );
}
