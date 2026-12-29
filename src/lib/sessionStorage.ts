import * as SecureStore from "expo-secure-store";
import AsyncStorage from "@react-native-async-storage/async-storage";
const options = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };
// Alternate slots so a failed refresh cannot publish half a session.
async function clear(key: string, slot: string | null) {
  if (!slot) return;
  const [id, total] = slot.split(".");
  for (let i = 0; i < Number(total); i++)
    await SecureStore.deleteItemAsync(key + "." + id + "." + i, options);
}
async function setItem(key: string, value: string) {
  const old = await SecureStore.getItemAsync(key, options);
  const id = old?.startsWith("a.") ? "b" : "a";
  const chunks = value.match(/[\s\S]{1,450}/gu) ?? [""];
  for (let i = 0; i < chunks.length; i++)
    await SecureStore.setItemAsync(key + "." + id + "." + i, chunks[i], options);
  await SecureStore.setItemAsync(key, id + "." + chunks.length, options);
  await AsyncStorage.removeItem(key);
  await clear(key, old);
}
export const sessionStorage = {
  setItem,
  async getItem(key: string) {
    const meta = await SecureStore.getItemAsync(key, options);
    if (!meta) {
      const legacy = await AsyncStorage.getItem(key);
      if (legacy) await setItem(key, legacy);
      return legacy;
    }
    const [id, total] = meta.split(".");
    const chunks = await Promise.all(
      Array.from({ length: Number(total) }, (_, i) =>
        SecureStore.getItemAsync(key + "." + id + "." + i, options),
      ),
    );
    return chunks.includes(null) ? null : chunks.join("");
  },
  async removeItem(key: string) {
    const old = await SecureStore.getItemAsync(key, options);
    await AsyncStorage.removeItem(key);
    await SecureStore.deleteItemAsync(key, options);
    await clear(key, old);
  },
};
