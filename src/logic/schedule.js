// Schedule logic for the Kitchener line.
// All times are "seconds since midnight in Toronto" so the app shows GO's local
// schedule no matter which time zone the viewer's device is set to.

export const DAY = 86400;

// Station positions as % of the map image (x from the left, y from the top),
// measured from the station markers in Kitchener-Line.png
export const STATIONS = [
  { id: "UN", name: "Union Station", x: 93.1, y: 72.9 },
  { id: "BL", name: "Bloor", x: 88.4, y: 62.8 },
  { id: "MD", name: "Mount Dennis", x: 87.4, y: 54.7 },
  { id: "WE", name: "Weston", x: 85.7, y: 47.6 },
  { id: "ET", name: "Etobicoke North", x: 82.2, y: 41.3 },
  { id: "MA", name: "Malton", x: 76.7, y: 36.8 },
  { id: "BE", name: "Bramalea", x: 73.1, y: 33.6 },
  { id: "BR", name: "Brampton Innovation District", x: 67.6, y: 34 },
  { id: "MO", name: "Mount Pleasant", x: 62.4, y: 33.6 },
  { id: "GE", name: "Georgetown", x: 55.3, y: 33.1 },
  { id: "AC", name: "Acton", x: 46.2, y: 31.7 },
  { id: "GL", name: "Guelph Central", x: 27.8, y: 47.4 },
  { id: "KI", name: "Kitchener", x: 8.9, y: 56.9 },
  // Stratford is past the left edge of the map image, so trains heading there
  // run to the edge and wait; it gets no station dot
  { id: "SF", name: "Stratford", x: 2.5, y: 58.5, offMap: true },
];

const STATION_BY_ID = new Map(STATIONS.map((s) => [s.id, s]));
export const stationName = (id) => STATION_BY_ID.get(id)?.name ?? id;

export const DIRECTIONS = [
  { value: 0, label: "Towards Kitchener", terminus: "Kitchener" },
  { value: 1, label: "Towards Union", terminus: "Union" },
];

const torontoParts = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Toronto",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

// Current Toronto wall-clock time
export function torontoNow(date = new Date()) {
  const p = Object.fromEntries(torontoParts.formatToParts(date).map((x) => [x.type, x.value]));
  const weekday = new Date(Date.UTC(+p.year, +p.month - 1, +p.day)).getUTCDay();
  return {
    dateKey: `${p.year}-${p.month}-${p.day}`,
    weekday,
    sec: +p.hour * 3600 + +p.minute * 60 + +p.second,
  };
}

// 37620 -> "10:27 AM"
export function formatClock(sec, withSeconds = false) {
  const s = ((Math.floor(sec) % DAY) + DAY) % DAY;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const pad = (n) => String(n).padStart(2, "0");
  const suffix = h < 12 ? "AM" : "PM";
  return `${h % 12 || 12}:${pad(m)}${withSeconds ? ":" + pad(s % 60) : ""} ${suffix}`;
}


// Trips from yesterday, today and tomorrow, with times relative to today's midnight.
// Yesterday is needed for trains still running after midnight; tomorrow for the
// "next departure" list late at night.
export function tripsAround(timetable, weekday) {
  const out = [];
  for (const offset of [-1, 0, 1]) {
    const serviceId = timetable.weekdays[(weekday + offset + 7) % 7];
    for (const t of timetable.services[serviceId] ?? []) {
      out.push({
        key: `${offset}:${t.id}`,
        dir: t.dir,
        stops: t.stops.map(([id, time]) => ({ id, t: time + offset * DAY })),
      });
    }
  }
  return out;
}

const startOf = (trip) => trip.stops[0].t;
const endOf = (trip) => trip.stops[trip.stops.length - 1].t;

const STATION_INDEX = new Map(STATIONS.map((s, i) => [s.id, i]));

// Point a fraction of the way between two stations, following the stations in
// between, so express trains that skip stops still travel along the drawn line
function pointAlongLine(fromId, toId, fraction) {
  const a = STATION_INDEX.get(fromId);
  const b = STATION_INDEX.get(toId);
  // A stop the app doesn't know yet: hold the train at the station it does know
  if (a == null || b == null) {
    const known = STATIONS[a ?? b] ?? STATIONS[STATIONS.length - 1];
    return { x: known.x, y: known.y };
  }
  const step = a <= b ? 1 : -1;
  const path = [];
  for (let i = a; i !== b + step; i += step) path.push(STATIONS[i]);
  if (path.length === 1) return { x: path[0].x, y: path[0].y };

  const lengths = path.slice(1).map((p, i) => Math.hypot(p.x - path[i].x, p.y - path[i].y));
  let remaining = fraction * lengths.reduce((sum, l) => sum + l, 0);
  for (let i = 0; i < lengths.length; i++) {
    if (remaining <= lengths[i] || i === lengths.length - 1) {
      const f = lengths[i] === 0 ? 0 : Math.min(1, remaining / lengths[i]);
      return {
        x: path[i].x + (path[i + 1].x - path[i].x) * f,
        y: path[i].y + (path[i + 1].y - path[i].y) * f,
      };
    }
    remaining -= lengths[i];
  }
}

// Where a running train is right now
export function trainState(trip, now) {
  const s = trip.stops;
  let i = s.findIndex((st, k) => k < s.length - 1 && now >= st.t && now < s[k + 1].t);
  if (i < 0) i = s.length - 2;

  const prev = s[i];
  const next = s[i + 1];
  const seg = next.t === prev.t ? 1 : (now - prev.t) / (next.t - prev.t);
  const { x, y } = pointAlongLine(prev.id, next.id, seg);

  return {
    ...trip,
    prev,
    next,
    first: s[0],
    last: s[s.length - 1],
    x,
    y,
    tripProgress: Math.min(1, Math.max(0, (now - startOf(trip)) / (endOf(trip) - startOf(trip)))),
  };
}

export function runningTrips(trips, direction, now) {
  return trips
    .filter((t) => t.dir === direction && startOf(t) <= now && now < endOf(t))
    .sort((a, b) => startOf(a) - startOf(b))
    .map((t) => trainState(t, now));
}

export function upcomingTrips(trips, direction, now, count = 3) {
  return trips
    .filter((t) => t.dir === direction && startOf(t) > now)
    .sort((a, b) => startOf(a) - startOf(b))
    .slice(0, count)
    .map((t) => ({
      ...t,
      first: t.stops[0],
      last: t.stops[t.stops.length - 1],
      tomorrow: startOf(t) >= DAY,
    }));
}
