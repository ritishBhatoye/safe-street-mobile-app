import { Component, type ComponentType } from "react";
import { Pressable, Text, View } from "react-native";

// Never include error payloads or session information in diagnostics.
export function monitorRoot(Root: ComponentType) {
  return class LocalBoundary extends Component {
    state = { failed: false };
    static getDerivedStateFromError() {
      return { failed: true };
    }
    componentDidCatch() {
      console.error("Safe Street: rendering failed. Check walk sharing after recovery.");
    }
    render() {
      if (!this.state.failed) return <Root />;
      return (
        <View style={{ flex: 1, justifyContent: "center", padding: 28, backgroundColor: "white" }}>
          <Text accessibilityRole="alert" style={{ fontSize: 18, color: "#111827" }}>
            Safe Street could not display this screen. Walk sharing may be interrupted. Contact your
            watcher directly. In an emergency, call local emergency services.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => this.setState({ failed: false })}
            style={{ paddingVertical: 20 }}
          >
            <Text style={{ fontSize: 18, color: "#064EA2" }}>Try reopening Safe Street</Text>
          </Pressable>
        </View>
      );
    }
  };
}
