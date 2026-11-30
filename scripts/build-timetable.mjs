// Builds public/timetable.json: a slim Kitchener-line timetable for the app.
//
// Input:  GO Transit's GTFS zip (download it from Metrolinx, see README)
// Output: for each weekday, the Kitchener trips of one service day that falls on
//         that weekday: the next one on or after today if the feed has it, else
//         the most recent one. Each trip is { id, dir, stops: [[stopId, seconds], ...] },
//         where seconds count from the service day's midnight (can exceed 86400).
//
// Run with: npm run build:timetable -- path/to/GO-GTFS.zip

import fs from "node:fs";
import AdmZip from "adm-zip";
import { parse } from "csv-parse/sync";

const ZIP_PATH = process.argv[2] ?? "gtfs.zip";
const OUT_FILE = new URL("../public/timetable.json", import.meta.url);
const ROUTE_SUFFIX = "-GT"; // Kitchener line

const zip = new AdmZip(ZIP_PATH);

// Read one CSV file from the zip as an array of row objects (empty if it's missing)
const read = (name) => {
  const entry = zip.getEntry(name);
  if (!entry) return [];
  return parse(entry.getData().toString("utf8"), { columns: true, skip_empty_lines: true, bom: true });
};

const toSeconds = (hms) => {
  const [h, m, s] = hms.split(":").map(Number);
  return h * 3600 + m * 60 + s;
};

const parseDate = (yyyymmdd) =>
  new Date(Date.UTC(+yyyymmdd.slice(0, 4), +yyyymmdd.slice(4, 6) - 1, +yyyymmdd.slice(6, 8)));
const formatDate = (d) => d.toISOString().slice(0, 10).replaceAll("-", "");

// ---- Trips and their stops ----

const trips = read("trips.txt").filter((t) => t.route_id.endsWith(ROUTE_SUFFIX));
if (!trips.length) throw new Error(`No trips found for route *${ROUTE_SUFFIX} in ${ZIP_PATH}`);
const tripIds = new Set(trips.map((t) => t.trip_id));

const stopsByTrip = new Map();
for (const st of read("stop_times.txt")) {
  if (!tripIds.has(st.trip_id)) continue;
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

// ---- Which service runs on which date ----
// calendar.txt gives weekly patterns over a date range; calendar_dates.txt adds (1)
// or removes (2) single dates. GO currently uses only calendar_dates.txt.

const servicesByDate = new Map();
const addService = (date, id) => {
  if (!servicesByDate.has(date)) servicesByDate.set(date, new Set());
  servicesByDate.get(date).add(id);
};

const WEEKDAY_COLUMNS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
for (const c of read("calendar.txt")) {
  if (!tripsByService.has(c.service_id)) continue;
  for (let d = parseDate(c.start_date); d <= parseDate(c.end_date); d.setUTCDate(d.getUTCDate() + 1)) {
    if (c[WEEKDAY_COLUMNS[d.getUTCDay()]] === "1") addService(formatDate(d), c.service_id);
  }
}
for (const c of read("calendar_dates.txt")) {
  if (!tripsByService.has(c.service_id)) continue;
  if (c.exception_type === "1") addService(c.date, c.service_id);
  if (c.exception_type === "2") servicesByDate.get(c.date)?.delete(c.service_id);
}

// ---- Pick one service day per weekday ----

const today = formatDate(new Date());
const dates = [...servicesByDate.keys()].filter((d) => servicesByDate.get(d).size).sort();
if (!dates.length) throw new Error("No service dates found for the Kitchener line");

const chosen = {};
for (let wd = 0; wd < 7; wd++) {
  const onWeekday = dates.filter((d) => parseDate(d).getUTCDay() === wd);
  const pick = onWeekday.find((d) => d >= today) ?? onWeekday.at(-1);
  if (pick) chosen[wd] = pick;
}

const weekdays = {};
const services = {};
for (const [wd, date] of Object.entries(chosen)) {
  weekdays[wd] = date;
  services[date] = [...servicesByDate.get(date)]
    .flatMap((id) => tripsByService.get(id))
    .sort((a, b) => a.stops[0][1] - b.stops[0][1]);
}

const out = {
  source: { from: dates[0], to: dates.at(-1) },
  weekdays,
  services,
};

fs.writeFileSync(OUT_FILE, JSON.stringify(out));
console.log(
  `timetable.json: ${Object.values(services).flat().length} trips over ${Object.keys(services).length} days, ` +
    `${(fs.statSync(OUT_FILE).size / 1024).toFixed(0)} KB (feed ${out.source.from}–${out.source.to}, ` +
    `${nonMonotonic} trips re-sorted by time)`
);
