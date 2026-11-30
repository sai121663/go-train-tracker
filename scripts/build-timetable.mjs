// Builds public/timetable.json: a slim Kitchener-line timetable for the app.
//
// Input:  raw GO Transit GTFS exports in gtfs-raw/ (trips, stop_times, calendar_dates)
// Output: for each weekday, the trips of the most recent service day in the feed
//         that fell on that weekday. Each trip is { id, dir, stops: [[stopId, seconds], ...] },
//         where seconds count from the service day's midnight (can exceed 86400 after midnight).
//
// Run with: npm run build:timetable

import fs from "node:fs";

const RAW_DIR = new URL("../gtfs-raw/", import.meta.url);
const OUT_FILE = new URL("../public/timetable.json", import.meta.url);
const ROUTE_SUFFIX = "-GT"; // Kitchener line

const read = (name) => JSON.parse(fs.readFileSync(new URL(name, RAW_DIR), "utf8"));

const toSeconds = (hms) => {
  const [h, m, s] = hms.split(":").map(Number);
  return h * 3600 + m * 60 + s;
};

const trips = read("trips.json").filter((t) => t.route_id.endsWith(ROUTE_SUFFIX));
const stopTimes = read("stop_times_kitchener.json");
const calendar = read("calendar_dates.json").filter((c) => c.exception_type === "1");

// Group stop times by trip, ordered along the route
const stopsByTrip = new Map();
for (const st of stopTimes) {
  if (!stopsByTrip.has(st.trip_id)) stopsByTrip.set(st.trip_id, []);
  stopsByTrip.get(st.trip_id).push(st);
}

let nonMonotonic = 0;
const tripsByService = new Map();
for (const t of trips) {
  const sts = (stopsByTrip.get(t.trip_id) ?? []).sort(
    (a, b) => Number(a.stop_sequence) - Number(b.stop_sequence)
  );
  if (sts.length < 2) continue;

  const stops = sts.map((st) => [String(st.stop_id), toSeconds(st.departure_time || st.arrival_time)]);
  if (stops.some((s, i) => i > 0 && s[1] < stops[i - 1][1])) {
    nonMonotonic++;
    stops.sort((a, b) => a[1] - b[1]);
  }

  if (!tripsByService.has(t.service_id)) tripsByService.set(t.service_id, []);
  tripsByService.get(t.service_id).push({ id: t.trip_id, dir: Number(t.direction_id), stops });
}

// Map each service_id to its calendar date
const dateOf = new Map(calendar.map((c) => [c.service_id, c.date]));
const weekdayOf = (yyyymmdd) =>
  new Date(Date.UTC(+yyyymmdd.slice(0, 4), +yyyymmdd.slice(4, 6) - 1, +yyyymmdd.slice(6, 8))).getUTCDay();

// For each weekday, keep the latest service day in the feed that fell on it
const weekdays = {};
for (const serviceId of tripsByService.keys()) {
  const date = dateOf.get(serviceId);
  if (!date) continue;
  const wd = weekdayOf(date);
  if (!weekdays[wd] || dateOf.get(weekdays[wd]) < date) weekdays[wd] = serviceId;
}

const services = {};
for (const serviceId of Object.values(weekdays)) {
  services[serviceId] = tripsByService
    .get(serviceId)
    .sort((a, b) => a.stops[0][1] - b.stops[0][1]);
}

const allDates = [...tripsByService.keys()].map((id) => dateOf.get(id)).filter(Boolean).sort();
const out = {
  source: { from: allDates[0], to: allDates.at(-1) },
  weekdays,
  services,
};

fs.writeFileSync(OUT_FILE, JSON.stringify(out));
console.log(
  `timetable.json: ${Object.values(services).flat().length} trips over ${Object.keys(services).length} days, ` +
    `${(fs.statSync(OUT_FILE).size / 1024).toFixed(0)} KB (feed ${out.source.from}–${out.source.to}, ` +
    `${nonMonotonic} trips re-sorted by time)`
);
