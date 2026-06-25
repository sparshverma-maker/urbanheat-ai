import { calculateHeatRisk } from "./utils/heatRisk";
import HeatMap from "./components/HeatMap";
import { useState, useCallback, useEffect } from "react";
import {
  Search, MapPin, Thermometer, Droplets, Wind, Cloud, Trees,
  TrendingUp, TrendingDown, Activity, Satellite, Leaf,
  Calendar, Clock, ChevronRight, AlertCircle, Loader2, Sparkles,
} from "lucide-react";
import type { CityInfo, WeatherData, SimulationResult } from "./types";
import { searchCity, fetchWeather, simulateGreenery } from "./api";

type Status = "idle" | "searching" | "loading" | "ready" | "error";

const WEATHER_CODES: Record<number, { label: string; icon: string }> = {
  0: { label: "Clear sky", icon: "☀️" },
  1: { label: "Mainly clear", icon: "🌤️" },
  2: { label: "Partly cloudy", icon: "⛅" },
  3: { label: "Overcast", icon: "☁️" },
  45: { label: "Fog", icon: "🌫️" },
  48: { label: "Rime fog", icon: "🌫️" },
  51: { label: "Light drizzle", icon: "🌦️" },
  53: { label: "Drizzle", icon: "🌦️" },
  55: { label: "Heavy drizzle", icon: "🌧️" },
  61: { label: "Light rain", icon: "🌦️" },
  63: { label: "Rain", icon: "🌧️" },
  65: { label: "Heavy rain", icon: "🌧️" },
  71: { label: "Light snow", icon: "🌨️" },
  73: { label: "Snow", icon: "❄️" },
  75: { label: "Heavy snow", icon: "❄️" },
  80: { label: "Rain showers", icon: "🌦️" },
  81: { label: "Showers", icon: "🌧️" },
  82: { label: "Violent showers", icon: "⛈️" },
  95: { label: "Thunderstorm", icon: "⛈️" },
  96: { label: "Storm + hail", icon: "⛈️" },
  99: { label: "Severe storm", icon: "⛈️" },
};

function tempColor(temp: number): string {
  if (temp >= 38) return "text-red-500";
  if (temp >= 32) return "text-orange-500";
  if (temp >= 25) return "text-amber-400";
  if (temp >= 15) return "text-cyan-400";
  if (temp >= 5) return "text-sky-400";
  return "text-blue-300";
}

function heatBg(temp: number): string {
  if (temp >= 38) return "from-red-600/30 to-red-900/40";
  if (temp >= 32) return "from-orange-500/30 to-red-700/40";
  if (temp >= 25) return "from-amber-400/20 to-orange-600/30";
  if (temp >= 15) return "from-cyan-400/20 to-teal-600/30";
  return "from-sky-400/20 to-blue-700/30";
}

interface StatCardProps {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  unit?: string;
  accent: string;
}

function StatCard({ icon, label, value, unit, accent }: StatCardProps) {
  return (
    <div className="glass rounded-2xl p-5 transition-all duration-300 hover:scale-[1.03] hover:border-cyan-400/40 group">
      <div className="flex items-center justify-between mb-3">
        <div className={`p-2.5 rounded-xl ${accent} group-hover:scale-110 transition-transform`}>{icon}</div>
      </div>
      <div className="text-3xl font-bold text-white font-display tabular-nums">{value}<span className="text-lg text-slate-400 ml-1">{unit}</span></div>
      <div className="text-sm text-slate-400 mt-1">{label}</div>
    </div>
  );
}

function ForecastCard({ day, index }: { day: WeatherData["forecast"][0]; index: number }) {
  const w = WEATHER_CODES[day.weatherCode] || { label: "—", icon: "🌡️" };
  const date = new Date(day.date);
  const dayName = index === 0 ? "Today" : date.toLocaleDateString("en-US", { weekday: "short" });
  return (
    <div className="glass rounded-2xl p-4 flex flex-col items-center gap-2 transition-all hover:scale-105 hover:border-cyan-400/40 animate-fade-in-up"
      style={{ animationDelay: `${index * 80}ms` }}>
      <span className="text-xs text-slate-400 font-medium">{dayName}</span>
      <span className="text-3xl">{w.icon}</span>
      <div className="text-center">
        <div className={`text-xl font-bold ${tempColor(day.maxTemp)}`}>{Math.round(day.maxTemp)}°</div>
        <div className="text-sm text-slate-500">{Math.round(day.minTemp)}°</div>
      </div>
      <span className="text-[10px] text-slate-500 text-center leading-tight">{w.label}</span>
    </div>
  );
}

