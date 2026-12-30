import NetInfo from "@react-native-community/netinfo";
import { syncReports } from "@/services/reportSync";
import { monitorRoot } from "../lib/localMonitoring";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { DarkTheme, DefaultTheme, ThemeProvider } from "@react-navigation/native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import { useEffect, useState } from "react";
import Toast from "react-native-toast-message";
import { Provider } from "react-redux";
import { store } from "@/store";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { toastConfig } from "@/components/ui/Toast";
import { useProtectedRoute } from "@/hooks/useProtectedRoute";
import { AnimatedSplashScreen } from "@/components/splash/AnimatedSplashScreen";
import { useNotifications } from "@/hooks/useNotifications";
import "../global.css";

// Keep splash screen visible while fonts load
SplashScreen.preventAutoHideAsync();

export const unstable_settings = {
  initialRouteName: "(onboarding)",
};

function RootLayoutNav() {
  const colorScheme = useColorScheme();

  // Protect routes based on auth state (handles onboarding skip logic)
  const { user, loading, recovering } = useAuth();
  useProtectedRoute();

  // Initialize notifications
  useNotifications();
  useEffect(() => {
    if (!user?.id || recovering) return;
    return NetInfo.addEventListener((state) => {
      if (state.isConnected && state.isInternetReachable) void syncReports(user.id).catch(() => {});
    });
  }, [user?.id, recovering]);

  return (
    <ThemeProvider value={colorScheme === "dark" ? DarkTheme : DefaultTheme}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(onboarding)" />
        <Stack.Screen name="(auth)" />
        <Stack.Protected guard={!!user && !loading && !recovering}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="(screens)" />
        </Stack.Protected>
      </Stack>
      <StatusBar style="auto" />
      <Toast config={toastConfig} />
    </ThemeProvider>
  );
}

function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    // DM Sans
    "dm-sans-black": require("../../assets/fonts/DM_Sans/static/DMSans-Black.ttf"),
    "dm-sans-black-italic": require("../../assets/fonts/DM_Sans/static/DMSans-BlackItalic.ttf"),
    "dm-sans-bold": require("../../assets/fonts/DM_Sans/static/DMSans-Bold.ttf"),
    "dm-sans-bold-italic": require("../../assets/fonts/DM_Sans/static/DMSans-BoldItalic.ttf"),
    "dm-sans-extrabold": require("../../assets/fonts/DM_Sans/static/DMSans-ExtraBold.ttf"),
    "dm-sans-extrabold-italic": require("../../assets/fonts/DM_Sans/static/DMSans-ExtraBoldItalic.ttf"),
    "dm-sans-extralight": require("../../assets/fonts/DM_Sans/static/DMSans-ExtraLight.ttf"),
    "dm-sans-extralight-italic": require("../../assets/fonts/DM_Sans/static/DMSans-ExtraLightItalic.ttf"),
    "dm-sans-italic": require("../../assets/fonts/DM_Sans/static/DMSans-Italic.ttf"),
    "dm-sans-light": require("../../assets/fonts/DM_Sans/static/DMSans-Light.ttf"),
    "dm-sans-light-italic": require("../../assets/fonts/DM_Sans/static/DMSans-LightItalic.ttf"),
    "dm-sans-medium": require("../../assets/fonts/DM_Sans/static/DMSans-Medium.ttf"),
    "dm-sans-medium-italic": require("../../assets/fonts/DM_Sans/static/DMSans-MediumItalic.ttf"),
    "dm-sans": require("../../assets/fonts/DM_Sans/static/DMSans-Regular.ttf"),
    "dm-sans-semibold": require("../../assets/fonts/DM_Sans/static/DMSans-SemiBold.ttf"),
    "dm-sans-semibold-italic": require("../../assets/fonts/DM_Sans/static/DMSans-SemiBoldItalic.ttf"),
    "dm-sans-thin": require("../../assets/fonts/DM_Sans/static/DMSans-Thin.ttf"),
    "dm-sans-thin-italic": require("../../assets/fonts/DM_Sans/static/DMSans-ThinItalic.ttf"),
  });

  const [showSplash, setShowSplash] = useState(true);

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  const handleSplashComplete = () => {
    setShowSplash(false);
  };

  if (!fontsLoaded && !fontError) {
    return null;
  }

  if (showSplash) {
    return <AnimatedSplashScreen onAnimationComplete={handleSplashComplete} />;
  }

  return (
    <Provider store={store}>
      <AuthProvider>
        <RootLayoutNav />
      </AuthProvider>
    </Provider>
  );
}
export default monitorRoot(RootLayout);
