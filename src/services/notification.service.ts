import { AndroidImportance } from "expo-notifications";
import * as Notifications from "expo-notifications";
import Constants from "expo-constants";
import * as Device from "expo-device";
import { Platform } from "react-native";
import { supabase } from "@/lib/supabase";

// Configure notification behavior
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export const notificationService = {
  /**
   * Request notification permissions
   */
  async requestPermissions(): Promise<boolean> {
    if (Platform.OS === "web" || !Device.isDevice) {
      console.log("Must use physical device for Push Notifications");
      return false;
    }

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== "granted") {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== "granted") {
      console.log("Failed to get push token for push notification!");
      return false;
    }

    return true;
  },

  /**
   * Get Expo push token
   */
  async getExpoPushToken(expectedUserId: string): Promise<string | null> {
    try {
      const hasPermission = await this.requestPermissions();
      if (!hasPermission) return null;

      const projectId =
        Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId;
      if (!projectId) return null;
      const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;

      // Save token to user profile
      await this.savePushToken(token, expectedUserId);

      return token;
    } catch (error) {
      console.error("Error getting push token:", error);
      return null;
    }
  },

  /**
   * Save push token to user profile
   */
  async savePushToken(token: string, expectedUserId: string): Promise<void> {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user || user.id !== expectedUserId)
        throw new Error("Sign in before saving a push token");

      const { error } = await supabase
        .from("profiles")
        .update({ push_token: token })
        .eq("id", user.id)
        .select("id")
        .single();

      if (error) throw error;
    } catch (error) {
      throw error;
    }
  },

  /**
   * Configure notification channels (Android)
   */
  async configureChannels(): Promise<void> {
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("incidents", {
        name: "Nearby community reports",
        importance: AndroidImportance.DEFAULT,
      });
      await Notifications.setNotificationChannelAsync("walk-alerts", {
        name: "Walk Alerts",
        importance: AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: "#EF4444",
        sound: "default",
      });

      await Notifications.setNotificationChannelAsync("walk-updates", {
        name: "Walk Updates",
        importance: AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: "#3B82F6",
        sound: "default",
      });
    }
  },

  /**
   * Send local notification (for testing)
   */
  async sendLocalNotification(title: string, body: string, data?: any): Promise<void> {
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        data,
        sound: "default",
      },
      trigger: null, // Send immediately
    });
  },

  /**
   * Handle notification tap
   */
  setupNotificationListeners(onNotificationTap: (data: any) => void): () => void {
    let lastId: string | undefined;
    const handle = (response: Notifications.NotificationResponse | null) => {
      if (!response || response.notification.request.identifier === lastId) return;
      lastId = response.notification.request.identifier;
      Notifications.clearLastNotificationResponse();
      onNotificationTap(response.notification.request.content.data || {});
    };
    const listener = Notifications.addNotificationResponseReceivedListener(handle);
    handle(Notifications.getLastNotificationResponse());
    return () => listener.remove();
  },

  /**
   * Clear all notifications
   */
  async clearAllNotifications(): Promise<void> {
    await Notifications.dismissAllNotificationsAsync();
  },

  /**
   * Get notification badge count
   */
  async getBadgeCount(): Promise<number> {
    return await Notifications.getBadgeCountAsync();
  },

  /**
   * Set notification badge count
   */
  async setBadgeCount(count: number): Promise<void> {
    await Notifications.setBadgeCountAsync(count);
  },
};
