import React, { useEffect } from "react";
import { View, Text, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withDelay,
} from "react-native-reanimated";
import { Card } from "../atoms/Card";

import MapView, { Marker } from "@/components/maps/StreetMap";
import * as Location from "expo-location";

interface MiniMapPreviewProps {
  userLocation: Location.LocationObject | null;
  incidents: NearbyIncidentType[];
  onPress: () => void;
}

export const MiniMapPreview: React.FC<MiniMapPreviewProps> = ({
  userLocation,
  incidents,
  onPress,
}) => {
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(20);

  useEffect(() => {
    opacity.value = withDelay(700, withSpring(1));
    translateY.value = withDelay(700, withSpring(0));
  }, [opacity, translateY]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  return (
    <Animated.View style={animatedStyle}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel="Open incident map"
      >
        <Card variant="elevated">
          {userLocation && (
            <MapView
              pointerEvents="none"
              style={{ height: 145, marginBottom: 12 }}
              initialRegion={{
                latitude: userLocation.coords.latitude,
                longitude: userLocation.coords.longitude,
                latitudeDelta: 0.08,
                longitudeDelta: 0.08,
              }}
              position={userLocation.coords}
            >
              {incidents.slice(0, 30).map((i) => (
                <Marker key={i.id} coordinate={{ latitude: i.latitude, longitude: i.longitude }} />
              ))}
            </MapView>
          )}
          <View className="flex-row items-center gap-4">
            <Ionicons name="map-outline" size={32} color="#3399FF" />
            <View className="flex-1">
              <Text className="text-lg font-dm-sans-bold text-gray-900 dark:text-white">
                Incident map
              </Text>
              <Text className="text-gray-600 dark:text-gray-400">
                {userLocation
                  ? `${incidents.length} recent reports nearby`
                  : "Location unavailable"}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#3399FF" />
          </View>
        </Card>
      </Pressable>
    </Animated.View>
  );
};
