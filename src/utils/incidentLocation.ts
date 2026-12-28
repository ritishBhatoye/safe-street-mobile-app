/** Supabase PostGIS points can be GeoJSON, WKT or hexadecimal (E)WKB. */
export function parseIncidentLocation(
  value: unknown,
): { latitude: number; longitude: number } | null {
  let coordinates: unknown;
  if (typeof value === "object" && value !== null && "coordinates" in value) {
    coordinates = value.coordinates;
  } else if (typeof value === "string") {
    const match = value.match(/^(?:SRID=4326;)?POINT\s*\(\s*([^\s]+)\s+([^\s]+)\s*\)$/i);
    if (match) coordinates = [Number(match[1]), Number(match[2])];
    else {
      const hex = value.replace(/^\\x/, "");
      if (/^[0-9a-f]+$/i.test(hex) && hex.length >= 42 && hex.length % 2 === 0) {
        const bytes = Uint8Array.from(hex.match(/../g)!, (part) => parseInt(part, 16));
        const view = new DataView(bytes.buffer);
        const little = bytes[0] === 1;
        const type = view.getUint32(1, little);
        const offset = type & 0x20000000 ? 9 : 5;
        if ((bytes[0] === 0 || little) && (type & 0xffff) === 1 && bytes.length >= offset + 16) {
          coordinates = [view.getFloat64(offset, little), view.getFloat64(offset + 8, little)];
        }
      }
    }
  }
  if (!Array.isArray(coordinates)) return null;
  const [longitude, latitude] = coordinates;
  if (
    typeof longitude !== "number" ||
    typeof latitude !== "number" ||
    !Number.isFinite(longitude) ||
    !Number.isFinite(latitude) ||
    Math.abs(longitude) > 180 ||
    Math.abs(latitude) > 90
  )
    return null;
  return { latitude, longitude };
}
