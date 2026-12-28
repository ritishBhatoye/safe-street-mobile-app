import { useCallback } from "react";
import { AppState } from "react-native";
import { useFocusEffect } from "expo-router";

// iOS permission sheets briefly go inactive. Only refresh after an actual background transition.
export function useScreenRefresh(refresh: () => void) {
  useFocusEffect(
    useCallback(() => {
      let wasBackgrounded = AppState.currentState === "background";
      if (!wasBackgrounded) refresh();
      const subscription = AppState.addEventListener("change", (state) => {
        if (state === "background") wasBackgrounded = true;
        if (state === "active" && wasBackgrounded) {
          wasBackgrounded = false;
          refresh();
        }
      });
      return () => subscription.remove();
    }, [refresh]),
  );
}
