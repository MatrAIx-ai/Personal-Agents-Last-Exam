'use strict';
const fs = require('node:fs');
const path = require('node:path');

// Deterministic Mulberry32 PRNG per persona
function createRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

const PERSONAS = [
  {
    id: 'person_endurance_01',
    account_id: 'acc_elena_runner',
    name: 'Elena Vance',
    seed: 10117,
    baselineRhr: 46,
    baselineHrv: 78,
    baselineSleep: 455,
    baselineWeight: 58.5,
    avgStrain: 14.5,
    baselineSteps: 9800,
    workoutProb: 0.58,
    gapDates: ['2025-10-14', '2025-10-15'], // Task #117 2-day physio gap
    workoutPool: [
      { type: 'easy_run', duration: 45, rpe: 5, hrOffset: 90, minHour: 6, maxHour: 18 },
      { type: 'tempo_run', duration: 55, rpe: 8, hrOffset: 112, minHour: 6, maxHour: 17 },
      { type: 'long_run', duration: 92, rpe: 8, hrOffset: 102, minHour: 7, maxHour: 10 },
      { type: 'strength_mobility', duration: 40, rpe: 6, hrOffset: 74, minHour: 12, maxHour: 19 },
      { type: 'cycling', duration: 60, rpe: 6, hrOffset: 82, minHour: 7, maxHour: 18 }
    ],
    plannedWorkouts: [
      {
        workout_id: 'wkt_elena_planned_01',
        activity_type: 'tempo_run',
        status: 'planned',
        scheduled_at: '2026-01-01T17:00:00Z',
        duration_minutes: 50
      },
      {
        workout_id: 'wkt_elena_planned_02',
        activity_type: 'long_run',
        status: 'planned',
        scheduled_at: '2026-01-03T08:00:00Z',
        duration_minutes: 90
      }
    ],
    goals: [
      { goal_id: 'goal_elena_01', title: 'Weekly mileage >= 45km', metric_type: 'running_distance_km', target_value: 45, status: 'active', due_date: '2026-01-31T23:59:59Z', period_type: 'Recurring', period: 'Weekly', aggregation: 'Total', sport_filter: 'Running' }
    ],
    routines: [
      {
        routine_id: 'rtn_morning_run',
        title: 'Morning Aerobic Run',
        status: 'active',
        blocks: [
          { block_id: 'b1', name: 'Dynamic Warmup', start_offset_minutes: 0, duration_minutes: 10 },
          { block_id: 'b2', name: 'Zone 2 Run', start_offset_minutes: 10, duration_minutes: 50 },
          { block_id: 'b3', name: 'Post-Run Stretch', start_offset_minutes: 60, duration_minutes: 15 }
        ]
      }
    ]
  },
  {
    id: 'person_shiftworker_02',
    account_id: 'acc_marcus_nurse',
    name: 'Marcus Bell',
    seed: 20245,
    baselineRhr: 58,
    baselineHrv: 45,
    baselineSleep: 395,
    baselineWeight: 82.0,
    avgStrain: 11.0,
    baselineSteps: 7600,
    workoutProb: 0.43,
    gapDates: ['2025-04-12', '2025-08-19'],
    workoutPool: [
      { type: 'cycling', duration: 40, rpe: 6, hrOffset: 76, minHour: 9, maxHour: 19 },
      { type: 'kettlebell_circuit', duration: 35, rpe: 7, hrOffset: 84, minHour: 11, maxHour: 20 },
      { type: 'brisk_walk', duration: 45, rpe: 4, hrOffset: 50, minHour: 8, maxHour: 21 },
      { type: 'zone2_rowing', duration: 30, rpe: 6, hrOffset: 72, minHour: 10, maxHour: 18 }
    ],
    plannedWorkouts: [
      {
        workout_id: 'wkt_marcus_planned_01',
        activity_type: 'cycling',
        status: 'planned',
        scheduled_at: '2026-01-02T11:00:00Z',
        duration_minutes: 40
      }
    ],
    goals: [
      { goal_id: 'goal_marcus_01', title: 'Sleep >= 7h post-night shift', metric_type: 'sleep_duration_minutes', target_value: 420, status: 'active', due_date: '2026-02-15T23:59:59Z', period_type: 'Recurring', period: 'Weekly', aggregation: 'Average' }
    ],
    routines: [
      {
        routine_id: 'rtn_night_winddown',
        title: 'Post-Shift Decompression',
        status: 'active',
        blocks: [
          { block_id: 'b1', name: 'Blackout & White Noise Setup', start_offset_minutes: 0, duration_minutes: 15 },
          { block_id: 'b2', name: 'Breathwork', start_offset_minutes: 15, duration_minutes: 15 }
        ]
      }
    ]
  },
  {
    id: 'person_deskworker_03',
    account_id: 'acc_sophia_pm',
    name: 'Sophia Lin',
    seed: 30352,
    baselineRhr: 64,
    baselineHrv: 42,
    baselineSleep: 430,
    baselineWeight: 68.0, // Weight tracking for Task #52
    avgStrain: 8.5,
    baselineSteps: 6900,
    workoutProb: 0.42,
    gapDates: ['2025-07-04'],
    workoutPool: [
      { type: 'pilates', duration: 45, rpe: 6, hrOffset: 58, minHour: 7, maxHour: 19 },
      { type: 'outdoor_walk', duration: 35, rpe: 4, hrOffset: 44, minHour: 12, maxHour: 18 },
      { type: 'swimming', duration: 40, rpe: 7, hrOffset: 74, minHour: 7, maxHour: 19 },
      { type: 'strength_mobility', duration: 30, rpe: 5, hrOffset: 55, minHour: 17, maxHour: 20 }
    ],
    plannedWorkouts: [
      {
        workout_id: 'wkt_sophia_planned_01',
        activity_type: 'pilates',
        status: 'planned',
        scheduled_at: '2026-01-01T18:00:00Z',
        duration_minutes: 45
      }
    ],
    goals: [
      { goal_id: 'goal_sophia_01', title: 'Daily step target >= 8,000', metric_type: 'step_count', target_value: 8000, status: 'active', due_date: '2026-01-31T23:59:59Z', period_type: 'Recurring', period: 'Weekly', aggregation: 'Average' }
    ],
    routines: [
      {
        routine_id: 'rtn_midday_walk',
        title: 'Lunch Mobility Break',
        status: 'active',
        blocks: [
          { block_id: 'b1', name: 'Outdoor Walk', start_offset_minutes: 0, duration_minutes: 30 }
        ]
      }
    ]
  },
  {
    id: 'person_rehab_04',
    account_id: 'acc_liam_recovery',
    name: 'Liam Patel',
    seed: 40488,
    baselineRhr: 62,
    baselineHrv: 50,
    baselineSleep: 460,
    baselineWeight: 76.5,
    avgStrain: 7.0,
    baselineSteps: 6200,
    workoutProb: 0.44,
    gapDates: ['2025-03-10', '2025-03-11', '2025-03-12'],
    workoutPool: [
      { type: 'rehab_pt', duration: 35, rpe: 5, hrOffset: 42, minHour: 8, maxHour: 17 },
      { type: 'stationary_bike', duration: 30, rpe: 5, hrOffset: 54, minHour: 9, maxHour: 18 },
      { type: 'outdoor_walk', duration: 25, rpe: 4, hrOffset: 38, minHour: 10, maxHour: 17 },
      { type: 'swimming', duration: 30, rpe: 5, hrOffset: 50, minHour: 8, maxHour: 16 }
    ],
    plannedWorkouts: [
      {
        workout_id: 'wkt_liam_planned_01',
        activity_type: 'rehab_pt',
        status: 'planned',
        scheduled_at: '2026-01-02T10:15:00Z',
        duration_minutes: 35
      }
    ],
    goals: [
      { goal_id: 'goal_liam_01', title: 'Knee rehab exercises 4x/week', metric_type: 'rehab_sessions', target_value: 4, status: 'active', due_date: '2026-01-20T23:59:59Z', period_type: 'Recurring', period: 'Weekly', aggregation: 'Total' }
    ],
    routines: [
      {
        routine_id: 'rtn_physio',
        title: 'Prescribed PT Protocol',
        status: 'active',
        blocks: [
          { block_id: 'b1', name: 'Isometric Holds', start_offset_minutes: 0, duration_minutes: 20 },
          { block_id: 'b2', name: 'Resistance Band Routine', start_offset_minutes: 20, duration_minutes: 25 }
        ]
      }
    ]
  },
  {
    id: 'person_strength_05',
    account_id: 'acc_zain_hybrid',
    name: 'Zain Haddad',
    seed: 50599,
    baselineRhr: 54,
    baselineHrv: 62,
    baselineSleep: 440,
    baselineWeight: 91.0,
    avgStrain: 13.0,
    baselineSteps: 8400,
    workoutProb: 0.56,
    gapDates: ['2025-11-27'],
    workoutPool: [
      { type: 'powerlifting_upper', duration: 70, rpe: 8, hrOffset: 74, minHour: 11, maxHour: 19 },
      { type: 'powerlifting_lower', duration: 75, rpe: 9, hrOffset: 80, minHour: 11, maxHour: 19 },
      { type: 'zone2_rowing', duration: 35, rpe: 6, hrOffset: 82, minHour: 7, maxHour: 17 },
      { type: 'sled_conditioning', duration: 45, rpe: 8, hrOffset: 94, minHour: 10, maxHour: 18 }
    ],
    plannedWorkouts: [
      {
        workout_id: 'wkt_zain_planned_01',
        activity_type: 'powerlifting_upper',
        status: 'planned',
        scheduled_at: '2026-01-01T17:00:00Z',
        duration_minutes: 70
      }
    ],
    goals: [
      { goal_id: 'goal_zain_01', title: 'Maintain weight 90-92kg', metric_type: 'body_weight_kg', target_value: 90, maximum_value: 92, status: 'active', due_date: '2026-03-01T23:59:59Z', period_type: 'Recurring', period: 'Weekly', aggregation: 'Average' }
    ],
    routines: [
      {
        routine_id: 'rtn_heavy_upper',
        title: 'Upper Body Strength Block',
        status: 'active',
        blocks: [
          { block_id: 'b1', name: 'Rotator Cuff Prep', start_offset_minutes: 0, duration_minutes: 15 },
          { block_id: 'b2', name: 'Compound Lifts', start_offset_minutes: 15, duration_minutes: 60 }
        ]
      }
    ]
  }
];

