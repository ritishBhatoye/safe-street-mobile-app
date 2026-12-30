import React, { useState } from "react";
import { Modal, Text, Pressable, View, Switch } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import MapView, { Marker, Polyline, LatLng } from "@/components/maps/StreetMap";
export function PlanRoute({
  start,
  end,
  onConfirm,
  onCancel,
}: {
  start: LatLng;
  end: LatLng;
  onConfirm: (path: LatLng[], background: boolean) => void;
  onCancel: () => void;
}) {
  const [points, setPoints] = useState<LatLng[]>([]);
  const [background, setBackground] = useState(false);
  const path = [start, ...points, end];
  return (
    <Modal animationType="slide" onRequestClose={onCancel}>
      <SafeAreaView className="flex-1 bg-white px-4">
        <Text className="text-xl font-bold mt-3">Confirm your planned route</Text>
        <Text className="my-2">
          Tap turns in order from start to destination. The line is your plan, not walking
          directions. Watchers can see it.
        </Text>
        <MapView
          style={{ flex: 1, minHeight: 100 }}
          initialRegion={{
            latitude: (start.latitude + end.latitude) / 2,
            longitude: (start.longitude + end.longitude) / 2,
            latitudeDelta: Math.max(0.01, Math.abs(start.latitude - end.latitude) * 1.5),
            longitudeDelta: Math.max(0.01, Math.abs(start.longitude - end.longitude) * 1.5),
          }}
          onPress={(event) => {
            const p = event.nativeEvent.coordinate;
            if (points.length < 50) setPoints((old) => [...old, p]);
          }}
        >
          <Marker coordinate={start} title="Start" />
          <Marker coordinate={end} title="Destination" pinColor="green" />
          <Polyline coordinates={path} strokeWidth={4} strokeColor="#075ab5" />
        </MapView>
        <Pressable
          accessibilityRole="button"
          disabled={!points.length}
          onPress={() => setPoints(points.slice(0, -1))}
        >
          <Text className="py-3 text-blue-800">Undo turn · {points.length}/50</Text>
        </Pressable>
        <Text>
          Watchers may be alerted after 30 seconds over 200 m off route, five minutes stationary, or
          15 minutes overdue. GPS and connectivity affect accuracy.
        </Text>
        <View className="flex-row items-center my-3">
          <Text className="flex-1 mr-3">
            Share location while locked or minimised until this walk ends. Allow background access
            in Settings.
          </Text>
          <Switch
            accessibilityLabel="Share location in background during this walk"
            value={background}
            onValueChange={setBackground}
          />
        </View>
        <View className="flex-row justify-between items-center mb-3">
          <Pressable accessibilityRole="button" onPress={onCancel}>
            <Text className="p-3">Cancel</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            className="bg-blue-700 rounded-xl p-4"
            onPress={() => onConfirm(path, background)}
          >
            <Text className="text-white font-bold">Start walk</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </Modal>
  );
}
