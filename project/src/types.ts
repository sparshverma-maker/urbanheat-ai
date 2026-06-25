export interface CityInfo {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  country: string;
  admin1?: string;
}

export interface CurrentData {
  temp: number;
  feelsLike: number;
  humidity: number;
  windKph: number;
  cloudPct: number;
  greeneryPct: number;
  ndvi: number;
  time: string;
}

export interface ForecastDay {
  date: string;
  maxTemp: number;
  minTemp: number;
  weatherCode: number;
}

export interface HourlyPoint {
  time: string;
  temp: number;
  feelsLike: number;
  humidity: number;
}

export interface WeatherData {
  current: CurrentData;
  forecast: ForecastDay[];
  hourly: HourlyPoint[];
}

export interface SimulationResult {
  currentTemp: number;
  projectedTemp: number;
  tempDelta: number;
  currentGreenery: number;
  targetGreenery: number;
}

export interface ApiError {
  error: string;
}
