import { useEffect, useRef } from "react";
import { formatClock, stationName } from "../logic/schedule.js";
import TrainIcon from "./TrainIcon.jsx";

const fullName = (id) => `${stationName(id)} GO`;

export function LiveTripCard({ train, selected, onSelect }) {
  const ref = useRef(null);

  // When a train is picked on the map, bring its card into view
  useEffect(() => {
    if (selected) ref.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [selected]);

  return (
    <button
      ref={ref}
      type="button"
      className={`trip-card live-card${selected ? " is-selected" : ""}`}
      onClick={() => onSelect(selected ? null : train.key)}
      aria-pressed={selected}
    >
      <span className="trip-route">
        <TrainIcon /> {fullName(train.first.id)} → {fullName(train.last.id)}
      </span>

      <span className="trip-detail">
        Departed: <strong>{fullName(train.prev.id)}</strong>
      </span>
      <span className="trip-detail">
        Next: <strong>{fullName(train.next.id)}</strong>
      </span>
      <span className="trip-arrives">
        Arrives: <strong>{formatClock(train.next.t)}</strong>
      </span>

      <span className="badge badge-live">ACTIVE</span>

      <span className="trip-progress" aria-hidden="true">
        <span style={{ width: `${train.tripProgress * 100}%` }} />
      </span>
      <span className="trip-progress-label">
        {fullName(train.last.id)} arrival @ {formatClock(train.last.t)}
      </span>
    </button>
  );
}

export function UpcomingTripCard({ trip, now }) {
  const mins = Math.max(0, Math.ceil((trip.first.t - now) / 60));
  const hours = Math.floor(mins / 60);
  const urgency = mins < 10 ? "soon" : mins < 30 ? "near" : "later";

  return (
    <div className="trip-card upcoming-card">
      <div className="upcoming-info">
        <div className="trip-route">
          <TrainIcon /> {fullName(trip.first.id)} → {fullName(trip.last.id)}
        </div>
        <span className={`badge ${trip.tomorrow ? "badge-tomorrow" : "badge-scheduled"}`}>
          {trip.tomorrow ? "TOMORROW" : "SCHEDULED"}
        </span>
        <div className="upcoming-departs">Departs {formatClock(trip.first.t)}</div>
      </div>

      <div
        className={`countdown ${urgency}`}
        aria-label={mins < 60 ? `in ${mins} minutes` : `in more than ${hours} hour${hours > 1 ? "s" : ""}`}
      >
        <span className="countdown-value">{mins < 60 ? mins : `${hours}+`}</span>
        <span className="countdown-unit">{mins < 60 ? "MIN" : hours > 1 ? "HOURS" : "HOUR"}</span>
      </div>
    </div>
  );
}
