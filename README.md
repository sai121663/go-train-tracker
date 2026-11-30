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

A GitHub Action (`.github/workflows/refresh-timetable.yml`) does this every Monday: it downloads
GO's GTFS feed, rebuilds `public/timetable.json` and commits it if anything changed, which
redeploys the site. Run it any time from the repo's **Actions** tab → *Refresh GO timetable* →
*Run workflow*.

To do it locally:

```
curl -fsSL -o gtfs.zip "https://assets.metrolinx.com/raw/upload/Documents/Metrolinx/Open%20Data/GO-GTFS.zip"
npm run build:timetable -- gtfs.zip
```

GTFS data © Metrolinx, used under the GO Transit GTFS Access and Use Agreement.

## Structure

- `src/logic/schedule.js`: station positions, Toronto time, which trains are running and where
- `src/components/LineMap.jsx`: the route map with stations, trains and the train detail card
- `src/components/TripCards.jsx`: en route and upcoming trip cards
- `scripts/build-timetable.mjs`: turns GO's GTFS zip into the slim timetable
