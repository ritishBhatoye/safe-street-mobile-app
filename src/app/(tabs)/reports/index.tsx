import React, { useState, useRef } from "react";
import {
  Alert,
  Pressable,
  View,
  FlatList,
  RefreshControl,
  StatusBar,
  ActivityIndicator,
  Text,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { ActionSheetRef } from "react-native-actions-sheet";
import { syncReports, discardPending } from "@/services/reportSync";
import NetInfo from "@react-native-community/netinfo";
import { useAuth } from "@/contexts/AuthContext";
import { useRouter, useFocusEffect } from "expo-router";
import { useReports } from "@/hooks/useReports";
import { ReportCard } from "@/components/reports/ReportCard";
import { ReportsHeader } from "@/components/reports/ReportsHeader";
import { ReportsEmptyState } from "@/components/reports/ReportsEmptyState";
import { ReportsFilterSheet, ReportFilters } from "@/components/reports/ReportsFilterSheet";
import { ReportsLoadingSkeleton } from "@/components/reports/ReportsLoadingSkeleton";
import { Incident } from "@/types/incidents";

const ITEMS_PER_PAGE = 10;

export default function ReportsScreen() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const filterSheetRef = useRef<ActionSheetRef>(null);
  const [filters, setFilters] = useState<ReportFilters>({
    status: [],
    severity: [],
    sortBy: "newest",
  });

  const {
    reports,
    totalReports,
    loading,
    refreshing,
    loadingMore,
    hasMore,
    error,
    onRefresh,
    loadMore,
  } = useReports(ITEMS_PER_PAGE, searchQuery, filters);

  const filteredReports = reports;
  const { user } = useAuth();
  const [pending, setPending] = useState(0);
  useFocusEffect(
    React.useCallback(() => {
      if (!user) return;
      let live = true;
      const sync = () => {
        void syncReports(user.id)
          .then(({ sent, pending }) => {
            if (!live) return;
            setPending(pending);
            if (sent) void onRefresh();
          })
          .catch(() => {
            if (live) setPending(-1);
          });
      };
      sync();
      const listener = NetInfo.addEventListener((state) => {
        if (state.isConnected && state.isInternetReachable) sync();
      });
      return () => {
        live = false;
        listener();
      };
    }, [user, onRefresh]),
  );

  const handleFilterPress = () => {
    filterSheetRef.current?.show();
  };

  const handleResetFilters = () => {
    setFilters({
      status: [],
      severity: [],
      sortBy: "newest",
    });
  };

  const handleReportPress = (report: Incident) => {
    const reportIndex = filteredReports.findIndex((r) => r.id === report.id);
    router.push({
      pathname: "/(tabs)/reports/detail",
      params: {
        ids: filteredReports
          .slice(Math.max(reportIndex - 10, 0), reportIndex + 11)
          .map((i) => i.id)
          .join(","),
        initialIndex: Math.min(reportIndex, 10).toString(),
      },
    });
  };

  const renderFooter = () => {
    if (!loadingMore) return null;

    return (
      <View className="py-6 items-center">
        <ActivityIndicator size="small" color="#3b82f6" />
        <Text className="text-gray-500 font-dm-sans text-sm mt-2">Loading more...</Text>
      </View>
    );
  };

  const renderEndMessage = () => {
    if (loading || loadingMore || hasMore || reports.length === 0) return null;

    return (
      <View className="py-6 items-center">
        <Text className="text-gray-400 font-dm-sans text-sm">You&apos;ve reached the end</Text>
      </View>
    );
  };

  if (
    loading &&
    !refreshing &&
    !reports.length &&
    !searchQuery &&
    !filters.status.length &&
    !filters.severity.length
  ) {
    return (
      <View className="flex-1">
        <LinearGradient
          colors={["#eff6ff", "#faf5ff", "#f5f3ff"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ flex: 1 }}
        >
          <SafeAreaView className="flex-1" edges={["top"]}>
            <StatusBar barStyle="dark-content" />
            <ReportsLoadingSkeleton />
          </SafeAreaView>
        </LinearGradient>
      </View>
    );
  }

  return (
    <View className="flex-1">
      <LinearGradient
        colors={["#eff6ff", "#faf5ff", "#f5f3ff"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ flex: 1 }}
        className="flex-1"
      >
        <SafeAreaView className="flex-1" edges={["top"]}>
          <StatusBar barStyle="dark-content" />

          {error && reports.length > 0 && (
            <Text accessibilityRole="button" onPress={onRefresh} className="p-3 text-red-800">
              Could not update reports. Showing saved results. Tap to retry.
            </Text>
          )}
          {pending !== 0 && user && (
            <Pressable
              accessibilityRole="button"
              className="p-3 bg-orange-100"
              onPress={() =>
                Alert.alert(
                  "Unpublished reports",
                  "Retries stop after 24 hours. Discarding pending reports removes them from this phone.",
                  [
                    { text: "Keep" },
                    {
                      text: "Discard all",
                      style: "destructive",
                      onPress: () =>
                        void discardPending(user.id)
                          .then(() => setPending(0))
                          .catch(() => setPending(-1)),
                    },
                  ],
                )
              }
            >
              <Text>
                {pending < 0
                  ? "Unable to read pending reports"
                  : pending + " unpublished · tap to manage"}
              </Text>
            </Pressable>
          )}
          <FlatList
            data={filteredReports}
            renderItem={({ item, index }) => (
              <ReportCard item={item} index={index} onPress={handleReportPress} />
            )}
            keyExtractor={(item) => item.id}
            ListHeaderComponent={
              <ReportsHeader
                totalReports={totalReports}
                reports={reports}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                onFilterPress={handleFilterPress}
              />
            }
            contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 130 }}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor="#3b82f6"
                colors={["#3b82f6"]}
              />
            }
            ListFooterComponent={
              <>
                {renderFooter()}
                {renderEndMessage()}
              </>
            }
            ListEmptyComponent={
              !loading ? (
                searchQuery.trim() ? (
                  <View className="py-12 items-center">
                    <Text className="text-gray-500 font-dm-sans-bold text-lg mb-2">
                      No results found
                    </Text>
                    <Text className="text-gray-400 font-dm-sans text-sm">
                      Try a different search term
                    </Text>
                  </View>
                ) : (
                  <ReportsEmptyState error={error} onRetry={onRefresh} />
                )
              ) : undefined
            }
            onEndReached={loadMore}
            onEndReachedThreshold={0.5}
            showsVerticalScrollIndicator={false}
          />

          {/* Filter Sheet */}
          <ReportsFilterSheet
            sheetRef={filterSheetRef}
            filters={filters}
            onFiltersChange={setFilters}
            onReset={handleResetFilters}
          />
        </SafeAreaView>
      </LinearGradient>
    </View>
  );
}
