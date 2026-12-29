import { useEffect, useState } from "react";
import { useRouter, useSegments, useRootNavigationState } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";
import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * Authentication middleware hook that protects routes
 * Redirects unauthenticated users to sign-in
 * Redirects authenticated users away from auth screens
 * Skips onboarding for users who have already seen it
 */
export function useProtectedRoute() {
  const { user, loading, recovering } = useAuth();
  const segments: readonly string[] = useSegments();
  const router = useRouter();
  const [hasSeenOnboarding, setHasSeenOnboarding] = useState<boolean | null>(null);
  const navigation = useRootNavigationState();

  // Check onboarding status on mount
  useEffect(() => {
    const checkOnboarding = async () => {
      try {
        const seen = await AsyncStorage.getItem("hasSeenOnboarding");
        setHasSeenOnboarding(seen === "true");
      } catch (error) {
        console.error("Error checking onboarding status:", error);
        setHasSeenOnboarding(false);
      }
    };

    checkOnboarding();
  }, []);

  useEffect(() => {
    if (!navigation?.key || loading || hasSeenOnboarding === null) return;
    const group = segments[0];
    const isRecoveryRoute =
      group === "(auth)" && (segments[1] === "forgot-password" || segments[1] === "otp");

    if (recovering) {
      if (!isRecoveryRoute) router.replace("/(auth)/forgot-password");
      return;
    }
    if (
      !user &&
      (group === "(tabs)" ||
        group === "(screens)" ||
        (group === "(onboarding)" && segments[1] !== "permissions" && hasSeenOnboarding))
    ) {
      router.replace("/(auth)/sign-in");
    } else if (user && (group === "(auth)" || group === "(onboarding)")) {
      router.replace("/(tabs)/home");
    }
  }, [user, loading, recovering, segments, router, hasSeenOnboarding, navigation?.key]);
}
