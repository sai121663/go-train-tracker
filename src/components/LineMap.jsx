import { useEffect, useRef, useState } from "react";
import mapImage from "../assets/Kitchener-Line.svg";
import { STATIONS, formatClock, stationName } from "../logic/schedule.js";
import TrainIcon from "./TrainIcon.jsx";

// Below this width the map is too small to read, so it starts fitted to the
// screen and can be tapped to zoom into a sideways-scrolling view
const SMALL_SCREEN = "(max-width: 851px)";
const isSmallScreen = () => window.matchMedia(SMALL_SCREEN).matches;

export default function LineMap({ trains, selectedKey, onSelect }) {
  const [hoveredKey, setHoveredKey] = useState(null);
  const [zoomed, setZoomed] = useState(false);
  const scrollRef = useRef(null);

  const focus = trains.find((t) => t.key === (hoveredKey ?? selectedKey));
  const nextStopId = (focus ?? trains[0])?.next.id;

  // When zoomed in on a phone, bring the followed train into view when zooming in or
  // when the selection changes (not on every tick, so manual swiping isn't fought).
  const follow = trains.find((t) => t.key === selectedKey) ?? trains[0];
  const followKey = follow?.key;
  const followX = follow?.x;
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || followX == null || el.scrollWidth <= el.clientWidth) return;
    el.scrollTo({ left: (followX / 100) * el.scrollWidth - el.clientWidth / 2 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [followKey, zoomed]);

  function toggleZoom() {
    if (isSmallScreen()) setZoomed((z) => !z);
  }

  function selectTrain(key) {
    onSelect(key === selectedKey ? null : key);
    // Tapping a train on the fitted map zooms in on it
    if (key !== selectedKey && isSmallScreen()) setZoomed(true);
  }

  return (
    <>
      <div className={`map-scroll${zoomed ? " is-zoomed" : ""}`} ref={scrollRef}>
        <div className="map" onClick={toggleZoom}>
          <img
            className="map-image"
            src={mapImage}
            alt="Kitchener line route map from Union Station to Stratford"
            draggable={false}
          />

          {STATIONS.map((s) => (
            <span
              key={s.id}
              className={`station-dot${s.major ? " is-major" : ""}${s.id === nextStopId ? " is-next" : ""}`}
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
              onClick={(e) => {
                e.stopPropagation();
                selectTrain(t.key);
              }}
              aria-pressed={t.key === selectedKey}
              aria-label={`Train to ${stationName(t.last.id)}, next stop ${stationName(t.next.id)}`}
            >
              <TrainIcon />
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
      <button type="button" className="map-hint" onClick={() => setZoomed((z) => !z)}>
        {zoomed ? "Swipe to see more · tap the map to see the whole line" : "Tap the map to zoom in"}
      </button>
    </>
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
          <TrainIcon /> {stationName(train.first.id)} GO → {stationName(train.last.id)} GO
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
