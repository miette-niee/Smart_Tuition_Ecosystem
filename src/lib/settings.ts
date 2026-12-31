import { prisma } from "@/models/db/prisma";

const SETTING_KEYS = {
  lat: "center_lat",
  lng: "center_lng",
  radius: "checkin_radius_m",
} as const;

export interface CenterLocation {
  lat: number;
  lng: number;
  radiusMeters: number;
}

export async function getCenterLocation(): Promise<CenterLocation | null> {
  const rows = await prisma.systemSetting.findMany({
    where: { key: { in: Object.values(SETTING_KEYS) } },
  });
  const byKey = new Map(rows.map((row) => [row.key, row.value]));

  const lat = Number(byKey.get(SETTING_KEYS.lat));
  const lng = Number(byKey.get(SETTING_KEYS.lng));
  const radiusMeters = Number(byKey.get(SETTING_KEYS.radius));

  if (!Number.isFinite(lat) || !Number.isFinite(lng) || !Number.isFinite(radiusMeters)) {
    return null;
  }
  if (radiusMeters <= 0) return null;

  return { lat, lng, radiusMeters };
}

export function distanceMeters(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const EARTH_RADIUS_M = 6_371_000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;

  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;

  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

export async function checkOnSite(coords: { lat: number; lng: number }): Promise<string | null> {
  const center = await getCenterLocation();
  if (!center) {
    return "Check-in location has not been set up yet — ask the center to configure it in Settings.";
  }
  const distance = distanceMeters(coords, center);
  if (distance > center.radiusMeters) {
    return `You're too far from the center to check in (about ${Math.round(distance)}m away).`;
  }
  return null;
}
