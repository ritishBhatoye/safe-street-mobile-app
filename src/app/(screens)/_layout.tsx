import { Stack } from "expo-router";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { Colors } from "@/constants/theme";

export default function ScreensLayout() {
  const colorScheme = useColorScheme();

  return (
    <Stack
      screenOptions={{
        headerStyle: {
          backgroundColor: Colors[colorScheme ?? "light"].background,
        },
        headerTintColor: Colors[colorScheme ?? "light"].tint,
        headerTitleStyle: {
          fontWeight: "bold",
        },
      }}
    >
      <Stack.Screen
        name="emergency-contacts"
        options={{
          title: "Emergency Contacts",
          headerShown: true,
        }}
      />
      <Stack.Screen
        name="search"
        options={{
          title: "Search",
          presentation: "modal",
          headerShown: true,
        }}
      />
      <Stack.Screen name="walk-history" options={{ headerShown: false }} />
    </Stack>
  );
}
