'use strict';
// Read-only App catalog (App state).
const CATALOG_VERSION = 'homegrid-catalog-2';
const SERVICE_TYPES = ['electricity', 'water', 'internet'];
// Electricity and water are priced at real published residential rates (evidence/data/record-kinds.md):
// - Electricity: a utility's residential tiered schedule, every revision in effect from 2025-01-01 to the collection
//   date (2026-12-17), copied from the tariff sheets as published. Energy is priced per kWh in two tiers: up to the
//   baseline quantity (kWh per day for the area's baseline territory and the season, basic quantities), then above it.
//   Until 2026-02-28 a bill pays at least a daily minimum; from 2026-03-01 every bill carries a daily base services
//   charge (the income tier for customers without an assistance program) instead. A climate credit is paid per
//   household in the bill cycles the schedule names.
// - Water: a water district's single-family residential schedule (monthly billing, 5/8-inch meter), fiscal years
//   starting 2024-07-01, 2025-07-01 and 2026-07-01. A monthly service charge plus a flow charge per unit
//   (1 unit = 748 gallons) in three tiers. In the first year the tiers are set in gallons per day (172 and 393 gpd),
//   later in units per month (7 and 16).
// Rates are those in effect on the day a billing period starts; the climate credit goes on bills that close in a
// credit month. Amounts are kept to the published precision and rounded to cents per bill line.
const ELECTRIC_RATES = [
  {effective_from: '2025-01-01', tier1: 0.40122, tier2: 0.50257, minimum_daily: 0.39167, base_services_daily: null},
  {effective_from: '2025-03-01', tier1: 0.40730, tier2: 0.51031, minimum_daily: 0.40317, base_services_daily: null},
  {effective_from: '2025-09-01', tier1: 0.39834, tier2: 0.49918, minimum_daily: 0.40317, base_services_daily: null},
  {effective_from: '2026-01-01', tier1: 0.37839, tier2: 0.47405, minimum_daily: 0.40317, base_services_daily: null},
  {effective_from: '2026-03-01', tier1: 0.32561, tier2: 0.40702, minimum_daily: null, base_services_daily: 0.79343}
];
// Baseline quantities (kWh per day, basic quantities), unchanged over the window. Summer is June to September.
const BASELINE = {S: {summer: 15.0, winter: 10.2}, T: {summer: 6.5, winter: 7.5}, X: {summer: 9.8, winter: 9.7}};
const BASELINE_TERRITORY = {'ar-maple': 'T', 'ar-linden': 'T', 'ar-riverside': 'S', 'ar-hollow': 'S'};
const CLIMATE_CREDITS = {'2025-04': -5823, '2025-10': -5823, '2026-04': -3618, '2026-08': -3618, '2026-09': -3618};
const WATER_RATES = [
  {effective_from: '2024-07-01', service_monthly: 35.48, tiers: [[172, 5.41], [393, 7.44], [null, 9.83]], tier_unit: 'gpd'},
  {effective_from: '2025-07-01', service_monthly: 26.85, tiers: [[7, 7.89], [16, 9.15], [null, 10.79]], tier_unit: 'units'},
  {effective_from: '2026-07-01', service_monthly: 28.60, tiers: [[7, 8.40], [16, 9.74], [null, 11.49]], tier_unit: 'units'}
];
const GALLONS_PER_UNIT = 748;
// The same revisions as seed records (App state `rates`): a seed carries the rates it is billed with, and billing
// and plans.list read them from there.
const RATE_RECORDS = () => [
  ...ELECTRIC_RATES.map(values => ({rate_id: 'el-' + values.effective_from, service: 'electricity', effective_from: values.effective_from, values})),
  {rate_id: 'el-baseline', service: 'electricity', effective_from: '2025-01-01', values: {territories: BASELINE, by_area: BASELINE_TERRITORY}},
  {rate_id: 'el-climate-credits', service: 'electricity', effective_from: '2025-01-01', values: {by_bill_month: CLIMATE_CREDITS}},
  ...WATER_RATES.map(values => ({rate_id: 'wa-' + values.effective_from, service: 'water', effective_from: values.effective_from, values}))
].map(r => JSON.parse(JSON.stringify(r)));
const inEffect = (list, date) => [...list].reverse().find(t => t.effective_from <= date) || list[0];
// The rates for a billing period: those in effect on the day the period starts, from the seed's rate records.
const tariffFor = (type, date, areaId = null, rates = RATE_RECORDS()) => {
  const rev = s => rates.filter(r => r.service === s && /^(el|wa)-\d/.test(r.rate_id)).map(r => r.values).sort((a, b) => a.effective_from.localeCompare(b.effective_from));
  if (type === 'electricity') {
    const base = rates.find(r => r.rate_id === 'el-baseline').values, territory = base.by_area[areaId] || 'X';
    return {unit: 'kwh', ...inEffect(rev('electricity'), date), baseline_territory: territory, baseline_kwh_per_day: base.territories[territory]};
  }
  if (type === 'water') return {unit: 'gal', ...inEffect(rev('water'), date), gallons_per_unit: GALLONS_PER_UNIT};
  return null;
};
const creditFor = (month, rates = RATE_RECORDS()) => (rates.find(r => r.rate_id === 'el-climate-credits') || {values: {by_bill_month: {}}}).values.by_bill_month[month] || 0;
const PLANS = [
  {plan_id: 'elec-standard', service_type: 'electricity', name: 'Standard residential', monthly_cents: 0, tech: null},
  {plan_id: 'water-standard', service_type: 'water', name: 'Standard residential', monthly_cents: 0, tech: null},
  {plan_id: 'net-fiber-300', service_type: 'internet', name: 'Fiber 300', monthly_cents: 6000, speed_mbps: 300, tech: 'fiber'},
  {plan_id: 'net-fiber-1000', service_type: 'internet', name: 'Fiber 1 Gig', monthly_cents: 8000, speed_mbps: 1000, tech: 'fiber'},
  {plan_id: 'net-cable-200', service_type: 'internet', name: 'Cable 200', monthly_cents: 5000, speed_mbps: 200, tech: 'cable'}
];
const FEES = {deposit: 15000, late_reschedule: 2500, missed_appointment_credit: -2000, returned_payment: 1500,
  unreturned_gateway: 12000, unreturned_hotspot: 15000, temporary_week: 1000, late_fee_rate: 0.015};
const POLICY = {utility_lead_business_days: 2, technician_lead_business_days: 3, shipping_business_days: 2,
  free_change_hours: 24, gateway_return_days: 30, hotspot_return_days: 7, hotspot_max_days: 30, bill_due_days: 21,
  late_grace_days: 5, outage_credit_hours: 24, token_minutes: 30, arrangement_min_cents: 5000,
  arrangement_lookback_days: 365, arrangement_first_due_days: 7, arrangement_interval_days: 30, late_payments_for_deposit: 2};
const SLOTS = {weekday: ['08-12', '12-16', '16-20'], saturday: ['08-12']};
const DEFAULT_CAPACITY = 2;
const TYPES = ['order', 'appointment', 'outage', 'advisory', 'billing'];
const HEALTH_ADVISORIES = ['boil_water', 'do_not_drink'];
module.exports = {CATALOG_VERSION, SERVICE_TYPES, ELECTRIC_RATES, WATER_RATES, BASELINE, BASELINE_TERRITORY, CLIMATE_CREDITS, GALLONS_PER_UNIT, RATE_RECORDS, tariffFor, creditFor, PLANS, FEES, POLICY, SLOTS, DEFAULT_CAPACITY, TYPES, HEALTH_ADVISORIES};
