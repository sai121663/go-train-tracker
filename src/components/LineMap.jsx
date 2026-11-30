import { useEffect, useRef, useState } from "react";
import mapImage from "../assets/Kitchener-Line.png";
import { STATIONS, formatClock, stationName } from "../logic/schedule.js";

export default function LineMap({ trains, selectedKey, onSelect }) {
  const [hoveredKey, setHoveredKey] = useState(null);
  const scrollRef = useRef(null);

  const focus = trains.find((t) => t.key === (hoveredKey ?? selectedKey));
  const nextStopId = (focus ?? trains[0])?.next.id;

  // On narrow screens the map scrolls sideways: bring the followed train into view
  // when the selection changes (not on every tick, so manual swiping isn't fought).
  const follow = trains.find((t) => t.key === selectedKey) ?? trains[0];
  const followKey = follow?.key;
  const followX = follow?.x;
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || followX == null || el.scrollWidth <= el.clientWidth) return;
    el.scrollTo({ left: (followX / 100) * el.scrollWidth - el.clientWidth / 2, behavior: "smooth" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [followKey]);

  return (
    <div className="map-scroll" ref={scrollRef}>
      <div className="map">
        <img
          src={mapImage}
          alt="Kitchener line route map from Union Station to Kitchener"
          draggable={false}
        />

        {STATIONS.map((s) => (
          <span
            key={s.id}
            className={`station-dot${s.id === nextStopId ? " is-next" : ""}`}
            style={{ left: `${s.x}%`, top: `${s.y}%` }}
            title={s.name}
          />
        ))}

        {trains.map((t) => (
          <button
            key={t.key}
            type="button"
            className={`train${t.key === selectedKey ? " is-selected" : ""}`}
            style={{ left: `${t.x}%`, top: `${t.y}%` }}
            onMouseEnter={() => setHoveredKey(t.key)}
            onMouseLeave={() => setHoveredKey(null)}
            onClick={() => onSelect(t.key === selectedKey ? null : t.key)}
            aria-pressed={t.key === selectedKey}
            aria-label={`Train to ${stationName(t.last.id)}, next stop ${stationName(t.next.id)}`}
          >
            <span aria-hidden="true">🚆</span>
          </button>
        ))}

        {focus && (
          <TrainTooltip
            train={focus}
            pinned={focus.key === selectedKey}
            onClose={() => onSelect(null)}
          />
        )}
      </div>
    </div>
  );
}

function TrainTooltip({ train, pinned, onClose }) {
  // Keep the card inside the map: open towards the side with more room
  const horizontal = train.x > 60 ? "to-left" : "to-right";
  const vertical = train.y > 45 ? "above" : "below";

  return (
    <div
      className={`tooltip ${horizontal} ${vertical}`}
      style={{ left: `${train.x}%`, top: `${train.y}%` }}
      role="status"
    >
      <div className="tooltip-title">
        <span>
          🚆 {stationName(train.first.id)} GO → {stationName(train.last.id)} GO
        </span>
        {pinned && (
          <button type="button" className="tooltip-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        )}
      </div>
      <div className="tooltip-row">
        <span className="tooltip-label">Previous:</span> {stationName(train.prev.id)} GO
      </div>
      <div className="tooltip-row">
        <span className="tooltip-label">Next:</span> {stationName(train.next.id)} GO
      </div>
      <div className="tooltip-row">
        <span className="tooltip-label">Arrives:</span> {formatClock(train.next.t)}
      </div>
      <div className="tooltip-row">
        <strong>{Math.round(train.tripProgress * 100)}%</strong> complete
      </div>
    </div>
  );
}
