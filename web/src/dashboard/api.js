const isCount = value => Number.isInteger(value) && value >= 0;
const isText = value => typeof value === 'string' && value.length > 0;

function isDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isHourlySeries(hours) {
  return Array.isArray(hours) && hours.length === 24 && hours.every(isCount);
}

function isZone(zone) {
  return zone && (zone.zone_id === null || isCount(zone.zone_id)) &&
    isText(zone.name) && isCount(zone.trips) && isHourlySeries(zone.hours);
}

function isFlow(flow) {
  return flow && isText(flow.pickup) && isText(flow.dropoff) && isCount(flow.trips) && flow.trips > 0;
}

function isRoute(route) {
  return isFlow(route) && isCount(route.pickup_zone_id) && isCount(route.dropoff_zone_id);
}

function isPayment(payment) {
  return payment && isText(payment.name) && Number.isFinite(payment.fare) && Number.isFinite(payment.revenue);
}

async function fetchJson(path, signal) {
  const response = await fetch(path, { signal });
  const fallback = `Could not load the lakehouse data (HTTP ${response.status}).`;
  let body;
  try {
    body = await response.json();
  } catch (error) {
    if (signal.aborted) throw error;
    throw new Error(response.ok ? 'The lakehouse returned an invalid JSON response.' : fallback, { cause: error });
  }
  if (!response.ok) throw new Error(isText(body?.error) ? body.error : fallback);
  return body;
}

export function metricsQuery({ start, end, service }) {
  return new URLSearchParams({ start, end, service }).toString();
}

export async function fetchCoverage(signal) {
  const data = await fetchJson('/api/coverage', signal);
  const { first_date: first, last_date: last } = data ?? {};
  if (!(first === null && last === null) && !(isDate(first) && isDate(last) && first <= last)) {
    throw new Error('The lakehouse returned invalid date coverage.');
  }
  return data;
}

export async function fetchMetrics(filters, signal) {
  const data = await fetchJson(`/api/metrics?${metricsQuery(filters)}`, signal);
  if (!data ||
    !isCount(data.trips) ||
    !isCount(data.taxi_totals?.yellow) || !isCount(data.taxi_totals?.green) ||
    !Number.isFinite(data.fare) || !Number.isFinite(data.revenue) ||
    !(data.avg_seconds === null || Number.isFinite(data.avg_seconds)) ||
    !isHourlySeries(data.hours) ||
    !Array.isArray(data.zones) || !data.zones.every(isZone) ||
    !Array.isArray(data.flows) || !data.flows.every(isFlow) ||
    !Array.isArray(data.routes) || !data.routes.every(isRoute) ||
    !Array.isArray(data.map_routes) || !data.map_routes.every(isRoute) ||
    !Array.isArray(data.payments) || !data.payments.every(isPayment)
  ) {
    throw new Error('The lakehouse returned invalid trip metrics.');
  }
  return data;
}
