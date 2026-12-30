import React from "react";
import { Text, Pressable, Linking, Alert, Share } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Card } from "../atoms/Card";
import * as Location from "expo-location";

export const EmergencyCard: React.FC<{ hideManage?: boolean }> = ({ hideManage }) => {
  const router = useRouter();
  const emergencyNumber = process.env.EXPO_PUBLIC_EMERGENCY_NUMBER;
  const shareLocation = async () => {
    try {
      const { granted } = await Location.requestForegroundPermissionsAsync();
      if (!granted) {
        Alert.alert("Location unavailable", "Allow location access or contact someone directly.");
        return;
      }
      const { coords, timestamp } = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      await Share.share({
        message: `I need help. GPS fix at ${new Date(timestamp).toISOString()}\n${coords.latitude}, ${coords.longitude}\nhttps://www.openstreetmap.org/?mlat=${coords.latitude}&mlon=${coords.longitude}#map=17/${coords.latitude}/${coords.longitude}`,
      });
    } catch {
      Alert.alert(
        "Could not open sharing",
        "Contact someone directly or call your local emergency number.",
      );
    }
  };
  return (
    <Card variant="elevated" className="bg-danger-50 dark:bg-danger-900/20">
      <Text className="text-lg font-dm-sans-bold text-gray-900 dark:text-white mb-2">
        Emergency assistance
      </Text>
      <Text className="text-sm text-gray-600 dark:text-gray-300 mb-3">
        In immediate danger, contact local emergency services directly. This app does not dispatch
        emergency help.
      </Text>
      {emergencyNumber && /^\d{2,5}$/.test(emergencyNumber) && (
        <Pressable
          className="flex-row items-center gap-3 bg-white dark:bg-gray-800 p-3 rounded-xl mb-2"
          onPress={() =>
            Alert.alert("Open phone dialler", `Call ${emergencyNumber}?`, [
              { text: "Cancel", style: "cancel" },
              {
                text: "Call",
                onPress: () =>
                  Linking.openURL(`tel:${emergencyNumber}`).catch(() =>
                    Alert.alert("Unable to open dialler"),
                  ),
              },
            ])
          }
        >
          <Ionicons name="call" size={22} color="#DC2626" />
          <Text className="text-gray-900 dark:text-white">Emergency number: {emergencyNumber}</Text>
        </Pressable>
      )}
      <Pressable onPress={shareLocation} className="p-4 bg-danger-500 rounded-xl items-center">
        <Text className="text-white font-dm-sans-bold">Share my current location</Text>
      </Pressable>
      <Text className="text-xs text-gray-600 dark:text-gray-300 mt-2">
        Choose a trusted recipient in your device’s sharing menu. Nothing is sent automatically.
      </Text>
      {!hideManage && (
        <Pressable onPress={() => router.push("/(screens)/emergency-contacts")} className="py-3">
          <Text className="text-primary-600 font-dm-sans-semibold">Manage emergency contacts</Text>
        </Pressable>
      )}
    </Card>
  );
};
