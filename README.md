# Airwatch — Cloud Air Quality Monitor

A self-contained mini-project demonstrating a cloud-style air-quality data pipeline. It runs with Node.js and has no package installs or external services required.

## Run it

1. Install Node.js 18 or newer.
2. Open a terminal in this folder.
3. Run `node server.js`.
4. Open [http://localhost:3000](http://localhost:3000).

The first launch seeds two hours of sample data. The simulator appends a new PM2.5, PM10, temperature, and humidity reading every 10 seconds. Data persists in `data/readings.json` across restarts. Use the dashboard to set alert thresholds and export readings as CSV.

To use a different port, set the `PORT` environment variable before running the server.

## API

- `GET /api/health` — service health
- `GET /api/summary` — latest values, recent averages, alert status, thresholds
- `GET /api/readings?limit=120` — recent readings
- `POST /api/thresholds` — JSON `{ "pm25": 35, "pm10": 80 }`
- `POST /api/readings` — JSON `{ "pm25": 18, "pm10": 42, "temperature": 26, "humidity": 54 }` to add a manual reading

## Project architecture

The browser dashboard polls a small HTTP API. The API stores readings in a local JSON file, while a background simulator acts as the sensor source. This makes the project easy to demonstrate without hardware. For a real cloud deployment, the API can be hosted on a cloud VM or app service, and `data/readings.json` can be replaced with a managed database. A sensor such as a particulate-matter module can later send readings to the same `POST /api/readings` endpoint.

## Demo flow

1. Open the dashboard and point out the latest readings, two-hour chart, and recent activity.
2. Lower PM2.5 threshold to `10` to trigger the alert state, then raise it again.
3. Submit a sensor sample with `POST /api/readings` (or use the browser console) and watch the dashboard update.
4. Export the data as CSV.

The built-in simulator is for demonstrating the app workflow; it is not a source of real-world air-quality or health guidance.