function HourlyChart({ hourly }: { hourly: WeatherData["hourly"] }) {
  if (!hourly.length) return null;
  const temps = hourly.map((h) => h.temp);
  const min = Math.min(...temps);
  const max = Math.max(...temps);
  const range = max - min || 1;
  const width = 100;
  const height = 40;
  const points = hourly.map((h, i) => {
    const x = (i / (hourly.length - 1)) * width;
    const y = height - ((h.temp - min) / range) * height;
    return `${x},${y}`;
  }).join(" ");
  const areaPoints = `0,${height} ${points} ${width},${height}`;

  return (
    <div className="glass rounded-2xl p-6 animate-fade-in-up">
      <div className="flex items-center gap-2 mb-4">
        <Clock className="w-4 h-4 text-cyan-400" />
        <h3 className="text-sm font-semibold text-slate-300">Next 12 Hours</h3>
      </div>
      <div className="relative">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-32" preserveAspectRatio="none">
          <defs>
            <linearGradient id="hourlyGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.5" />
              <stop offset="100%" stopColor="#22d3ee" stopOpacity="0" />
            </linearGradient>
          </defs>
          <polygon points={areaPoints} fill="url(#hourlyGrad)" />
          <polyline points={points} fill="none" stroke="#22d3ee" strokeWidth="0.5" vectorEffect="non-scaling-stroke" />
          {hourly.map((h, i) => {
            const x = (i / (hourly.length - 1)) * width;
            const y = height - ((h.temp - min) / range) * height;
            return <circle key={i} cx={x} cy={y} r="0.8" fill="#22d3ee" vectorEffect="non-scaling-stroke" />;
          })}
        </svg>
        <div className="flex justify-between mt-2">
          {hourly.map((h, i) => (
            <div key={i} className="text-center flex-1">
              <div className="text-[10px] text-cyan-300 font-medium">{Math.round(h.temp)}°</div>
              <div className="text-[9px] text-slate-500">
                {new Date(h.time).toLocaleTimeString("en-US", { hour: "numeric" })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function GreeneryGauge({ pct }: { pct: number }) {
  const radius = 70;
  const circ = 2 * Math.PI * radius;
  const offset = circ - (pct / 100) * circ;
  return (
    <div className="relative w-44 h-44 mx-auto">
      <svg className="w-full h-full -rotate-90" viewBox="0 0 160 160">
        <circle cx="80" cy="80" r={radius} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="12" />
        <circle cx="80" cy="80" r={radius} fill="none" stroke="url(#greenGrad)" strokeWidth="12"
          strokeDasharray={circ} strokeDashoffset={offset} strokeLinecap="round"
          style={{ transition: "stroke-dashoffset 1.2s ease-out" }} />
        <defs>
          <linearGradient id="greenGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#6ee7b7" />
            <stop offset="100%" stopColor="#059669" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <Leaf className="w-6 h-6 text-emerald-400 mb-1" />
        <span className="text-4xl font-bold text-white font-display tabular-nums">{pct.toFixed(1)}</span>
        <span className="text-xs text-slate-400">% greenery</span>
      </div>
    </div>
  );
}

function GreenerySimulator({ currentTemp, currentGreenery }: { currentTemp: number; currentGreenery: number }) {
  const [target, setTarget] = useState(currentGreenery);
  const [result, setResult] = useState<SimulationResult | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => { setTarget(currentGreenery); }, [currentGreenery]);

  const run = useCallback(async () => {
    setLoading(true);
    try {
      const r = await simulateGreenery(currentTemp, currentGreenery, target);
      setResult(r);
    } catch { setResult(null); } finally { setLoading(false); }
  }, [currentTemp, currentGreenery, target]);

  const delta = result?.tempDelta ?? 0;
  const isCooling = delta < 0;

  return (
    <div className="glass rounded-2xl p-6 animate-fade-in-up">
      <div className="flex items-center gap-2 mb-5">
        <Trees className="w-5 h-5 text-emerald-400" />
        <h3 className="text-lg font-semibold text-white">Greenery Impact Simulator</h3>
      </div>

      <div className="mb-6">
        <div className="flex justify-between text-sm mb-2">
          <span className="text-slate-400">Current: <span className="text-emerald-400 font-semibold">{currentGreenery.toFixed(1)}%</span></span>
          <span className="text-slate-400">Target: <span className="text-cyan-400 font-semibold">{target.toFixed(0)}%</span></span>
        </div>
        <input type="range" min="0" max="100" step="1" value={target}
          onChange={(e) => setTarget(Number(e.target.value))}
          className="w-full h-2 rounded-lg appearance-none cursor-pointer bg-slate-700
          accent-emerald-500" />
        <div className="flex justify-between text-[10px] text-slate-600 mt-1">
          <span>0%</span><span>50%</span><span>100%</span>
        </div>
      </div>

      <button onClick={run} disabled={loading}
        className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-semibold
        hover:from-emerald-400 hover:to-teal-500 transition-all disabled:opacity-50 flex items-center justify-center gap-2">
        {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
        Run AI Simulation
      </button>

      {result && (
        <div className="mt-6 grid grid-cols-2 gap-4 animate-fade-in">
          <div className="text-center p-4 rounded-xl bg-slate-800/50">
            <div className="text-xs text-slate-400 mb-1">Current Temp</div>
            <div className={`text-2xl font-bold ${tempColor(result.currentTemp)}`}>{result.currentTemp.toFixed(1)}°C</div>
          </div>
          <div className="text-center p-4 rounded-xl bg-slate-800/50">
            <div className="text-xs text-slate-400 mb-1">Projected Temp</div>
            <div className={`text-2xl font-bold ${tempColor(result.projectedTemp)}`}>{result.projectedTemp.toFixed(1)}°C</div>
          </div>
          <div className="col-span-2 text-center p-4 rounded-xl bg-gradient-to-r from-slate-800/80 to-slate-900/80 border border-white/5">
            <div className="flex items-center justify-center gap-2 mb-1">
              {isCooling ? <TrendingDown className="w-5 h-5 text-emerald-400" /> : <TrendingUp className="w-5 h-5 text-orange-400" />}
              <span className="text-sm text-slate-300">Temperature Change</span>
            </div>
            <div className={`text-3xl font-bold ${isCooling ? "text-emerald-400" : "text-orange-400"}`}>
              {delta > 0 ? "+" : ""}{delta.toFixed(2)}°C
            </div>
            <div className="text-xs text-slate-500 mt-1">
              {isCooling
                ? `Increasing greenery by ${(target - currentGreenery).toFixed(0)}% cools the city`
                : `Decreasing greenery by ${(currentGreenery - target).toFixed(0)}% warms the city`}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");
  const [city, setCity] = useState<CityInfo | null>(null);
  const [weather, setWeather] = useState<WeatherData | null>(null);

  const heatRisk = weather
    ? calculateHeatRisk(
      weather.current.temp,
      weather.current.humidity,
      weather.current.greeneryPct
    )
    : 0;

  const runSearch = useCallback(async (name: string) => {
    if (!name.trim()) return;
    setStatus("searching");
    setError("");
    try {
      const c = await searchCity(name.trim());
      setCity(c);
      setStatus("loading");
      const w = await fetchWeather(c.latitude, c.longitude);
      setWeather(w);
      setStatus("ready");
    } catch (e) {
      setError((e as Error).message);
      setStatus("error");
    }
  }, []);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runSearch(query);
  };

  const popularCities = ["Tokyo", "New York", "Mumbai", "London", "Dubai", "Singapore", "Sydney", "Cairo"];

  return (
    <div className="min-h-screen bg-slate-950 text-white relative overflow-hidden">
      {/* Animated background */}
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-0 left-1/4 w-[600px] h-[600px] bg-cyan-500/10 rounded-full blur-[120px] animate-float" />
        <div className="absolute bottom-0 right-1/4 w-[500px] h-[500px] bg-emerald-500/10 rounded-full blur-[120px] animate-float" style={{ animationDelay: "2s" }} />
        <div className="absolute top-1/2 left-1/2 w-[400px] h-[400px] bg-teal-500/5 rounded-full blur-[100px] animate-float" style={{ animationDelay: "1s" }} />
      </div>

      {/* Header */}
      <header className="relative z-10 border-b border-white/5 backdrop-blur-md bg-slate-950/40">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="relative">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-400 to-teal-600 flex items-center justify-center animate-pulse-glow">
                <Satellite className="w-5 h-5 text-white" />
              </div>
            </div>
            <div>
              <h1 className="text-lg font-bold font-display tracking-tight">UrbanHeat AI</h1>
              <p className="text-[10px] text-slate-400 -mt-0.5">Satellite-Powered Mitigation</p>
            </div>
          </div>
          <div className="hidden md:flex items-center gap-2 text-xs text-slate-400">
            <Activity className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
            <span>Live satellite feed active</span>
          </div>
        </div>
      </header>

      <main className="relative z-10 max-w-7xl mx-auto px-6 py-8">
        {/* Hero / Search */}
        {!weather && (
          <section className="min-h-[70vh] flex flex-col items-center justify-center text-center animate-fade-in">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full glass mb-6 text-xs text-cyan-300">
              <Sparkles className="w-3.5 h-3.5" />
              AI/ML-driven urban heat forecasting
            </div>
            <h2 className="text-5xl md:text-7xl font-bold font-display mb-4 leading-tight">
              Cool cities with <span className="gradient-text">data intelligence</span>
            </h2>
            <p className="text-slate-400 max-w-2xl text-lg mb-10">
              Enter any city to pull real-time satellite data, view live & future temperature forecasts,
              measure greenery coverage, and simulate how planting trees changes the heat.
            </p>

            <form onSubmit={onSubmit} className="w-full max-w-xl">
              <div className="relative glass rounded-2xl p-2 flex items-center gap-2 focus-within:border-cyan-400/50 transition-all">
                <MapPin className="w-5 h-5 text-cyan-400 ml-2" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search a city — e.g. Mumbai, Tokyo, Phoenix"
                  className="flex-1 bg-transparent outline-none text-white placeholder:text-slate-500 px-2 py-2"
                />
                <button type="submit" disabled={status === "searching" || status === "loading"}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-teal-600 font-semibold
                  hover:from-cyan-400 hover:to-teal-500 transition-all disabled:opacity-50 flex items-center gap-2">
                  {status === "searching" || status === "loading"
                    ? <Loader2 className="w-4 h-4 animate-spin" />
                    : <Search className="w-4 h-4" />}
                  Analyze
                </button>
              </div>
            </form>

            {error && (
              <div className="mt-4 flex items-center gap-2 text-red-400 text-sm animate-fade-in">
                <AlertCircle className="w-4 h-4" /> {error}
              </div>
            )}

            <div className="mt-8">
              <p className="text-xs text-slate-500 mb-3">Try a popular city</p>
              <div className="flex flex-wrap justify-center gap-2 max-w-2xl">
                {popularCities.map((c) => (
                  <button key={c} onClick={() => { setQuery(c); runSearch(c); }}
                    className="px-4 py-2 rounded-full glass text-sm text-slate-300 hover:text-cyan-300 hover:border-cyan-400/40 transition-all">
                    {c}
                  </button>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Loading state */}
        {status === "loading" && (
          <div className="min-h-[60vh] flex flex-col items-center justify-center">
            <div className="relative w-20 h-20 mb-6">
              <div className="absolute inset-0 rounded-full border-2 border-cyan-500/20" />
              <div className="absolute inset-0 rounded-full border-2 border-transparent border-t-cyan-400 animate-spin" />
              <Satellite className="absolute inset-0 m-auto w-8 h-8 text-cyan-400 animate-pulse" />
            </div>
            <p className="text-slate-400 text-sm">Acquiring satellite data for {city?.name}...</p>
          </div>
        )}

        {/* Dashboard */}
        {weather && city && status === "ready" && (
          <div className="space-y-6 animate-fade-in">
            {/* City header */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-cyan-400 text-sm mb-1">
                  <MapPin className="w-4 h-4" />
                  <span>{city.latitude.toFixed(2)}°, {city.longitude.toFixed(2)}°</span>
                </div>
                <h2 className="text-4xl font-bold font-display">{city.name}</h2>
                <p className="text-slate-400">{city.country}{city.admin1 ? `, ${city.admin1}` : ""}</p>
              </div>
              <button onClick={() => { setWeather(null); setStatus("idle"); setQuery(""); }}
                className="text-sm text-slate-400 hover:text-cyan-300 flex items-center gap-1 transition-colors">
                New search <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Heat Risk Card */}
            <div className="glass rounded-2xl p-6 text-center">
              <h3 className="text-lg font-semibold mb-2">
                Heat Risk Index
              </h3>

              <div className="text-5xl font-bold text-red-400">
                {heatRisk}
              </div>

              <p className="text-slate-400 mt-2">
                Risk Score / 100
              </p>
            </div>

            {/* Hero temp card */}
            <div className={`relative rounded-3xl p-8 bg-gradient-to-br ${heatBg(weather.current.temp)} border border-white/10 overflow-hidden`}>
              <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full blur-3xl" />
              <div className="relative grid md:grid-cols-2 gap-6 items-center">
                <div>
                  <div className="flex items-center gap-3 mb-2">
                    <Thermometer className="w-6 h-6 text-orange-400" />
                    <span className="text-sm text-slate-300">Current Temperature</span>
                  </div>
                  <div className={`text-7xl font-bold font-display tabular-nums ${tempColor(weather.current.temp)}`}>
                    {weather.current.temp.toFixed(1)}°<span className="text-3xl">C</span>
                  </div>
                  <div className="text-slate-300 mt-2">Feels like {weather.current.feelsLike.toFixed(1)}°C</div>
                  <div className="text-xs text-slate-400 mt-1">
                    Updated {new Date(weather.current.time).toLocaleString()}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <StatCard icon={<Droplets className="w-5 h-5 text-blue-400" />} label="Humidity" value={weather.current.humidity} unit="%" accent="bg-blue-500/20" />
                  <StatCard icon={<Wind className="w-5 h-5 text-cyan-400" />} label="Wind Speed" value={weather.current.windKph.toFixed(1)} unit="km/h" accent="bg-cyan-500/20" />
                  <StatCard icon={<Cloud className="w-5 h-5 text-slate-300" />} label="Cloud Cover" value={weather.current.cloudPct} unit="%" accent="bg-slate-500/20" />
                  <StatCard icon={<Activity className="w-5 h-5 text-emerald-400" />} label="NDVI Index" value={weather.current.ndvi.toFixed(3)} accent="bg-emerald-500/20" />
                </div>
              </div>
            </div>

            {/* 7-day forecast */}
            <div>
              <div className="flex items-center gap-2 mb-4">
                <Calendar className="w-5 h-5 text-cyan-400" />
                <h3 className="text-lg font-semibold">7-Day Forecast</h3>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-3">
                {weather.forecast.map((d, i) => <ForecastCard key={i} day={d} index={i} />)}
              </div>
            </div>

            {/* Heat Map */}
            <div className="glass rounded-2xl p-6">
              <h3 className="text-lg font-semibold mb-4">
                Urban Heat Map
              </h3>

              <HeatMap
                lat={city.latitude}
                lng={city.longitude}
                temp={weather.current.temp}
              />
            </div>

            {/* Hourly + Greenery gauge */}
            <div className="grid lg:grid-cols-2 gap-6">
              <HourlyChart hourly={weather.hourly} />
              <div className="glass rounded-2xl p-6 animate-fade-in-up">
                <div className="flex items-center gap-2 mb-4">
                  <Leaf className="w-5 h-5 text-emerald-400" />
                  <h3 className="text-lg font-semibold">Greenery Analysis</h3>
                </div>
                <GreeneryGauge pct={weather.current.greeneryPct} />
                <div className="mt-4 text-center text-sm text-slate-400">
                  Estimated from satellite NDVI proxy & climate signals
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <div className="p-2 rounded-lg bg-slate-800/50">
                    <div className="text-xs text-slate-500">Low</div>
                    <div className="text-emerald-600 text-xs">0-30%</div>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-800/50">
                    <div className="text-xs text-slate-500">Moderate</div>
                    <div className="text-emerald-400 text-xs">30-60%</div>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-800/50">
                    <div className="text-xs text-slate-500">Dense</div>
                    <div className="text-emerald-300 text-xs">60-100%</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Simulator */}
            <GreenerySimulator currentTemp={weather.current.temp} currentGreenery={weather.current.greeneryPct} />

            {/* Info footer */}
            <div className="glass rounded-2xl p-6 text-sm text-slate-400 leading-relaxed">
              <div className="flex items-center gap-2 mb-2 text-cyan-300">
                <Satellite className="w-4 h-4" />
                <span className="font-semibold">Data Sources & Methodology</span>
              </div>
              <p>
                Real-time weather is sourced from the Open-Meteo forecast API, acting as a satellite-grade
                observation layer. Greenery percentage is estimated via an NDVI proxy model combining
                humidity, cloud cover, temperature, and latitude. The impact simulator applies an established
                urban forestry cooling coefficient (~0.1°C per 1% canopy increase) to project temperature
                changes from greenery adjustments.
              </p>
            </div>
          </div>
        )}
      </main>

      <footer className="relative z-10 border-t border-white/5 mt-12">
        <div className="max-w-7xl mx-auto px-6 py-6 text-center text-xs text-slate-500">
          UrbanHeat AI — Satellite data via Open-Meteo · NDVI proxy model · Urban forestry cooling coefficients
        </div>
      </footer>
    </div>
  );
}
