import {
  Camera,
  type CameraRef,
  GeoJSONSource,
  Layer,
  Map as NativeMap,
  Marker as NativeMarker,
  ViewAnnotation,
} from "@maplibre/maplibre-react-native";
import {
  forwardRef,
  type ReactElement,
  type ReactNode,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { Pressable, StyleSheet, Text, View, type ViewProps } from "react-native";
import { bounds, point, ring, type LatLng, type Region } from "@/utils/mapGeometry";

export type { LatLng, Region };
type Selected = (event: { nativeEvent: { coordinate: LatLng } }) => void;
function selection([longitude, latitude]: [number, number]) {
  return { nativeEvent: { coordinate: { latitude, longitude: ((longitude + 540) % 360) - 180 } } };
}

export interface StreetMapRef {
  animateToRegion(region: Region, duration?: number): void;
}
type Props = Pick<ViewProps, "style" | "pointerEvents"> & {
  initialRegion: Region;
  position?: LatLng | null;
  children?: ReactNode;
  onPress?: Selected;
  showsCompass?: boolean;
  showsScale?: boolean;
};
const StreetMap = forwardRef<StreetMapRef, Props>(function StreetMap(
  { initialRegion, position, children, onPress, style, pointerEvents, showsCompass, showsScale },
  ref,
) {
  const camera = useRef<CameraRef>(null);
  const [initial] = useState(() => ({ bounds: bounds(initialRegion) }));
  const [failed, setFailed] = useState(false);
  useImperativeHandle(
    ref,
    () => ({
      animateToRegion(region, duration = 500) {
        camera.current?.fitBounds(bounds(region), { duration });
      },
    }),
    [],
  );
  return (
    <View style={style} pointerEvents={pointerEvents}>
      {failed ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => setFailed(false)}
          style={styles.fallback}
        >
          <Text style={{ color: "#143b67" }}>
            {pointerEvents === "none" ? "Map unavailable" : "Map unavailable. Tap to retry."}
          </Text>
        </Pressable>
      ) : (
        <NativeMap
          androidView="texture"
          style={styles.map}
          mapStyle="https://tiles.openfreemap.org/styles/liberty"
          attribution
          compass={showsCompass}
          scaleBar={showsScale}
          onDidFailLoadingMap={() => setFailed(true)}
          onPress={onPress ? (event) => onPress(selection(event.nativeEvent.lngLat)) : undefined}
        >
          <Camera ref={camera} initialViewState={initial} />
          {children}
          {position && <Marker coordinate={position} title="Your location" pinColor="#1666ce" />}
        </NativeMap>
      )}
      <Text style={styles.credit} pointerEvents="none">
        OpenFreeMap · © OpenMapTiles · © OpenStreetMap contributors
      </Text>
    </View>
  );
});
export default StreetMap;

type Pin = {
  coordinate: LatLng;
  title?: string;
  description?: string;
  pinColor?: string;
  draggable?: boolean;
  onDragEnd?: Selected;
  onPress?: () => void;
  children?: ReactElement;
};
export function Marker({
  coordinate,
  title,
  description,
  pinColor,
  draggable,
  onDragEnd,
  onPress,
  children,
}: Pin) {
  const pin = children ?? <View style={[styles.dot, { backgroundColor: pinColor ?? "#c81d32" }]} />;
  if (draggable)
    return (
      <ViewAnnotation
        draggable
        anchor="bottom"
        lngLat={point(coordinate)}
        onDragEnd={(e) => onDragEnd?.(selection(e.nativeEvent.lngLat))}
      >
        {pin}
      </ViewAnnotation>
    );
  return (
    <NativeMarker lngLat={point(coordinate)} anchor="center" onPress={onPress}>
      <View
        accessible={!!title}
        accessibilityRole={onPress ? "button" : "image"}
        accessibilityLabel={[title, description].filter(Boolean).join(", ")}
        onAccessibilityTap={onPress}
        collapsable={false}
      >
        {pin}
      </View>
    </NativeMarker>
  );
}
type Stroke = { strokeColor: string; strokeWidth?: number };
export function Polyline({
  coordinates,
  strokeColor,
  strokeWidth,
  lineDashPattern,
}: Stroke & { coordinates: LatLng[]; lineDashPattern?: number[] }) {
  if (coordinates.length < 2) return null;
  return (
    <GeoJSONSource data={{ type: "LineString", coordinates: coordinates.map(point) }}>
      <Layer
        type="line"
        paint={{
          "line-color": strokeColor,
          "line-width": strokeWidth ?? 2,
          ...(lineDashPattern ? { "line-dasharray": lineDashPattern } : {}),
        }}
      />
    </GeoJSONSource>
  );
}
export function Circle({
  center,
  radius,
  fillColor,
  strokeColor,
  strokeWidth,
}: Stroke & { center: LatLng; radius: number; fillColor: string }) {
  if (!Number.isFinite(radius) || radius <= 0) return null;
  return (
    <GeoJSONSource data={{ type: "Polygon", coordinates: [ring(center, radius)] }}>
      <Layer type="fill" paint={{ "fill-color": fillColor }} />
      <Layer type="line" paint={{ "line-color": strokeColor, "line-width": strokeWidth ?? 1 }} />
    </GeoJSONSource>
  );
}
const styles = StyleSheet.create({
  map: { flex: 1 },
  fallback: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#eef4fc" },
  dot: { width: 20, height: 20, borderRadius: 10, borderWidth: 3, borderColor: "white" },
  credit: {
    fontSize: 10,
    textAlign: "center",
    color: "#233349",
    backgroundColor: "white",
    paddingVertical: 2,
  },
});
