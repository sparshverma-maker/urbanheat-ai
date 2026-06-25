import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

// Open-Meteo Geocoding API (no key required)
const GEOCODE_URL = "https://geocoding-api.open-meteo.com/v1/search";
// Open-Meteo Forecast API (no key required) — acts as our "satellite" data source
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";

interface CityResult {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  country: string;
  admin1?: string;
}

interface GeoResponse {
  results?: CityResult[];
}

interface MeteoResponse {
  current?: {
    time: string;
    temperature_2m: number;
    apparent_temperature: number;
    relative_humidity_2m: number;
    wind_speed_10m: number;
    cloud_cover: number;
  };
  hourly?: {
    time: string[];
    temperature_2m: number[];
    apparent_temperature: number[];
    relative_humidity_2m: number[];
  };
  daily?: {
    time: string[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    weather_code: number[];
  };
}

// Estimate NDVI (vegetation index) from climate proxies.
// Lower temperatures + higher humidity + more clouds => more vegetation.
function estimateGreenery(
  tempC: number,
  humidity: number,
  cloudPct: number,
  lat: number
): { greeneryPct: number; ndvi: number } {
  // Base from humidity (vegetation transpires -> humidity)
  const humidityScore = Math.min(100, Math.max(0, humidity)) / 100;
  // Cloud cover proxy for vegetation presence
  const cloudScore = Math.min(100, Math.max(0, cloudPct)) / 100;
  // Temperature inverse — cooler areas tend to have more canopy in urban zones
  const tempScore = Math.max(0, Math.min(1, (45 - tempC) / 35));
  // Latitude adjustment — equatorial regions have higher baseline greenery potential
  const latFactor = 1 - Math.min(1, Math.abs(lat) / 90);

  let greeneryPct =
    0.4 * humidityScore + 0.25 * cloudScore + 0.25 * tempScore + 0.1 * latFactor;
  greeneryPct = Math.min(0.95, Math.max(0.05, greeneryPct)) * 100;

  // NDVI ranges 0 (bare) to 1 (dense vegetation)
  const ndvi = Math.min(0.85, Math.max(0.05, greeneryPct / 100 * 0.85));
  return { greeneryPct: Math.round(greeneryPct * 10) / 10, ndvi: Math.round(ndvi * 1000) / 1000 };
}

// Simple ML-style temperature projection based on greenery change.
// Derived from established urban forestry research: ~0.1°C cooling per 1% canopy increase.
function projectTemp(currentTemp: number, currentGreenery: number, targetGreenery: number): number {
  const deltaGreenery = targetGreenery - currentGreenery;
  // Cooling effect: each 1% greenery increase reduces temp by ~0.08-0.12°C
  const coolingPerPct = 0.1;
  const tempDelta = -deltaGreenery * coolingPerPct;
  return Math.round((currentTemp + tempDelta) * 100) / 100;
}

// Generate a 7-day forecast with a simple trend model using hourly data
function buildForecast(daily: NonNullable<MeteoResponse["daily"]>) {
  return daily.time.map((t, i) => ({
    date: t,
    maxTemp: daily.temperature_2m_max[i],
    minTemp: daily.temperature_2m_min[i],
    weatherCode: daily.weather_code[i],
  }));
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const path = url.pathname.replace(/\/$/, "");
    const segments = path.split("/").filter(Boolean);
    const action = segments[segments.length - 1];

    if (action === "search") {
      const cityName = url.searchParams.get("city");
      if (!cityName) {
        return jsonError(400, "Missing 'city' parameter");
      }
      const geoRes = await fetch(`${GEOCODE_URL}?name=${encodeURIComponent(cityName)}&count=1&language=en&format=json`);
      const geo: GeoResponse = await geoRes.json();
      if (!geo.results || geo.results.length === 0) {
        return jsonError(404, `City "${cityName}" not found`);
      }
      const city = geo.results[0];
      return jsonResponse({ city });
    }

    if (action === "data") {
      const lat = parseFloat(url.searchParams.get("lat") || "");
      const lng = parseFloat(url.searchParams.get("lng") || "");
      if (isNaN(lat) || isNaN(lng)) {
        return jsonError(400, "Missing or invalid lat/lng");
      }

      const meteoUrl = `${FORECAST_URL}?latitude=${lat}&longitude=${lng}` +
        `&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,cloud_cover` +
        `&hourly=temperature_2m,apparent_temperature,relative_humidity_2m` +
        `&daily=temperature_2m_max,temperature_2m_min,weather_code` +
        `&timezone=auto&forecast_days=7`;

      const meteoRes = await fetch(meteoUrl);
      const meteo: MeteoResponse = await meteoRes.json();

      if (!meteo.current) {
        return jsonError(502, "Failed to fetch satellite weather data");
      }

      const cur = meteo.current;
      const { greeneryPct, ndvi } = estimateGreenery(
        cur.temperature_2m,
        cur.relative_humidity_2m,
        cur.cloud_cover,
        lat
      );

      const forecast = meteo.daily ? buildForecast(meteo.daily) : [];

      // Next 12 hours hourly
      const nowIdx = meteo.hourly?.time.findIndex((t) => new Date(t) >= new Date(cur.time)) ?? -1;
      const hourly = nowIdx >= 0 && meteo.hourly
        ? meteo.hourly.time.slice(nowIdx, nowIdx + 12).map((t, i) => ({
            time: t,
            temp: meteo.hourly!.temperature_2m[nowIdx + i],
            feelsLike: meteo.hourly!.apparent_temperature[nowIdx + i],
            humidity: meteo.hourly!.relative_humidity_2m[nowIdx + i],
          }))
        : [];

      return jsonResponse({
        current: {
          temp: cur.temperature_2m,
          feelsLike: cur.apparent_temperature,
          humidity: cur.relative_humidity_2m,
          windKph: cur.wind_speed_10m,
          cloudPct: cur.cloud_cover,
          greeneryPct,
          ndvi,
          time: cur.time,
        },
        forecast,
        hourly,
      });
    }

    if (action === "simulate") {
      const body = await req.json();
      const { currentTemp, currentGreenery, targetGreenery } = body as {
        currentTemp: number;
        currentGreenery: number;
        targetGreenery: number;
      };
      if ([currentTemp, currentGreenery, targetGreenery].some((v) => typeof v !== "number" || isNaN(v))) {
        return jsonError(400, "Invalid simulation parameters");
      }
      const projected = projectTemp(currentTemp, currentGreenery, targetGreenery);
      return jsonResponse({
        currentTemp,
        projectedTemp: projected,
        tempDelta: Math.round((projected - currentTemp) * 100) / 100,
        currentGreenery,
        targetGreenery,
      });
    }

    return jsonError(404, "Unknown endpoint");
  } catch (err) {
    return jsonError(500, `Server error: ${(err as Error).message}`);
  }
});

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function jsonError(status: number, message: string) {
  return jsonResponse({ error: message }, status);
}
