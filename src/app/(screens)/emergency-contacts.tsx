import { EmergencyCard } from "@/components/home/EmergencyCard";
import { ScrollView, Text } from "react-native";
import { EmergencyContactsCard } from "@/components/profile/EmergencyContactsCard";

export default function EmergencyContactsScreen() {
  return (
    <ScrollView
      className="flex-1 bg-gray-50 dark:bg-gray-900"
      contentContainerStyle={{ padding: 16 }}
    >
      <EmergencyCard hideManage />
      <Text className="mb-4 text-gray-600 dark:text-gray-300">
        Manage trusted contacts for your walks. Saving a contact does not send them a message.
      </Text>
      <EmergencyContactsCard />
    </ScrollView>
  );
}
