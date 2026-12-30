import React, { useRef, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StatusBar,
  ScrollView,
  useWindowDimensions,
  useColorScheme,
  Share,
  Alert,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import MapView, { Marker } from "@/components/maps/StreetMap";
import PagerView from "react-native-pager-view";
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import { Incident } from "@/types/incidents";
import { parseIncidentLocation } from "@/utils/incidentLocation";
import { supabase } from "@/lib/supabase";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useConfirmIncidentMutation } from "@/store/api/incidentsApi";
import { useAuth } from "@/contexts/AuthContext";
import { ActionSheet } from "@/components/elements/ActionSheet";
import { ActionSheetRef } from "react-native-actions-sheet";

export default function ReportDetailScreen() {
  const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = useWindowDimensions();
  const CARD_WIDTH = SCREEN_WIDTH * 0.9;
  const CARD_HEIGHT = SCREEN_HEIGHT * 0.68;

  const params = useLocalSearchParams();
  const router = useRouter();
  const pagerRef = useRef<PagerView>(null);
  const menuSheetRef = useRef<ActionSheetRef>(null);
  const colorScheme = useColorScheme();

  const { user } = useAuth();
  const [confirmIncident, { isLoading: confirming }] = useConfirmIncidentMutation();
  const ids = typeof params.ids === "string" ? params.ids : "";
  const [reports, setReports] = useState<Incident[]>([]);
  const [loading, setLoading] = useState(true);
  const [retry, setRetry] = useState(0);
  const [failure, setFailure] = useState(false);
  React.useEffect(() => {
    const keys = ids
      .split(",")
      .slice(0, 21)
      .filter((key) => /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(key));
    let active = true;
    setFailure(false);
    setLoading(true);
    const load = async () => {
      try {
        if (!keys.length) {
          setReports([]);
          return;
        }
        const { data, error } = await supabase.from("incidents").select("*").in("id", keys);
        if (error) throw error;
        if (!active) return;
        const rows = keys.flatMap((key) => {
          const row = data.find((item) => item.id === key);
          return row ? [{ ...row, location: parseIncidentLocation(row.location) }] : [];
        });
        const selected = keys[Number(params.initialIndex) || 0];
        setReports(rows);
        setCurrentPage(
          Math.max(
            0,
            rows.findIndex((r) => r.id === selected),
          ),
        );
      } catch {
        if (active) setFailure(true);
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [ids, params.initialIndex, retry]);
  const initialIndex = Math.min(
    Math.max(0, Number(params.initialIndex) || 0),
    Math.max(0, reports.length - 1),
  );

  const [currentPage, setCurrentPage] = useState(initialIndex);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const reportId = reports[currentPage]?.id;
  const bookmarkKey = user && reportId ? `bookmark:${user.id}:${reportId}` : null;
  React.useEffect(() => {
    let cancelled = false;
    setIsBookmarked(false);
    if (bookmarkKey)
      AsyncStorage.getItem(bookmarkKey)
        .then((value) => {
          if (!cancelled) setIsBookmarked(value === "true");
        })
        .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [bookmarkKey]);

  // Animation
  const scale = useSharedValue(0.92);
  const radius = useSharedValue(28);

  const expandCard = () => {
    setIsExpanded(true);
    scale.value = withSpring(1, { damping: 15 });
    radius.value = withSpring(0, { damping: 15 });
  };

  const collapseCard = () => {
    setIsExpanded(false);
    scale.value = withSpring(0.92, { damping: 15 });
    radius.value = withSpring(28, { damping: 15 });
  };

  const cardStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    borderRadius: radius.value,
  }));

  // Menu Actions
  const handleShareReport = async () => {
    const currentReport = reports[currentPage];
    try {
      await Share.share({
        message: `Check out this safety report: ${currentReport.title}\n\nLocation: ${currentReport.address || "Location not provided"}\nStatus: ${currentReport.status}\nPriority: ${currentReport.severity}\n\nDescription: ${currentReport.description}`,
        title: "Safety Report",
      });
    } catch (error) {
      console.error("Error sharing report:", error);
    }
    menuSheetRef.current?.hide();
  };

  const handleBookmarkReport = async () => {
    if (!bookmarkKey) return;
    try {
      if (isBookmarked) await AsyncStorage.removeItem(bookmarkKey);
      else await AsyncStorage.setItem(bookmarkKey, "true");
      setIsBookmarked(!isBookmarked);
    } catch {
      Alert.alert("Error", "Unable to save bookmark");
    }
    menuSheetRef.current?.hide();
  };

  const handleReportIssue = () => {
    const flag = async (reason: string) => {
      if (!user || !reportId) return;
      const { error } = await supabase.from("incident_flags").upsert(
        {
          incident_id: reportId,
          user_id: user.id,
          reason,
        },
        { onConflict: "incident_id,user_id" },
      );
      Alert.alert(
        error ? "Unable to submit" : "Flag submitted",
        error?.message || "Thank you for reporting an issue.",
      );
    };
    Alert.alert("Report Issue", "Why are you flagging this incident?", [
      { text: "Inappropriate Content", onPress: () => flag("inappropriate") },
      { text: "False Information", onPress: () => flag("false_information") },
      { text: "Spam", onPress: () => flag("spam") },
      { text: "Cancel", style: "cancel" },
    ]);
    menuSheetRef.current?.hide();
  };

  const openMenu = () => {
    menuSheetRef.current?.show();
  };

  if (loading || failure || reports.length === 0) {
    return (
      <SafeAreaView className="flex-1 bg-white dark:bg-black">
        <View className="flex-1 items-center justify-center">
          <Text className="text-black dark:text-white">
            {loading
              ? "Loading reports…"
              : failure
                ? "Could not load reports"
                : "Report unavailable"}
          </Text>
          {failure && (
            <TouchableOpacity onPress={() => setRetry((r) => r + 1)}>
              <Text className="p-4 text-blue-600">Retry</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)/reports"))}
          >
            <Text className="p-4 text-blue-600">Back to reports</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // Colors
  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "critical":
        return "#ef4444";
      case "danger":
        return "#f97316";
      case "caution":
        return "#f59e0b";
      case "safe":
        return "#10b981";
      default:
        return "#6b7280";
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "resolved":
        return "#22c55e";
      case "investigating":
        return "#3b82f6";
      case "pending":
        return "#f59e0b";
      case "closed":
        return "#6b7280";
      default:
        return "#6b7280";
    }
  };

  return (
    <View className="flex-1 bg-white dark:bg-black">
      <StatusBar barStyle="light-content" />

      {/* Dimmed Overlay when expanded */}
      {isExpanded && (
        <Animated.View
          className="absolute inset-0 bg-black/60 dark:bg-black/60 z-0"
          pointerEvents="none"
        />
      )}

      {/* Header */}
      <SafeAreaView edges={["top"]} className="absolute top-0 left-0 right-0 z-20">
        <BlurView
          intensity={20}
          tint={colorScheme === "dark" ? "dark" : "light"}
          className="px-4 py-3"
        >
          <View className="flex-row items-center justify-between">
            <TouchableOpacity
              onPress={() =>
                isExpanded
                  ? collapseCard()
                  : router.canGoBack()
                    ? router.back()
                    : router.replace("/(tabs)/reports")
              }
              className="w-10 h-10 rounded-full bg-black/20 dark:bg-white/20 items-center justify-center"
            >
              <Ionicons
                name={isExpanded ? "arrow-down" : "close"}
                size={20}
                color={colorScheme === "dark" ? "#fff" : "#000"}
              />
            </TouchableOpacity>

            <Text className="text-black dark:text-white font-dm-sans-bold text-base">
              {currentPage + 1} / {reports.length}
            </Text>

            <TouchableOpacity
              onPress={openMenu}
              className="w-10 h-10 rounded-full bg-black/20 dark:bg-white/20 items-center justify-center"
            >
              <Ionicons
                name="ellipsis-horizontal"
                size={24}
                color={colorScheme === "dark" ? "#ffffff" : "#000000"}
              />
            </TouchableOpacity>
          </View>
        </BlurView>
      </SafeAreaView>

      {/* PagerView */}
      <PagerView
        ref={pagerRef}
        style={{ flex: 1 }}
        initialPage={currentPage}
        onPageSelected={(e) => {
          setCurrentPage(e.nativeEvent.position);
          collapseCard();
        }}
      >
        {reports.map((report, index) => (
          <View key={report.id} className="flex-1 items-center justify-center px-4">
            {/* Animated Report Card */}
            <Animated.View
              style={[
                {
                  width: isExpanded ? SCREEN_WIDTH : CARD_WIDTH,
                  height: isExpanded ? SCREEN_HEIGHT : CARD_HEIGHT,
                  overflow: "hidden",
                },
                cardStyle,
              ]}
            >
              <TouchableOpacity
                activeOpacity={1}
                onPress={() => (isExpanded ? collapseCard() : expandCard())}
                className="flex-1"
              >
                <LinearGradient
                  colors={colorScheme === "dark" ? ["#1c1c1c", "#000000"] : ["#f8f9fa", "#ffffff"]}
                  style={{ flex: 1 }}
                >
                  <ScrollView
                    contentContainerStyle={{
                      padding: 22,
                      paddingTop: isExpanded ? 120 : 22,
                      paddingBottom: isExpanded ? 150 : 22,
                    }}
                    scrollEnabled={isExpanded}
                    showsVerticalScrollIndicator={false}
                  >
                    {/* Priority Badge */}
                    <View
                      className="self-start px-4 py-2 rounded-full mb-4"
                      style={{ backgroundColor: `${getPriorityColor(report.severity)}20` }}
                    >
                      <Text
                        className="font-dm-sans-bold text-xs uppercase"
                        style={{ color: getPriorityColor(report.severity) }}
                      >
                        {report.severity}
                      </Text>
                    </View>

                    {/* Title */}
                    <Text className="text-black dark:text-white font-dm-sans-bold text-2xl mb-4">
                      {report.title}
                    </Text>

                    {/* Location & Date */}
                    <View className="flex-row items-center gap-4 mb-6">
                      <View className="flex-row items-center">
                        <Ionicons name="location" size={14} color="#6b7280" />
                        <Text className="text-gray-600 dark:text-gray-400 ml-1">
                          {report.address || "Location not provided"}
                        </Text>
                      </View>
                      <View className="flex-row items-center">
                        <Ionicons name="time" size={14} color="#6b7280" />
                        <Text className="text-gray-600 dark:text-gray-400 ml-1">
                          {new Date(report.created_at).toLocaleDateString()}
                        </Text>
                      </View>
                    </View>

                    {/* Description */}
                    <BlurView
                      intensity={40}
                      tint={colorScheme === "dark" ? "dark" : "light"}
                      className="rounded-3xl p-4 mb-5"
                    >
                      <Text className="text-black/90 dark:text-white/90">{report.description}</Text>
                    </BlurView>

                    {currentPage === index &&
                      report.location &&
                      Number.isFinite(report.location.latitude) &&
                      Number.isFinite(report.location.longitude) &&
                      Math.abs(report.location.latitude) <= 90 &&
                      Math.abs(report.location.longitude) <= 180 && (
                        <MapView
                          pointerEvents="none"
                          style={{ height: 150, marginVertical: 12 }}
                          initialRegion={{
                            latitude: report.location.latitude,
                            longitude: report.location.longitude,
                            latitudeDelta: 0.012,
                            longitudeDelta: 0.012,
                          }}
                        >
                          <Marker coordinate={report.location} />
                        </MapView>
                      )}
                    {isExpanded && (
                      <>
                        {/* Status */}
                        <BlurView
                          intensity={40}
                          tint={colorScheme === "dark" ? "dark" : "light"}
                          className="rounded-3xl p-4 mb-5"
                        >
                          <Text className="text-gray-600 dark:text-gray-400 text-xs uppercase mb-2">
                            Status
                          </Text>
                          <View className="flex-row items-center">
                            <View
                              className="w-2 h-2 rounded-full mr-2"
                              style={{ backgroundColor: getStatusColor(report.status) }}
                            />
                            <Text className="text-black dark:text-white capitalize">
                              {report.status}
                            </Text>
                          </View>
                        </BlurView>

                        {/* Type */}
                        <BlurView
                          intensity={40}
                          tint={colorScheme === "dark" ? "dark" : "light"}
                          className="rounded-3xl p-4 mb-5"
                        >
                          <Text className="text-gray-600 dark:text-gray-400 text-xs uppercase mb-2">
                            Incident Type
                          </Text>
                          <Text className="text-black dark:text-white capitalize">
                            {report.type}
                          </Text>
                        </BlurView>

                        {/* ID */}
                        <BlurView
                          intensity={40}
                          tint={colorScheme === "dark" ? "dark" : "light"}
                          className="rounded-3xl p-4"
                        >
                          <Text className="text-gray-600 dark:text-gray-400 text-xs uppercase mb-2">
                            Report ID
                          </Text>
                          <Text className="text-black/80 dark:text-white/80">
                            #{report.id.slice(0, 8)}
                          </Text>
                        </BlurView>
                      </>
                    )}
                  </ScrollView>
                </LinearGradient>
              </TouchableOpacity>
            </Animated.View>
          </View>
        ))}
      </PagerView>

      {/* Menu Action Sheet */}
      <ActionSheet ref={menuSheetRef} title="Report Options" subtitle={reports[currentPage]?.title}>
        <View className="space-y-2">
          {/* Share Report */}
          <TouchableOpacity
            onPress={handleShareReport}
            className="flex-row items-center p-4 rounded-2xl bg-gray-50 dark:bg-gray-800"
          >
            <View className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-900 items-center justify-center mr-3">
              <Ionicons name="share-outline" size={20} color="#3B82F6" />
            </View>
            <View className="flex-1">
              <Text className="text-black dark:text-white font-dm-sans-medium text-base">
                Share Report
              </Text>
              <Text className="text-gray-600 dark:text-gray-400 font-dm-sans text-sm">
                Share this report with others
              </Text>
            </View>
          </TouchableOpacity>

          {/* Bookmark Report */}
          <TouchableOpacity
            onPress={handleBookmarkReport}
            className="flex-row items-center p-4 rounded-2xl bg-gray-50 dark:bg-gray-800"
          >
            <View className="w-10 h-10 rounded-full bg-yellow-100 dark:bg-yellow-900 items-center justify-center mr-3">
              <Ionicons
                name={isBookmarked ? "bookmark" : "bookmark-outline"}
                size={20}
                color="#F59E0B"
              />
            </View>
            <View className="flex-1">
              <Text className="text-black dark:text-white font-dm-sans-medium text-base">
                {isBookmarked ? "Remove Bookmark" : "Bookmark Report"}
              </Text>
              <Text className="text-gray-600 dark:text-gray-400 font-dm-sans text-sm">
                {isBookmarked ? "Remove from saved reports" : "Save for later reference"}
              </Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            disabled={confirming || !reportId}
            onPress={async () => {
              if (!reportId || confirming) return;
              try {
                const incident = await confirmIncident(reportId).unwrap();
                menuSheetRef.current?.hide();
                Alert.alert(
                  "Confirmation recorded",
                  `Total confirmations: ${incident.confirmed_count}. Each account counts once.`,
                );
              } catch {
                Alert.alert("Unable to confirm", "Check your connection and try again.");
              }
            }}
            className="flex-row items-center p-4 rounded-2xl bg-gray-50 dark:bg-gray-800"
          >
            <View className="w-10 h-10 rounded-full bg-green-100 items-center justify-center mr-3">
              <Ionicons name="checkmark-circle-outline" size={22} color="#15803D" />
            </View>
            <Text className="text-black dark:text-white font-dm-sans-medium text-base">
              {confirming ? "Confirming…" : "I witnessed this incident"}
            </Text>
          </TouchableOpacity>
          {/* Report Issue */}
          <TouchableOpacity
            onPress={handleReportIssue}
            className="flex-row items-center p-4 rounded-2xl bg-gray-50 dark:bg-gray-800"
          >
            <View className="w-10 h-10 rounded-full bg-red-100 dark:bg-red-900 items-center justify-center mr-3">
              <Ionicons name="flag-outline" size={20} color="#EF4444" />
            </View>
            <View className="flex-1">
              <Text className="text-black dark:text-white font-dm-sans-medium text-base">
                Report Issue
              </Text>
              <Text className="text-gray-600 dark:text-gray-400 font-dm-sans text-sm">
                Flag inappropriate content
              </Text>
            </View>
          </TouchableOpacity>
        </View>
      </ActionSheet>
    </View>
  );
}