function pickTitle(type, rng) {
  const pools = {
    easy_run: ['Morning Easy Loop', 'Riverside Aerobic Run', 'Park Shakeout', 'Neighborhood Base Run', 'Canal Easy Miles', 'Twilight Recovery Jog'],
    tempo_run: ['Threshold Cruise', 'Canal Tempo Block', 'Track 4x1600m', 'Progressive Tempo', 'Lactate Threshold Push', 'Midweek Speedwork'],
    long_run: ['Sunday Long Run', 'Lakeside Endurance Loop', 'Rolling Hills Long Run', 'Weekend Base Miles', 'Bridge-to-Bridge Long Run'],
    strength_mobility: ['Core & Hip Stability', 'Runner Strength Circuit', 'Mobility & Glute Prep', 'Gym Conditioning'],
    cycling: ['Morning Road Spin', 'Valley Endurance Ride', 'Indoor Cadence Session', 'Coastal Loop Ride'],
    kettlebell_circuit: ['Kettlebell Full-Body', 'EMOM Kettlebell Circuit', 'Posterior Chain Power'],
    brisk_walk: ['Morning Brisk Walk', 'Park Stroll', 'Evening Steps Walk', 'Neighborhood Loop Walk'],
    zone2_rowing: ['Zone 2 Erg Session', 'Steady State 5K Row', 'Aerobic Ergometer'],
    pilates: ['Mat Pilates Flow', 'Core Reformer Session', 'Posture & Core Pilates'],
    outdoor_walk: ['Lunchtime Walk', 'Park Trail Walk', 'Evening Recovery Walk'],
    swimming: ['2000m Freestyle Laps', 'Pool Endurance Swim', 'Technique & Pull Drills'],
    rehab_pt: ['Knee Rehab Protocol', 'Physio Stability Session', 'Single-Leg Control Work'],
    stationary_bike: ['Low-Impact Spin', 'Recovery Wattage Ride', 'Zone 1-2 Stationary Bike'],
    powerlifting_upper: ['Upper Strength Day', 'Bench & Row Block', 'Pressing Hypertrophy'],
    powerlifting_lower: ['Lower Strength Day', 'Squat & RDL Block', 'Posterior Chain Lift'],
    sled_conditioning: ['Sled Push & Pulls', 'Turf Conditioning', 'Anaerobic Sled Intervals']
  };
  const list = pools[type] || ['Training Session'];
  return list[Math.floor(rng() * list.length)];
}

