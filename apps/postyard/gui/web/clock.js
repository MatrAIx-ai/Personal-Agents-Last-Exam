// Only completed activity can establish an observed lower bound for the run clock.
const activity = new Set([
  'at',
  'created_at',
  'updated_at',
  'published_at',
  'unpublished_at',
  'deleted_at',
]);
let latest = 0;
let clock;
let scope;
export function observe(result, session) {
  const key = 'postyard-clock:' + session + ':' + result.version.epoch;
  if (scope !== key) {
    scope = key;
    latest = Number(sessionStorage.getItem(key)) || 0;
    clock = undefined;
  }
  if (result.virtual_now) clock = Date.parse(result.virtual_now);
  function inspect(value) {
    for (const [name, item] of Object.entries(value)) {
      if (item && typeof item === 'object') inspect(item);
      else if (activity.has(name) && typeof item === 'string')
        latest = Math.max(latest, Date.parse(item) || 0);
    }
  }
  inspect(result);
  sessionStorage.setItem(key, String(latest));
}
export const observedTime = () => clock ?? latest;
