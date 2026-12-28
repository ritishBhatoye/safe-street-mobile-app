import { useEffect, useState } from "react";
import { useRouter } from "expo-router";
import { Platform } from "react-native";
import { notificationService } from "@/services/notification.service";
import { useAuth } from "@/contexts/AuthContext";

export const useNotifications = () => {
  const router = useRouter();
  const { user, recovering } = useAuth();
  const [expoPushToken, setExpoPushToken] = useState<string | null>(null);
  const [isReady, setIsReady] = useState(false);
  useEffect(() => {
    setExpoPushToken(null);
    setIsReady(false);
    if (!user?.id || recovering || Platform.OS === "web") return;
    let cancelled = false;
    const init = async () => {
      try {
        await notificationService.configureChannels();
        const token = await notificationService.getExpoPushToken(user.id);
        if (!cancelled) {
          setExpoPushToken(token);
          setIsReady(!!token);
        }
      } catch {
        /* Push permission or configuration unavailable */
      }
    };
    void init();
    const cleanup = notificationService.setupNotificationListeners((data) => {
      if (
        ["walk_started", "walk_alert", "walk_completed"].includes(data.type) &&
        typeof data.walkId === "string" &&
        /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(data.walkId)
      ) {
        router.push(`/(tabs)/home/walk-with-me/watch/${data.walkId}`);
      }
    });
    return () => {
      cancelled = true;
      cleanup();
    };
  }, [user?.id, recovering, router]);
  return { expoPushToken, isReady };
};
