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

const PERSONAS = [
  {
    id: 'person_endurance_01',
    account_id: 'acc_elena_runner',
    name: 'Elena (Endurance Runner)',
    seed: 10117,
    baselineRhr: 46,
    baselineHrv: 78,
    baselineSleep: 455,
    baselineWeight: 58.5,
    avgStrain: 14.5,
    gapDates: ['2025-10-14', '2025-10-15'], // Task #117 2-day physio gap
    workoutSchedule: {
      1: { type: 'easy_run', duration: 45, rpe: 5, hrOffset: 92, hour: '07:00:00Z' },
      2: { type: 'tempo_run', duration: 55, rpe: 8, hrOffset: 112, hour: '06:45:00Z' },
      4: { type: 'strength_mobility', duration: 40, rpe: 6, hrOffset: 78, hour: '17:30:00Z' },
      6: { type: 'long_run', duration: 95, rpe: 8, hrOffset: 104, hour: '08:00:00Z' }
    },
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
      { goal_id: 'goal_elena_01', title: 'Weekly mileage >= 45km', metric_type: 'running_distance_km', target_value: 45, status: 'active', due_date: '2026-01-31T23:59:59Z' }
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
    name: 'Marcus (Shift Worker / Nurse)',
    seed: 20245,
    baselineRhr: 58,
    baselineHrv: 45,
    baselineSleep: 395,
    baselineWeight: 82.0,
    avgStrain: 11.0,
    gapDates: ['2025-04-12', '2025-08-19'],
    workoutSchedule: {
      0: { type: 'cycling', duration: 40, rpe: 6, hrOffset: 76, hour: '10:30:00Z' },
      3: { type: 'kettlebell_circuit', duration: 35, rpe: 7, hrOffset: 84, hour: '16:00:00Z' },
      5: { type: 'brisk_walk', duration: 45, rpe: 4, hrOffset: 52, hour: '14:00:00Z' }
    },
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
      { goal_id: 'goal_marcus_01', title: 'Sleep >= 7h post-night shift', metric_type: 'sleep_duration_minutes', target_value: 420, status: 'active', due_date: '2026-02-15T23:59:59Z' }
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
    name: 'Sophia (Hybrid Knowledge Worker - Weight Management)',
    seed: 30352,
    baselineRhr: 64,
    baselineHrv: 42,
    baselineSleep: 430,
    baselineWeight: 68.0, // Weight tracking for Task #52
    avgStrain: 8.5,
    gapDates: ['2025-07-04'],
    workoutSchedule: {
      1: { type: 'pilates', duration: 45, rpe: 6, hrOffset: 58, hour: '18:00:00Z' },
      4: { type: 'outdoor_walk', duration: 35, rpe: 4, hrOffset: 44, hour: '12:30:00Z' },
      6: { type: 'swimming', duration: 40, rpe: 7, hrOffset: 74, hour: '09:30:00Z' }
    },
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
      { goal_id: 'goal_sophia_01', title: 'Daily step target >= 8,000', metric_type: 'step_count', target_value: 8000, status: 'active', due_date: '2026-01-31T23:59:59Z' }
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
    name: 'Liam (Physical Rehab)',
    seed: 40488,
    baselineRhr: 62,
    baselineHrv: 50,
    baselineSleep: 460,
    baselineWeight: 76.5,
    avgStrain: 7.0,
    gapDates: ['2025-03-10', '2025-03-11', '2025-03-12'],
    workoutSchedule: {
      1: { type: 'rehab_pt', duration: 35, rpe: 5, hrOffset: 42, hour: '10:00:00Z' },
      3: { type: 'stationary_bike', duration: 30, rpe: 5, hrOffset: 54, hour: '10:00:00Z' },
      5: { type: 'rehab_pt', duration: 40, rpe: 6, hrOffset: 46, hour: '10:00:00Z' }
    },
    plannedWorkouts: [
      {
        workout_id: 'wkt_liam_planned_01',
        activity_type: 'rehab_pt',
        status: 'planned',
        scheduled_at: '2026-01-02T10:00:00Z',
        duration_minutes: 35
      }
    ],
    goals: [
      { goal_id: 'goal_liam_01', title: 'Knee rehab exercises 4x/week', metric_type: 'rehab_sessions', target_value: 4, status: 'active', due_date: '2026-01-20T23:59:59Z' }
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
    name: 'Zain (Powerlifter & Hybrid Athlete)',
    seed: 50599,
    baselineRhr: 54,
    baselineHrv: 62,
    baselineSleep: 440,
    baselineWeight: 91.0,
    avgStrain: 13.0,
    gapDates: ['2025-11-27'],
    workoutSchedule: {
      1: { type: 'powerlifting_upper', duration: 70, rpe: 8, hrOffset: 74, hour: '17:00:00Z' },
      2: { type: 'zone2_rowing', duration: 35, rpe: 6, hrOffset: 82, hour: '07:15:00Z' },
      4: { type: 'powerlifting_lower', duration: 75, rpe: 9, hrOffset: 80, hour: '17:00:00Z' },
      6: { type: 'sled_conditioning', duration: 45, rpe: 8, hrOffset: 94, hour: '11:00:00Z' }
    },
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
      { goal_id: 'goal_zain_01', title: 'Maintain weight 90-92kg', metric_type: 'body_weight_kg', target_value: 91, status: 'active', due_date: '2026-03-01T23:59:59Z' }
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
          body_weight_kg: parseFloat(weight.toFixed(1))
        }
      });

      const sched = persona.workoutSchedule[dayOfWeek];
      if (sched) {
        const durDelta = Math.round((rng() - 0.5) * 10);
        workouts.push({
          workout_id: `wkt_${persona.id}_${dateStr}`,
          activity_type: sched.type,
          status: 'completed',
          scheduled_at: `${dateStr}T${sched.hour}`,
          duration_minutes: Math.max(20, sched.duration + durDelta),
          perceived_exertion: Math.min(10, Math.max(3, sched.rpe + Math.round((rng() - 0.5) * 2))),
          avg_hr: rhr + sched.hrOffset + Math.round((rng() - 0.5) * 8)
        });
      }
    }

    dayIndex++;
    current.setUTCDate(current.getUTCDate() + 1);
  }

  for (const planned of persona.plannedWorkouts || []) {
    workouts.push({ ...planned });
  }

  return {
    account_id: persona.account_id,
    owner_person_id: persona.id,
    daily_summaries,
    workouts,
    goals: persona.goals,
    routine_templates: persona.routines,
    notifications: []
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
