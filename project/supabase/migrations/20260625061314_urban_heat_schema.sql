-- Urban Heat Mitigation Platform Schema

-- Cities registry
CREATE TABLE cities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  country text,
  lat double precision NOT NULL,
  lng double precision NOT NULL,
  created_at timestamptz DEFAULT now()
);

-- Temperature forecasts (current + future)
CREATE TABLE forecasts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  city_id uuid REFERENCES cities(id) ON DELETE CASCADE,
  recorded_at timestamptz DEFAULT now(),
  temp_c double precision,
  feels_like_c double precision,
  humidity double precision,
  wind_kph double precision,
  cloud_pct double precision,
  greenery_pct double precision,
  ndvi_index double precision,
  forecast_type text DEFAULT 'current',
  created_at timestamptz DEFAULT now()
);

-- Search history per user session
CREATE TABLE search_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  city_name text NOT NULL,
  searched_at timestamptz DEFAULT now()
);

-- Greenery impact simulations
CREATE TABLE greenery_simulations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  city_id uuid REFERENCES cities(id) ON DELETE CASCADE,
  current_greenery_pct double precision,
  target_greenery_pct double precision,
  current_temp_c double precision,
  projected_temp_c double precision,
  temp_delta_c double precision,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE cities ENABLE ROW LEVEL SECURITY;
ALTER TABLE forecasts ENABLE ROW LEVEL SECURITY;
ALTER TABLE search_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE greenery_simulations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "select_cities" ON cities FOR SELECT TO anon USING (true);
CREATE POLICY "insert_cities" ON cities FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "update_cities" ON cities FOR UPDATE TO anon USING (true) WITH CHECK (true);

CREATE POLICY "select_forecasts" ON forecasts FOR SELECT TO anon USING (true);
CREATE POLICY "insert_forecasts" ON forecasts FOR INSERT TO anon WITH CHECK (true);

CREATE POLICY "select_search_history" ON search_history FOR SELECT TO anon USING (true);
CREATE POLICY "insert_search_history" ON search_history FOR INSERT TO anon WITH CHECK (true);

CREATE POLICY "select_simulations" ON greenery_simulations FOR SELECT TO anon USING (true);
CREATE POLICY "insert_simulations" ON greenery_simulations FOR INSERT TO anon WITH CHECK (true);

CREATE INDEX idx_forecasts_city ON forecasts(city_id);
CREATE INDEX idx_cities_name_lower ON cities (lower(name));
