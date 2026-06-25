import type { CityInfo, WeatherData, SimulationResult } from "./types";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;
const FUNCTION_URL = `${SUPABASE_URL}/functions/v1/urban-heat-api`;

async function handle<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error((err as { error: string }).error || "Request failed");
  }
  return res.json() as Promise<T>;
}

export async function searchCity(cityName: string): Promise<CityInfo> {
  const res = await fetch(`${FUNCTION_URL}/search?city=${encodeURIComponent(cityName)}`);
  const data = await handle<{ city: CityInfo }>(res);
  return data.city;
}

export async function fetchWeather(lat: number, lng: number): Promise<WeatherData> {
  const res = await fetch(`${FUNCTION_URL}/data?lat=${lat}&lng=${lng}`);
  return handle<WeatherData>(res);
}

export async function simulateGreenery(
  currentTemp: number,
  currentGreenery: number,
  targetGreenery: number
): Promise<SimulationResult> {
  const res = await fetch(`${FUNCTION_URL}/simulate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ currentTemp, currentGreenery, targetGreenery }),
  });
  return handle<SimulationResult>(res);
}
