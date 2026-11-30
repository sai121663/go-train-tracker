import { useEffect, useRef } from "react";
import { formatClock, stationName } from "../logic/schedule.js";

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
      className={`card live-card${selected ? " is-selected" : ""}`}
      onClick={() => onSelect(selected ? null : train.key)}
      aria-pressed={selected}
    >
      <div className="card-route">
        {stationName(train.first.id)} → {stationName(train.last.id)}
      </div>

      <div className="live-next">
        <span className="label">Next stop</span>
        <span className="live-next-name">{stationName(train.next.id)}</span>
        <span className="live-next-time">{formatClock(train.next.t)}</span>
      </div>

      <div className="card-meta">
        Left {stationName(train.prev.id)} at {formatClock(train.prev.t)}
      </div>

      <div className="progress" aria-hidden="true">
        <div style={{ width: `${train.tripProgress * 100}%` }} />
      </div>
      <div className="card-meta progress-label">
        <span>{Math.round(train.tripProgress * 100)}% of trip</span>
        <span>
          Arrives {stationName(train.last.id)} {formatClock(train.last.t)}
        </span>
      </div>
    </button>
  );
}

export function UpcomingTripCard({ trip, now }) {
  const mins = Math.max(0, Math.ceil((trip.first.t - now) / 60));
  const urgency = mins < 10 ? "soon" : mins < 30 ? "near" : "later";
  const value = mins < 60 ? mins : `${Math.floor(mins / 60)}:${String(mins % 60).padStart(2, "0")}`;
  const unit = mins < 60 ? "min" : "hr";

  return (
    <div className="card upcoming-card">
      <div className="upcoming-info">
        <div className="card-route">
          {stationName(trip.first.id)} → {stationName(trip.last.id)}
        </div>
        <div className="card-meta">
          Departs {formatClock(trip.first.t)}
          {trip.tomorrow && <span className="tag">Tomorrow</span>}
        </div>
      </div>
      <div
        className={`countdown ${urgency}`}
        aria-label={mins < 60 ? `in ${mins} minutes` : `in ${value} hours`}
      >
        <span className="countdown-value">{value}</span>
        <span className="countdown-unit">{unit}</span>
      </div>
    </div>
  );
}
