# Antabay: Data Sources and Credits

Draft for the About page. Items marked **[CONFIRM]** are things I could not see in your code, so check them before publishing. Items marked **[PLANNED]** are not in the app yet, so leave them out of the About page until they are.

---

## Part 1: Text for the About page

### What Antabay shows

Antabay is a flood estimation and awareness map for Cebu. It combines rain forecasts and area flood levels so people can see where conditions may be risky. It is an estimate, not an official warning. For official alerts, follow your local disaster risk reduction office (LDRRMO) and PAGASA.

### Rain data

- **Source:** weather forecast data from [Open-Meteo.com](https://open-meteo.com/).
- **What we use:** the forecast rainfall for each mapped area, for the current hour and the next 3 hours.
- **Rain levels on the map:** None, Light, Moderate, Heavy and Intense.
- **How often it updates:** the server fetches new data about every 10 minutes. Your browser checks for newer data about every 5 minutes while the Rain View layer is on.
- **How fresh is it:** each circle's popup shows how long ago the data was fetched ("Updated X minutes ago"). If the data is old, the map shows a warning.
- **Limits:** this is a forecast estimate, not a measured rainfall report and not a flood report. Local rainfall can differ from the forecast. When data is missing, the map shows no data. It never shows zero rain in that case.

Open-Meteo's weather data is offered under the CC BY 4.0 licence and requires attribution. The free service is meant for non-commercial use. **[CONFIRM]** Read their current terms before you go live, especially if the app ever becomes commercial.

### Flood data

- **What the flood layer shows:** a flood risk level for each mapped area: Low, Watch, Warning or Danger.
- **How the levels are worked out:** **[CONFIRM]** describe the real method here in one or two sentences (for example, from the rain forecast, from reported floods, or from fixed values you entered). I could not see this in the code, and I don't want to invent a method for your About page.
- **Where the area list comes from:** **[CONFIRM]** (your own list of areas, a barangay list, or another source).
- **Limits:** flood levels are estimates. They are not an official hazard map or a warning.

### Map and imagery

- **Base map:** © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, shown with [Leaflet](https://leafletjs.com/).
- **Satellite imagery [PLANNED]:** Esri World Imagery. Copy the exact attribution text from Esri's terms when you add it.
- **3D view [PLANNED]:** MapLibre GL JS (free, open source). Add the terrain and building data credits when you choose them.
- **Photorealistic 3D [PLANNED, optional]:** Google Photorealistic 3D Tiles through CesiumJS. Google requires its attribution to be shown on the map.

### Location

The "Locate me" button uses your browser's location only when you press it. Your position stays in your browser. It is not sent to our server and it is not saved.

### Built with

Laravel (PHP), React with TypeScript, Leaflet, Lucide icons, Supabase (PostgreSQL database), Render (hosting) and cron-job.org (scheduled data refresh).

---

## Part 2: Technical notes (do not put these on the About page)

### Data flow for rain

1. cron-job.org calls the app's cron endpoint on Render every 10 minutes.
2. The server fetches the forecast from Open-Meteo for each mapped area and saves it in Supabase (tables `weather_fetches` and `rain_hours`).
3. `GET /api/weather/rain-map` returns the current hour and the next 3 hours per area, with a status of `fresh`, `stale` or `no_data`.
4. The browser keeps the result in memory (and a short-lived copy in sessionStorage) and refreshes silently every 5 minutes while the layer is on.
5. The server caches the response for 60 seconds, and the cache is cleared after each successful fetch.

### Rules the app follows

- Missing data is `null`, never `0`.
- The rain layer only works while the map is inside the Philippines.
- The Render free server sleeps when idle, so the first request after a quiet period can take up to about a minute.

### Browser storage

- `antabay.map.layers`: which map layers are on, and whether multi-layer mode is on.
- `antabay.sidebar`: whether the sidebar is collapsed.
- sessionStorage: a short-lived copy of the last rain data (ignored after 30 minutes).
- No coordinates or personal data are stored.

### Still to fill in **[CONFIRM]**

- The real method and thresholds for the flood levels.
- The mm per hour thresholds for the five rain levels.
- Where the area list and its coordinates come from.
- Whether the AI assistant (and which model) should be listed under Built with.
- Open-Meteo's current terms and any API-key requirement.
