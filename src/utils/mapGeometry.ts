export type LatLng = { latitude: number; longitude: number };
export type Region = LatLng & { latitudeDelta: number; longitudeDelta: number };
export function point({ latitude, longitude }: LatLng): [number, number] {
  return [longitude, latitude];
}
export function bounds(r: Region): [number, number, number, number] {
  const h = r.latitudeDelta / 2,
    w = r.longitudeDelta / 2;
  return [
    r.longitude - w,
    Math.max(-85.051129, r.latitude - h),
    r.longitude + w,
    Math.min(85.051129, r.latitude + h),
  ];
}
// Sample a geodesic ring so the hotspot radius is in metres at every zoom.
export function ring(center: LatLng, metres: number) {
  const rad = Math.PI / 180,
    lat = center.latitude * rad,
    arc = metres / 6371008.8;
  const vertices = Array.from({ length: 64 }, (_, i) => {
    const angle = (-2 * Math.PI * i) / 64;
    const y = Math.asin(
      Math.sin(lat) * Math.cos(arc) + Math.cos(lat) * Math.sin(arc) * Math.cos(angle),
    );
    const x = Math.atan2(
      Math.sin(angle) * Math.sin(arc) * Math.cos(lat),
      Math.cos(arc) - Math.sin(lat) * Math.sin(y),
    );
    return [center.longitude + x / rad, y / rad];
  });
  return [...vertices, vertices[0]];
}
