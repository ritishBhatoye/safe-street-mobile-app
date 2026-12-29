import * as TaskManager from "expo-task-manager";
import * as Location from "expo-location";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { walkService } from "./walk.service";

const TASK = "safe-street-walk-v1";
const KEY = "safe-street-active-walk";
const options = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };
export async function stopBackgroundWalk(expectedId?: string) {
  if (Platform.OS === "web") return;
  const id = await SecureStore.getItemAsync(KEY, options);
  if (expectedId && expectedId !== id) return;
  await SecureStore.deleteItemAsync(KEY, options);
  if (await Location.hasStartedLocationUpdatesAsync(TASK))
    await Location.stopLocationUpdatesAsync(TASK);
}
export async function backgroundRunning(id: string) {
  return (
    Platform.OS !== "web" &&
    (await SecureStore.getItemAsync(KEY, options)) === id &&
    (await Location.hasStartedLocationUpdatesAsync(TASK)) &&
    (await Location.getBackgroundPermissionsAsync()).granted
  );
}
export async function enableBackgroundWalk(id: string) {
  if (Platform.OS === "web" || !(await TaskManager.isAvailableAsync())) return false;
  if (await backgroundRunning(id)) return true;
  if (!(await Location.getForegroundPermissionsAsync()).granted) return false;
  if (!(await Location.requestBackgroundPermissionsAsync()).granted) return false;
  await stopBackgroundWalk();
  await SecureStore.setItemAsync(KEY, id, options);
  try {
    await Location.startLocationUpdatesAsync(TASK, {
      accuracy: Location.Accuracy.High,
      timeInterval: 10000,
      distanceInterval: 0,
      activityType: Location.ActivityType.Fitness,
      pausesUpdatesAutomatically: false,
      showsBackgroundLocationIndicator: true,
      foregroundService: {
        notificationTitle: "Safe Street walk in progress",
        notificationBody:
          "Sharing location with your selected watchers. Open Safe Street to end the walk.",
        killServiceOnDestroy: true,
      },
    });
    return true;
  } catch (error) {
    await stopBackgroundWalk(id).catch(() => {});
    throw error;
  }
}
if (Platform.OS !== "web" && !TaskManager.isTaskDefined(TASK)) {
  TaskManager.defineTask<{ locations: Location.LocationObject[] }>(
    TASK,
    async ({ data, error }) => {
      if (error || !data?.locations?.length) return;
      const id = await SecureStore.getItemAsync(KEY, options);
      if (!id) {
        await stopBackgroundWalk();
        return;
      }
      // Process in timestamp order. Never replay a long offline trail as live movement.
      for (const sample of data.locations.slice(-12).sort((a, b) => a.timestamp - b.timestamp)) {
        if (Date.now() - sample.timestamp > 120000) continue;
        try {
          const result = await walkService.updateLastLocation(id, {
            ...sample.coords,
            accuracy: sample.coords.accuracy ?? undefined,
            speed: sample.coords.speed ?? undefined,
            heading: sample.coords.heading ?? undefined,
            timestamp: sample.timestamp,
          });
          if (result === "ended") {
            await stopBackgroundWalk(id);
            return;
          }
        } catch {
          break;
        }
      }
    },
  );
}
