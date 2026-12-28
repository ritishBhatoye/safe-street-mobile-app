import { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, Text, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";
import { useScreenRefresh } from "@/hooks/useScreenRefresh";
import { supabase } from "@/lib/supabase";
import { elapsedMinutes } from "@/utils/walkDuration";

export default function WalkHistory() {
  const { user } = useAuth();
  const [rows, setRows] = useState<Walk[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const reload = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("walks")
        .select("*")
        .eq("user_id", user.id)
        .eq("status", "completed")
        .order("completed_at", { ascending: false, nullsFirst: false });
      if (error) throw error;
      setRows(data || []);
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);
  useScreenRefresh(reload);
  return (
    <SafeAreaView className="flex-1 bg-white dark:bg-gray-900 px-5">
      <Pressable
        accessibilityRole="button"
        onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)/profile"))}
        className="py-4"
      >
        <Text className="text-blue-600 dark:text-blue-300">Back</Text>
      </Pressable>
      <Text className="text-2xl font-dm-sans-bold dark:text-white mb-4">Completed walks</Text>
      {loading ? (
        <ActivityIndicator />
      ) : failed ? (
        <Pressable onPress={reload}>
          <Text className="dark:text-white py-4">Unable to load walks. Tap to retry.</Text>
        </Pressable>
      ) : (
        <FlatList
          data={rows.filter((row) => row.user_id === user?.id)}
          keyExtractor={(row) => row.id}
          ListEmptyComponent={<Text className="dark:text-white">No completed walks yet.</Text>}
          renderItem={({ item }) => {
            const minutes = elapsedMinutes(item);
            return (
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push(`/(tabs)/home/walk-with-me/watch/${item.id}`)}
                className="border-b border-gray-200 py-4"
              >
                <Text className="text-lg font-dm-sans-semibold dark:text-white">
                  {item.destination_address}
                </Text>
                <Text className="text-gray-600 dark:text-gray-300">
                  {new Date(item.completed_at || item.created_at).toLocaleString()} ·{" "}
                  {minutes === null ? "Duration unavailable" : minutes + " min"}
                </Text>
              </Pressable>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}
