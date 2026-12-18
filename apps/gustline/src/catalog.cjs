'use strict';
// Read-only App catalog shipped with the package (App state). Tasks cannot change it.
const CATALOG_VERSION = 'gustline-catalog-2';

const PROVIDERS = {
  gustline: {name: 'Gustline model', schedule: 'every 6 hours (GFS MOS guidance)'},
  regional_office: {name: 'Regional Weather Office', schedule: 'twice a day with updates (the NWS office forecast)'}
};
const DEFAULT_PROVIDER = 'gustline';

// Hourly forecast and observation fields: metric storage units and their US rendering.
const FIELDS = {
  temp_c: {us: 'temp_f', convert: v => Math.round((v * 9 / 5 + 32) * 10) / 10},
  feels_like_c: {us: 'feels_like_f', convert: v => Math.round((v * 9 / 5 + 32) * 10) / 10},
  dew_point_c: {us: 'dew_point_f', convert: v => Math.round((v * 9 / 5 + 32) * 10) / 10},
  precip_prob_pct: {}, thunder_prob_pct: {}, cloud_pct: {}, humidity_pct: {}, wind_dir_deg: {}, uv_index: {},
  precip_mm: {us: 'precip_in', convert: v => Math.round(v / 25.4 * 100) / 100},
  wind_kph: {us: 'wind_mph', convert: v => Math.round(v / 1.609344 * 10) / 10},
  gust_kph: {us: 'gust_mph', convert: v => Math.round(v / 1.609344 * 10) / 10},
  visibility_km: {us: 'visibility_mi', convert: v => Math.round(v / 1.609344 * 10) / 10},
  // Observation extras as the station reported them (pressure stays in its own units in both systems).
  weather: {}, sky: {}, altimeter_inhg: {}, sea_level_hpa: {},
  max_temp_6h_c: {us: 'max_temp_6h_f', convert: v => Math.round((v * 9 / 5 + 32) * 10) / 10},
  min_temp_6h_c: {us: 'min_temp_6h_f', convert: v => Math.round((v * 9 / 5 + 32) * 10) / 10},
  precip_3h_mm: {us: 'precip_3h_in', convert: v => Math.round(v / 25.4 * 100) / 100},
  precip_6h_mm: {us: 'precip_6h_in', convert: v => Math.round(v / 25.4 * 100) / 100}
};
const DAILY_FIELDS = {
  high_c: {us: 'high_f', convert: FIELDS.temp_c.convert},
  low_c: {us: 'low_f', convert: FIELDS.temp_c.convert},
  precip_prob_pct: {}, headline: {}, day_text: {}, night_text: {}
};

// Rule metrics: which rule kinds may use them, the data field they read and their valid threshold range.
const METRICS = {
  temp_max_c: {kinds: ['forecast_threshold'], field: 'temp_c', min: -60, max: 60},
  temp_min_c: {kinds: ['forecast_threshold'], field: 'temp_c', min: -60, max: 60},
  temp_c: {kinds: ['observation_threshold'], field: 'temp_c', min: -60, max: 60},
  feels_like_c: {kinds: ['forecast_threshold', 'observation_threshold'], field: 'feels_like_c', min: -70, max: 70},
  precip_prob_pct: {kinds: ['forecast_threshold'], field: 'precip_prob_pct', min: 0, max: 100},
  precip_mm: {kinds: ['forecast_threshold', 'observation_threshold'], field: 'precip_mm', min: 0, max: 500},
  thunder_prob_pct: {kinds: ['forecast_threshold'], field: 'thunder_prob_pct', min: 0, max: 100},
  gust_kph: {kinds: ['forecast_threshold', 'observation_threshold'], field: 'gust_kph', min: 0, max: 400},
  uv_index: {kinds: ['forecast_threshold'], field: 'uv_index', min: 0, max: 20},
  aqi: {kinds: ['observation_threshold'], field: 'aqi', min: 0, max: 500},
  aqi_forecast_category: {kinds: ['forecast_threshold'], field: 'aqi_category', min: 1, max: 6}
};

// The NWS watches, warnings and advisories Gustline carries (named as the NWS names them), the air agencies'
// alerts, and park closures. The delivered data uses the events of the real records for its areas.
const ALERT_EVENTS = ['flood_watch', 'flood_warning', 'severe_thunderstorm_watch', 'severe_thunderstorm_warning',
  'heat_advisory', 'excessive_heat_warning', 'wind_advisory', 'winter_storm_warning', 'red_flag_warning',
  'air_quality_alert', 'smoke_advisory', 'area_closure',
  'flash_flood_warning', 'flood_advisory', 'tornado_watch', 'tornado_warning', 'extreme_heat_warning', 'extreme_heat_watch',
  'high_wind_warning', 'high_wind_watch', 'lake_wind_advisory', 'blowing_dust_advisory', 'dust_storm_warning',
  'winter_storm_watch', 'winter_weather_advisory', 'blizzard_warning', 'ice_storm_warning', 'cold_weather_advisory',
  'extreme_cold_warning', 'extreme_cold_watch', 'freeze_warning', 'freeze_watch', 'frost_advisory', 'fire_weather_watch',
  'dense_fog_advisory', 'dense_smoke_advisory', 'beach_hazards_statement', 'rip_current_statement'];
// area_closure is informational: it never changes bookings in another App.
const INFORMATIONAL_EVENTS = ['area_closure'];
const SEVERITIES = ['minor', 'moderate', 'severe', 'extreme'];

const LIMITS = {saved_places: 20, rules: 25, hourly_hours: 72, daily_days: 7, stale_air_hours: 3, look_ahead_max: 72};

module.exports = {CATALOG_VERSION, PROVIDERS, DEFAULT_PROVIDER, FIELDS, DAILY_FIELDS, METRICS, ALERT_EVENTS,
  INFORMATIONAL_EVENTS, SEVERITIES, LIMITS};
