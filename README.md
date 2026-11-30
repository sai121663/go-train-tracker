# Kitchener GO Tracker

Shows where Kitchener line GO trains are right now, and the next departures in each direction.
Live at https://kitchenerlinetracker.vercel.app/

Train positions are **estimated from GO Transit's published timetable** (GTFS), not live GPS.

## Running it

```
npm install
npm run dev
```

## Updating the timetable

1. Export GO's GTFS feed as JSON into `gtfs-raw/` (`trips.json`, `stop_times_kitchener.json`, `calendar_dates.json`).
2. Run `npm run build:timetable`. This writes `public/timetable.json`, which is all the app loads.

## Structure

- `src/logic/schedule.js`: station positions, Toronto time, which trains are running and where
- `src/components/LineMap.jsx`: the route map with stations, trains and the train detail card
- `src/components/TripCards.jsx`: en route and upcoming trip cards
- `scripts/build-timetable.mjs`: turns the raw GTFS export into the slim timetable
