import "server-only";
import { cacheLife, cacheTag } from "next/cache";

// Current weather from Open-Meteo (https://open-meteo.com): free, no API key, no visitor data sent —
// the server asks for one fixed location. Disable with WEATHER_ENABLED=false.
// Location defaults to Nagarkot; override with WEATHER_LAT / WEATHER_LON / WEATHER_PLACE.

export type Weather = { place: string; tempC: number; label: string };

const LABELS: [number[], string][] = [
  [[0], "सफा आकाश"],
  [[1, 2], "आंशिक बदली"],
  [[3], "बदली"],
  [[45, 48], "कुहिरो"],
  [[51, 53, 55, 56, 57], "सिमसिमे वर्षा"],
  [[61, 63, 65, 66, 67, 80, 81, 82], "वर्षा"],
  [[71, 73, 75, 77, 85, 86], "हिमपात"],
  [[95, 96, 99], "चट्याङसहित वर्षा"],
];

export async function getWeather(): Promise<Weather | null> {
  "use cache";
  cacheLife({ stale: 900, revalidate: 1800, expire: 7200 });
  cacheTag("weather");
  if (process.env.WEATHER_ENABLED === "false") return null;
  const lat = Number(process.env.WEATHER_LAT ?? 27.7152);
  const lon = Number(process.env.WEATHER_LON ?? 85.5206);
  const place = process.env.WEATHER_PLACE ?? "नगरकोट";
  try {
    const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code&timezone=Asia%2FKathmandu`, {
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return null;
    const j = (await res.json()) as { current?: { temperature_2m?: number; weather_code?: number } };
    const t = j.current?.temperature_2m;
    if (typeof t !== "number") return null;
    const code = j.current?.weather_code ?? -1;
    return { place, tempC: Math.round(t), label: LABELS.find(([codes]) => codes.includes(code))?.[1] ?? "" };
  } catch {
    return null;
  }
}
