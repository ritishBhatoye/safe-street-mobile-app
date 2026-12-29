import React, { useEffect } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withDelay,
} from "react-native-reanimated";
import { QuickActionButton } from "../atoms/QuickActionButton";

export const QuickActions: React.FC = () => {
  const router = useRouter();
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(20);

  useEffect(() => {
    opacity.value = withDelay(200, withSpring(1));
    translateY.value = withDelay(200, withSpring(0));
  }, [opacity, translateY]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  return (
    <Animated.View style={animatedStyle}>
      <View className="gap-3">
        {/* First Row */}
        <View className="flex-row flex-wrap justify-between gap-2">
          <QuickActionButton
            icon="walk"
            label="Walk"
            color="#22C55E"
            onPress={() => router.push("/(tabs)/home/walk-with-me")}
          />
          <QuickActionButton
            icon="eye"
            label="Watches"
            color="#8B5CF6"
            onPress={() => router.push("/(tabs)/home/walk-with-me/my-watches")}
          />
          <QuickActionButton
            icon="alert-circle"
            label="Report"
            color="#EF4444"
            onPress={() => router.push("/(tabs)/reports/create-report")}
          />
          <QuickActionButton
            icon="map"
            label="Map"
            color="#3B82F6"
            onPress={() => router.push("/(tabs)/map")}
          />
        </View>
        <QuickActionButton
          icon="call"
          label="Emergency"
          color="#be123c"
          onPress={() => router.push("/(screens)/emergency-contacts")}
        />
      </View>
    </Animated.View>
  );
};
