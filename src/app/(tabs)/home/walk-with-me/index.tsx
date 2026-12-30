import React, { useState, useRef } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
  useColorScheme,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Redirect, useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import Animated, { FadeInDown, FadeInUp } from "react-native-reanimated";
import { Formik } from "formik";
import { PlanRoute } from "@/components/walk/PlanRoute";
import { enableBackgroundWalk } from "@/services/backgroundWalk";
import type { LatLng } from "@/components/maps/StreetMap";
import { useWalk } from "@/hooks/useWalk";
import { SelectWatchersSheet, SelectWatchersSheetRef } from "@/components/walk/SelectWatchersSheet";
import { initialWalkValues, walkValidationSchema, WalkFormValues } from "@/utils/walkValidation";
import * as Location from "expo-location";

export default function StartWalkScreen() {
  const router = useRouter();
  const colorScheme = useColorScheme();
  const watcherSheetRef = useRef<SelectWatchersSheetRef>(null);
  const formikRef = useRef<any>(null);
  const {
    activeWalk,
    loading: checkingWalk,
    error: walkError,
    refresh,
    createWalk,
    startWalk,
    cancelWalk,
  } = useWalk();

  const [plan, setPlan] = useState<{
    start: LatLng;
    end: LatLng;
    resolve: (value: { path: LatLng[]; background: boolean } | null) => void;
  } | null>(null);
  const [loading, setLoading] = useState(false);

  if (checkingWalk) return <ActivityIndicator size="large" style={{ flex: 1 }} />;
  if (walkError && !loading)
    return (
      <TouchableOpacity onPress={refresh} className="flex-1 justify-center items-center">
        <Text>Unable to check active walk. Tap to retry.</Text>
      </TouchableOpacity>
    );
  if (activeWalk && !loading) return <Redirect href="/(tabs)/home/walk-with-me/active" />;

  const handleAddWatcher = () => {
    watcherSheetRef.current?.show();
  };

  const handleSelectWatcher = (
    watcher: { name: string; phone: string },
    setFieldValue: (field: string, value: any) => void,
    watchers: { name: string; phone: string }[],
  ) => {
    // Check if already added
    const exists = watchers.some((w) => w.phone === watcher.phone);
    if (exists) {
      Alert.alert("Already Added", "This person is already in your watchers list");
      return;
    }
    const phone =
      watcher.phone.includes("@") || /^[a-f0-9-]{36}$/i.test(watcher.phone.trim())
        ? watcher.phone.trim().toLowerCase()
        : watcher.phone.replace(/[\s()-]/g, "");
    if (
      !/^(?:[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}|\+[1-9]\d{7,14}|[^\s@]+@[^\s@]+\.[^\s@]+)$/i.test(
        phone,
      )
    ) {
      Alert.alert(
        "Invalid contact",
        "Use a watcher code, verified provider email or international phone number.",
      );
      return;
    }
    setFieldValue("watchers", [...watchers, { ...watcher, phone }]);
  };

  const handleRemoveWatcher = (
    index: number,
    setFieldValue: (field: string, value: any) => void,
    watchers: { name: string; phone: string }[],
  ) => {
    setFieldValue(
      "watchers",
      watchers.filter((_, i) => i !== index),
    );
  };

  const handleStartWalk = async (values: WalkFormValues) => {
    let createdWalkId: string | undefined;
    try {
      setLoading(true);

      // Get current location
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Error", "Location permission required");
        return;
      }

      const location = await Location.getCurrentPositionAsync({});
      const address = await Location.reverseGeocodeAsync({
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
      }).catch(() => []);

      const destinations = await Location.geocodeAsync(values.destination.trim());
      if (destinations.length !== 1) {
        Alert.alert(
          "Destination not resolved",
          "Enter a complete street address with city and postcode.",
        );
        return;
      }
      const { latitude: destLat, longitude: destLng } = destinations[0];

      const choice = await new Promise<{ path: LatLng[]; background: boolean } | null>((resolve) =>
        setPlan({
          start: { latitude: location.coords.latitude, longitude: location.coords.longitude },
          end: { latitude: destLat, longitude: destLng },
          resolve,
        }),
      );
      if (!choice) return;
      // Create walk
      const walk = await createWalk({
        destination_address: values.destination.trim(),
        destination_lat: destLat,
        destination_lng: destLng,
        estimated_duration: Number(values.estimatedTime),
        watchers: values.watchers.map((w) => ({
          watcher_name: w.name,
          watcher_phone: w.phone,
        })),
      });

      createdWalkId = walk.id;
      // Start walk with current location
      await startWalk({
        walk_id: walk.id,
        planned_path: choice.path,
        start_lat: location.coords.latitude,
        start_lng: location.coords.longitude,
        start_address: address[0]?.street || "Current Location",
      });

      createdWalkId = undefined;
      if (choice.background && !(await enableBackgroundWalk(walk.id).catch(() => false)))
        Alert.alert(
          "Foreground sharing only",
          "Background permission or the location service was unavailable. Keep the walk screen open.",
        );
      router.replace("/(tabs)/home/walk-with-me/active");
    } catch (error: any) {
      if (createdWalkId) await cancelWalk(createdWalkId).catch(() => {});
      Alert.alert("Error", error.message || "Unable to start walk");
    } finally {
      setLoading(false);
    }
  };

  return (
    <View
      style={{
        flex: 1,
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        overflow: "hidden",
      }}
    >
      {plan && (
        <PlanRoute
          start={plan.start}
          end={plan.end}
          onCancel={() => {
            plan.resolve(null);
            setPlan(null);
          }}
          onConfirm={(path, background) => {
            plan.resolve({ path, background });
            setPlan(null);
          }}
        />
      )}
      <BlurView intensity={20} tint={colorScheme === "dark" ? "dark" : "light"} className="flex-1">
        {/* Handle Bar */}
        <View className="items-center py-4">
          <View className="w-12 h-1 bg-gray-400 dark:bg-gray-600 rounded-full" />
        </View>

        {/* Header */}
        <View className="flex-row items-center justify-between px-6 pb-4">
          <View>
            <Text className="text-2xl font-dm-sans-bold text-black dark:text-white">
              Walk with Me
            </Text>
            <Text className="text-gray-600 dark:text-gray-400 font-dm-sans text-sm mt-1">
              Use a code from your watcher’s profile
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => router.back()}
            className="w-10 h-10 rounded-full bg-gray-200 dark:bg-gray-700 items-center justify-center"
          >
            <Ionicons name="close" size={20} color={colorScheme === "dark" ? "#fff" : "#666"} />
          </TouchableOpacity>
        </View>

        <Formik
          innerRef={formikRef}
          initialValues={initialWalkValues}
          validationSchema={walkValidationSchema}
          onSubmit={handleStartWalk}
          validateOnChange={true}
          validateOnBlur={true}
        >
          {(formikProps) => {
            // Store formik reference for use outside render
            formikRef.current = formikProps;
            return (
              <>
                <ScrollView
                  className="flex-1 px-6"
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={{ paddingBottom: 260 }}
                >
                  {/* Destination */}
                  <Animated.View entering={FadeInDown.delay(100).springify()} className="mb-5">
                    <Text className="text-gray-700 dark:text-gray-300 font-dm-sans-semibold mb-2">
                      Where are you going?
                    </Text>
                    <View className="flex-row items-center bg-white/80 dark:bg-gray-800/80 backdrop-blur rounded-xl px-4 py-3 border border-gray-200 dark:border-gray-700">
                      <View className="w-10 h-10 rounded-full bg-blue-50 dark:bg-blue-900/30 items-center justify-center">
                        <Ionicons name="location" size={20} color="#3B82F6" />
                      </View>
                      <TextInput
                        className="flex-1 ml-3 font-dm-sans text-base text-gray-900 dark:text-white"
                        placeholder="Enter destination"
                        placeholderTextColor="#9CA3AF"
                        value={formikProps.values.destination}
                        onChangeText={formikProps.handleChange("destination")}
                        onBlur={formikProps.handleBlur("destination")}
                      />
                    </View>
                    {formikProps.touched.destination && formikProps.errors.destination && (
                      <Text className="text-red-500 text-sm font-dm-sans mt-1">
                        {formikProps.errors.destination}
                      </Text>
                    )}
                  </Animated.View>

                  {/* Estimated Time */}
                  <Animated.View entering={FadeInDown.delay(200).springify()} className="mb-5">
                    <Text className="text-gray-700 dark:text-gray-300 font-dm-sans-semibold mb-2">
                      Estimated time (minutes)
                    </Text>
                    <View className="flex-row items-center bg-white/80 dark:bg-gray-800/80 backdrop-blur rounded-xl px-4 py-3 border border-gray-200 dark:border-gray-700">
                      <View className="w-10 h-10 rounded-full bg-blue-50 dark:bg-blue-900/30 items-center justify-center">
                        <Ionicons name="time" size={20} color="#3B82F6" />
                      </View>
                      <TextInput
                        className="flex-1 ml-3 font-dm-sans text-base text-gray-900 dark:text-white"
                        placeholder="30"
                        placeholderTextColor="#9CA3AF"
                        value={formikProps.values.estimatedTime}
                        onChangeText={formikProps.handleChange("estimatedTime")}
                        onBlur={formikProps.handleBlur("estimatedTime")}
                        keyboardType="number-pad"
                      />
                    </View>
                    {formikProps.touched.estimatedTime && formikProps.errors.estimatedTime && (
                      <Text className="text-red-500 text-sm font-dm-sans mt-1">
                        {formikProps.errors.estimatedTime}
                      </Text>
                    )}
                  </Animated.View>

                  {/* Watchers */}
                  <Animated.View entering={FadeInDown.delay(300).springify()} className="mb-5">
                    <View className="flex-row items-center justify-between mb-3">
                      <Text className="text-gray-700 dark:text-gray-300 font-dm-sans-semibold">
                        Trusted Watchers
                      </Text>
                      <TouchableOpacity
                        onPress={handleAddWatcher}
                        className="bg-blue-500 px-4 py-2 rounded-full active:opacity-80"
                      >
                        <Text className="text-white font-dm-sans-semibold">+ Add</Text>
                      </TouchableOpacity>
                    </View>

                    {formikProps.values.watchers.length === 0 ? (
                      <View className="bg-blue-50/80 dark:bg-blue-900/20 backdrop-blur rounded-xl p-6 border border-blue-100 dark:border-blue-800">
                        <View className="items-center">
                          <View className="w-16 h-16 rounded-full bg-blue-100 dark:bg-blue-900/40 items-center justify-center mb-3">
                            <Ionicons name="people" size={32} color="#3B82F6" />
                          </View>
                          <Text className="text-blue-900 dark:text-blue-100 font-dm-sans-semibold text-center mb-1">
                            No watchers yet
                          </Text>
                          <Text className="text-blue-600 dark:text-blue-300 font-dm-sans text-center text-sm">
                            No one will receive your SOS unless you add a watcher. Ask them to share
                            their watcher code from Profile.
                          </Text>
                        </View>
                      </View>
                    ) : (
                      formikProps.values.watchers.map((watcher, index) => (
                        <Animated.View
                          key={index}
                          entering={FadeInDown.delay(index * 100).springify()}
                          className="bg-white/80 dark:bg-gray-800/80 backdrop-blur rounded-xl p-4 mb-3 flex-row items-center justify-between border border-gray-200 dark:border-gray-700"
                        >
                          <View className="flex-row items-center flex-1">
                            <LinearGradient
                              colors={["#3B82F6", "#2563EB"]}
                              className="w-12 h-12 rounded-full items-center justify-center"
                            >
                              <Ionicons name="person" size={24} color="white" />
                            </LinearGradient>
                            <View className="ml-3 flex-1">
                              <Text className="font-dm-sans-bold text-gray-900 dark:text-white">
                                {watcher.name}
                              </Text>
                              <Text className="font-dm-sans text-sm text-gray-500 dark:text-gray-400">
                                {watcher.phone}
                              </Text>
                            </View>
                          </View>
                          <TouchableOpacity
                            onPress={() =>
                              handleRemoveWatcher(
                                index,
                                formikProps.setFieldValue,
                                formikProps.values.watchers,
                              )
                            }
                            className="w-8 h-8 rounded-full bg-red-50 dark:bg-red-900/30 items-center justify-center"
                          >
                            <Ionicons name="close" size={20} color="#EF4444" />
                          </TouchableOpacity>
                        </Animated.View>
                      ))
                    )}
                    {formikProps.touched.watchers &&
                      formikProps.errors.watchers &&
                      typeof formikProps.errors.watchers === "string" && (
                        <Text className="text-red-500 text-sm font-dm-sans mt-1">
                          {formikProps.errors.watchers}
                        </Text>
                      )}
                  </Animated.View>

                  {/* Safety Features */}
                  <Animated.View entering={FadeInDown.delay(400).springify()} className="mb-5">
                    <View className="bg-green-50/80 dark:bg-green-900/20 backdrop-blur rounded-2xl p-5 border border-green-200 dark:border-green-800">
                      <View className="flex-row items-center mb-3">
                        <View className="w-10 h-10 rounded-full bg-green-500 items-center justify-center">
                          <Ionicons name="shield-checkmark" size={20} color="white" />
                        </View>
                        <Text className="font-dm-sans-bold text-green-900 dark:text-green-100 text-lg ml-3">
                          Safety Features
                        </Text>
                      </View>
                      {[
                        { icon: "radio-button-on", text: "Live location sharing" },
                        {
                          icon: "notifications",
                          text: "Watcher updates when the app is connected",
                        },
                        {
                          icon: "navigate",
                          text: "Choose a route and optional background sharing before starting",
                        },
                        { icon: "warning", text: "One-tap SOS button" },
                      ].map((feature, index) => (
                        <View key={index} className="flex-row items-center py-1.5">
                          <Ionicons name={feature.icon as any} size={16} color="#22C55E" />
                          <Text className="font-dm-sans text-green-800 dark:text-green-200 ml-2">
                            {feature.text}
                          </Text>
                        </View>
                      ))}
                    </View>
                  </Animated.View>
                </ScrollView>

                {/* Start Button */}
                <View className="absolute bottom-28 left-0 right-0 px-6 py-6 bg-white/80 dark:bg-gray-900/80 backdrop-blur border-t border-gray-200 dark:border-gray-700">
                  <Animated.View entering={FadeInUp.delay(500).springify()}>
                    <TouchableOpacity
                      onPress={() => formikProps.handleSubmit()}
                      disabled={loading || !formikProps.isValid}
                      className="overflow-hidden rounded-2xl shadow-lg"
                      activeOpacity={0.8}
                    >
                      <LinearGradient
                        colors={["#3B82F6", "#2563EB", "#1D4ED8"]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={{
                          paddingVertical: 10,
                          justifyContent: "center",
                          flexDirection: "row",
                          alignItems: "center",
                        }}
                      >
                        <Ionicons name="walk" size={24} color="white" />
                        <Text className="text-white font-dm-sans-bold text-lg ml-2">
                          {loading ? "Starting Walk..." : "Start Walking"}
                        </Text>
                      </LinearGradient>
                    </TouchableOpacity>
                  </Animated.View>
                </View>

                {/* Watcher Selection Sheet */}
                <SelectWatchersSheet
                  ref={watcherSheetRef}
                  onSelectWatcher={(watcher) => {
                    if (formikRef.current) {
                      handleSelectWatcher(
                        watcher,
                        formikRef.current.setFieldValue,
                        formikRef.current.values.watchers,
                      );
                    }
                  }}
                />
              </>
            );
          }}
        </Formik>
      </BlurView>
    </View>
  );
}
