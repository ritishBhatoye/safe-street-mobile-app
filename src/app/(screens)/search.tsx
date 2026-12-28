import { useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { supabase } from "@/lib/supabase";
import type { Incident } from "@/types/incidents";
import { parseIncidentLocation } from "@/utils/incidentLocation";
import { ReportCard } from "@/components/reports/ReportCard";

export default function SearchScreen() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Incident[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let cancelled = false;
    const term = query.trim().replace(/[%_]/g, "");
    setResults([]);
    setError("");
    setLoading(term.length >= 2);
    if (term.length < 2) return;
    const timer = setTimeout(async () => {
      try {
        const { data, error } = await supabase
          .from("incidents")
          .select("*")
          .ilike("title", `%${term}%`)
          .order("created_at", { ascending: false })
          .limit(50);
        if (error) throw error;
        if (!cancelled)
          setResults(
            (data || []).map((row) => ({
              ...row,
              location: parseIncidentLocation(row.location) ?? { latitude: NaN, longitude: NaN },
            })),
          );
      } catch {
        if (!cancelled) setError("Search failed. Please try again.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);
  return (
    <View className="flex-1 bg-gray-50 dark:bg-gray-900 p-4">
      <TextInput
        className="rounded-xl p-4 bg-white dark:bg-gray-800 text-gray-900 dark:text-white mb-4"
        accessibilityLabel="Search incident titles"
        placeholder="Search incident titles"
        placeholderTextColor="#9CA3AF"
        value={query}
        onChangeText={setQuery}
        autoCorrect={false}
      />
      {loading ? (
        <ActivityIndicator />
      ) : (
        <FlatList
          data={results}
          keyExtractor={(item) => item.id}
          renderItem={({ item, index }) => (
            <ReportCard
              item={item}
              index={index}
              onPress={() =>
                router.push({
                  pathname: "/(tabs)/reports/detail",
                  params: { reports: JSON.stringify([item]), initialIndex: "0" },
                })
              }
            />
          )}
          ListEmptyComponent={
            <Text className="text-gray-600 dark:text-gray-300">
              {error ||
                (query.trim().length < 2
                  ? "Enter at least two characters."
                  : "No matching incident titles.")}
            </Text>
          }
        />
      )}
    </View>
  );
}
