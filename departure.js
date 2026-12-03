import { model } from './preparation.js?find=1';

const today = (date, now) => date instanceof Date && Number.isFinite(date.valueOf()) &&
  date <= now && date.toDateString() === now.toDateString();
const weight = value => value == null || String(value).trim() === '' ? NaN : Number(value);
const rowsUsable = rows => Array.isArray(rows) && rows.every(row => row && typeof row === 'object' && row.id != null);
const ordered = rows => rows.sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));

function configuration(boxes, items) {
  return JSON.stringify([
    ordered(boxes.filter(b => b.current_location === 'Trailer').map(b => [
      b.id, b.current_location, b.trailer_zone, b.measured_weight_kg,
      b.calculated_weight_kg, Boolean(b.contents_changed_since_weighing)
    ])),
    ordered(items.filter(x => x.currentLocation === 'Trailer').map(x => [
      x.id, x.box, x.quantity, x.trailerZone, x.positionX, x.positionY,
      x.measuredWeight, x.productWeight, x.calculatedWeight, x.updatedAt
    ]))
  ]);
}

function hitchStatus(data, trip, limit, now) {
  if (!trip) return 'no-trip';
  const latest = (data.tripSnapshots || []).find(row => row.trip_profile_id === trip.id);
  const measured = latest && (data.hitchMeasurements || []).find(row => row.id === latest.hitch_measurement_id);
  const value = weight(measured?.value_kg);
  if (!latest?.hitch_confirmed_current || !measured?.confirmed_current ||
      measured.trip_profile_id !== trip.id || !Number.isFinite(value) || value < 0 ||
      weight(latest.measured_hitch_kg) !== value ||
      !today(new Date(measured.measured_at_time || ''), now) ||
      !rowsUsable(latest.snapshot?.boxes) || !rowsUsable(latest.snapshot?.items) ||
      configuration(latest.snapshot.boxes, latest.snapshot.items) !== configuration(data.boxes, data.items)) {
    return 'check-current';
  }
  if (!Number.isFinite(limit) || limit <= 0) return 'check-limit';
  return value > limit ? 'above-limit' : 'recorded';
}

export function departureSummary(data, hitchLimit, now = new Date()) {
  const plan = model(data, 'travel');
  const included = plan.rows.filter(row => !row.excluded);
  const move = included.filter(row => row.target.site && !row.atPlace).length;
  const noDestination = included.filter(row => row.item.departure && !row.target.site).length;
  const boxes = data.boxes.filter(b => (b.current_location || 'Trailer') === 'Trailer');
  const stale = boxes.filter(b => b.contents_changed_since_weighing).map(b => b.id);
  const unweighed = boxes.filter(b => !b.contents_changed_since_weighing &&
    !(weight(b.measured_weight_kg) > 0 && Number.isFinite(weight(b.measured_weight_kg)))).map(b => b.id);
  return { trip: plan.trip, move, noDestination, stale, unweighed, hitch: hitchStatus(data, plan.trip, hitchLimit, now) };
}
