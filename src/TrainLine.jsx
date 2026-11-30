import { useEffect, useMemo, useState } from "react";
import LineMap from "./components/LineMap.jsx";
import { LiveTripCard, UpcomingTripCard } from "./components/TripCards.jsx";
import {
  DIRECTIONS,
  formatClock,
  formatFeedMonth,
  runningTrips,
  stationName,
  torontoNow,
  tripsAround,
  upcomingTrips,
} from "./logic/schedule.js";
import "./TrainLine.css";

export default function TrainLine() {
  const [timetable, setTimetable] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [now, setNow] = useState(() => torontoNow());
  const [direction, setDirection] = useState(0);
  const [panelOpen, setPanelOpen] = useState(true);
  const [selectedKey, setSelectedKey] = useState(null);

  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}timetable.json`)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then(setTimetable)
      .catch(() => setLoadError(true));
  }, []);

  // Read the real clock every tick, so the time never drifts (e.g. after a phone sleeps)
  useEffect(() => {
    const id = setInterval(() => setNow(torontoNow()), 1000);
    return () => clearInterval(id);
  }, []);

  const trips = useMemo(
    () => (timetable ? tripsAround(timetable, now.weekday) : []),
    [timetable, now.weekday]
  );

  const running = runningTrips(trips, direction, now.sec);
  const upcoming = upcomingTrips(trips, direction, now.sec, 3);
  const selected = running.some((t) => t.key === selectedKey) ? selectedKey : null;
  const terminus = DIRECTIONS.find((d) => d.value === direction).terminus;

  function changeDirection(value) {
    setDirection(value);
    setSelectedKey(null);
  }

  return (
    <div className={`app${panelOpen ? "" : " panel-collapsed"}`}>
      <aside className="panel" id="trip-panel" aria-label="Trips" inert={!panelOpen || undefined}>
        <div className="segmented" role="radiogroup" aria-label="Direction">
          {DIRECTIONS.map((d) => (
            <button
              key={d.value}
              type="button"
              role="radio"
              aria-checked={direction === d.value}
              className={direction === d.value ? "is-active" : ""}
              onClick={() => changeDirection(d.value)}
            >
              {d.label}
            </button>
          ))}
        </div>

        {loadError && <p className="empty">Couldn't load the timetable. Try refreshing.</p>}
        {!timetable && !loadError && <p className="empty">Loading timetable…</p>}

        {timetable && (
          <>
            <section>
              <h2 className="section-title">
                En route <span className="count">{running.length}</span>
              </h2>
              {running.length > 0 ? (
                running.map((t) => (
                  <LiveTripCard
                    key={t.key}
                    train={t}
                    selected={t.key === selected}
                    onSelect={setSelectedKey}
                  />
                ))
              ) : (
                <p className="empty">
                  No trains heading to {terminus} right now.
                  {upcoming[0] &&
                    ` Next one leaves ${stationName(upcoming[0].first.id)} at ${formatClock(upcoming[0].first.t)}${upcoming[0].tomorrow ? " tomorrow" : ""}.`}
                </p>
              )}
            </section>

            <section>
              <h2 className="section-title">Next departures</h2>
              {upcoming.length > 0 ? (
                upcoming.map((t) => <UpcomingTripCard key={t.key} trip={t} now={now.sec} />)
              ) : (
                <p className="empty">No more departures in the timetable.</p>
              )}
            </section>
          </>
        )}
      </aside>

      <button
        type="button"
        className="panel-toggle"
        onClick={() => setPanelOpen((o) => !o)}
        aria-expanded={panelOpen}
        aria-controls="trip-panel"
        aria-label={panelOpen ? "Hide trip list" : "Show trip list"}
      >
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
          <path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      <main className="main">
        <header className="header">
          <h1>
            <span aria-hidden="true">🚆</span> Kitchener Line
          </h1>
          <div className="clock">
            {formatClock(now.sec, true)} <span>ET</span>
          </div>
          {timetable && (
            <p className="data-note">
              Train positions are estimated from GO's {formatFeedMonth(timetable.source.to)} timetable,
              not live GPS.
            </p>
          )}
        </header>

        <LineMap trains={running} selectedKey={selected} onSelect={setSelectedKey} />
        <p className="map-hint">Swipe the map to see the whole line · tap a train for details</p>
      </main>
    </div>
  );
}