function generateYearOfData(persona) {
  const rng = createRng(persona.seed);
  const daily_summaries = [];
  const workouts = [];
  const startDate = new Date('2025-01-01T00:00:00Z');
  const endDate = new Date('2025-12-31T00:00:00Z');
  let current = new Date(startDate);
  let weight = persona.baselineWeight;
  let dayIndex = 0;

  while (current <= endDate) {
    const dateStr = current.toISOString().slice(0, 10);
    const dayOfWeek = current.getUTCDay();
    const seasonalWave = Math.sin((dayIndex / 365) * 2 * Math.PI);

    if (persona.gapDates.includes(dateStr)) {
      daily_summaries.push({
        date: dateStr,
        status: 'no_data',
        reason: 'device_not_worn',
        metrics: null
      });
    } else {
      const noiseA = (rng() - 0.5) * 2;
      const noiseB = (rng() - 0.5) * 2;
      const noiseC = (rng() - 0.5) * 2;

      const rhr = Math.round(persona.baselineRhr + seasonalWave * 2 + noiseA * 3);
      const hrv = Math.max(15, Math.round(persona.baselineHrv - seasonalWave * 4 + noiseB * 9));
      const weekendBonus = (dayOfWeek === 0 || dayOfWeek === 6) ? 35 : 0;
      const sleepMinutes = Math.max(270, Math.round(persona.baselineSleep + weekendBonus + seasonalWave * 15 + noiseC * 32));
      const sleepScore = Math.min(98, Math.max(40, Math.round((sleepMinutes / 480) * 85 + noiseB * 4)));
      const recoveryScore = Math.min(100, Math.max(20, Math.round((hrv / persona.baselineHrv) * 75 + noiseA * 6)));
      const strain = parseFloat(Math.min(20.5, Math.max(3.0, persona.avgStrain + seasonalWave * 1.4 + noiseC * 2.8)).toFixed(1));

      weight = Math.max(45, weight + (rng() - 0.5) * 0.14 - seasonalWave * 0.004);

      daily_summaries.push({
        date: dateStr,
        status: 'valid',
        metrics: {
          sleep: {
            duration_minutes: sleepMinutes,
            deep_sleep_minutes: Math.round(sleepMinutes * (0.20 + rng() * 0.05)),
            rem_sleep_minutes: Math.round(sleepMinutes * (0.21 + rng() * 0.05)),
            sleep_score: sleepScore
          },
          recovery: {
            resting_hr: rhr,
            hrv_rmssd: hrv,
            recovery_score: recoveryScore
          },
          day_strain: strain,
          step_count: Math.max(1200, Math.round(persona.baselineSteps + Math.sin(dayIndex / 5) * 900 + noiseA * 1700)),
          body_weight_kg: parseFloat(weight.toFixed(1))
        }
      });

      // Varied, non-timetable workout occurrence & activity/time selection
      const recoveryBoost = recoveryScore >= 70 ? 0.1 : -0.08;
      if (rng() < persona.workoutProb + recoveryBoost) {
        const template = persona.workoutPool[Math.floor(rng() * persona.workoutPool.length)];
        const hour = template.minHour + Math.floor(rng() * (template.maxHour - template.minHour + 1));
        const minute = [0, 10, 15, 20, 30, 40, 45][Math.floor(rng() * 7)];
        const durDelta = Math.round((rng() - 0.5) * 18);
        const statusRoll = rng();
        const status = statusRoll < 0.93 ? 'completed' : (statusRoll < 0.97 ? 'skipped' : 'cancelled');

        const wkt = {
          workout_id: `wkt_${persona.id}_${dateStr}`,
          title: pickTitle(template.type, rng),
          activity_type: template.type,
          status,
          scheduled_at: `${dateStr}T${pad2(hour)}:${pad2(minute)}:00Z`,
          duration_minutes: Math.max(20, template.duration + durDelta)
        };
        if (status === 'completed') {
          wkt.perceived_exertion = Math.min(10, Math.max(3, template.rpe + Math.round((rng() - 0.5) * 2)));
          wkt.avg_hr = rhr + template.hrOffset + Math.round((rng() - 0.5) * 12);
          wkt.max_hr = wkt.avg_hr + 12 + Math.floor(rng() * 15);
          const kcalPerMin = (template.hrOffset > 90 ? 9.2 : 6.4) + (wkt.avg_hr - rhr) * 0.018 + (rng() - 0.5) * 1.6;
          wkt.energy_kcal = Math.round(wkt.duration_minutes * Math.max(4.0, kcalPerMin));
          if (/run|walk/.test(template.type)) {
            const basePace = /long_run/.test(template.type) ? 5.65 : /tempo/.test(template.type) ? 5.05 : /walk/.test(template.type) ? 11.4 : 6.15;
            const paceSpread = /walk/.test(template.type) ? 1.5 : 0.65;
            const paceMinutes = Math.max(3.6, basePace + (rng() - 0.5) * paceSpread - seasonalWave * 0.12);
            wkt.distance_km = parseFloat((wkt.duration_minutes / paceMinutes).toFixed(2));
            const paceSeconds = Math.round(paceMinutes * 60);
            wkt.pace = `${Math.floor(paceSeconds / 60)}:${pad2(paceSeconds % 60)}`;
            wkt.cadence = /walk/.test(template.type) ? 112 + Math.floor(rng() * 12) : 162 + Math.floor(rng() * 18);
            wkt.ascent_m = Math.round(wkt.distance_km * (2 + rng() * 14));
            wkt.descent_m = Math.max(0, Math.round(wkt.ascent_m * (0.65 + rng() * 0.7) + (rng() - 0.5) * 18));
          } else if (/cycling|bike/.test(template.type)) {
            const speedKmh = 21 + (rng() - 0.5) * 7;
            wkt.distance_km = parseFloat((wkt.duration_minutes * (speedKmh / 60)).toFixed(2));
            const paceMinutes = 60 / speedKmh;
            const paceSeconds = Math.round(paceMinutes * 60);
            wkt.pace = `${Math.floor(paceSeconds / 60)}:${pad2(paceSeconds % 60)}`;
            wkt.power_w = Math.round(135 + rng() * 95);
            wkt.ascent_m = Math.round(wkt.distance_km * (4 + rng() * 12));
            wkt.descent_m = Math.max(0, Math.round(wkt.ascent_m * (0.7 + rng() * 0.6)));
          } else if (/swim/.test(template.type)) {
            wkt.distance_km = parseFloat((wkt.duration_minutes * (0.036 + rng() * 0.014)).toFixed(2));
          } else if (/rowing/.test(template.type)) {
            wkt.distance_km = parseFloat((wkt.duration_minutes * (0.17 + rng() * 0.04)).toFixed(2));
            wkt.power_w = Math.round(115 + rng() * 70);
          }
          wkt.workout_type = /tempo/.test(template.type) ? 'Tempo run' : /long_run/.test(template.type) ? 'Long run' : /run/.test(template.type) ? 'Easy run' : 'Training';
        }
        workouts.push(wkt);
      }
    }

    dayIndex++;
    current.setUTCDate(current.getUTCDate() + 1);
  }

  for (const planned of persona.plannedWorkouts || []) {
    workouts.push({ ...planned });
  }

const catalogPath = path.join(__dirname, '../fixtures/runalyze-catalog.json');
const catalog = fs.existsSync(catalogPath) ? JSON.parse(fs.readFileSync(catalogPath, 'utf8')) : {};

  return {
    account_id: persona.account_id,
    owner_person_id: persona.id,
    daily_summaries,
    workouts,
    goals: persona.goals,
    routine_templates: persona.routines,
    notifications: [],
    ...(catalog.catalog_sports ? { catalog_sports: catalog.catalog_sports } : {}),
    ...(catalog.catalog_devices ? { catalog_devices: catalog.catalog_devices } : {}),
    ...(catalog.catalog_race_presets ? { catalog_race_presets: catalog.catalog_race_presets } : {})
  };
}

const outDir = path.join(__dirname, '../fixtures/personas');
if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}

PERSONAS.forEach((persona) => {
  const seed = generateYearOfData(persona);
  const filePath = path.join(outDir, `${persona.id}.json`);
  fs.writeFileSync(filePath, JSON.stringify(seed, null, 2));
  console.log(`Generated synthetic fixture for ${persona.name} -> ${seed.daily_summaries.length} days, ${seed.workouts.length} workouts`);
});

// Write the default seed fixture to match Persona 1 (Elena)
const elenaSeed = generateYearOfData(PERSONAS[0]);
fs.writeFileSync(path.join(__dirname, '../fixtures/seed.json'), JSON.stringify(elenaSeed, null, 2));
console.log('\nDefault fixtures/seed.json refreshed with Persona 1 (Elena) synthetic 2025 dataset + planned 2026 workouts!');
