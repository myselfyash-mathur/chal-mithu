import type { LatLng } from "@/lib/contracts/provider";

const rad = (d: number) => (d * Math.PI) / 180;
export { distanceKm } from "@/lib/catalog/cities";
export function boundingBox(c: LatLng, km: number) {
  const dLat = km / 111;
  const dLng = km / (111 * Math.cos(rad(c.lat)));
  return { south: c.lat - dLat, north: c.lat + dLat, west: c.lng - dLng, east: c.lng + dLng };
}
