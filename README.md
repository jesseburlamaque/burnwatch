# burnwatch

[![React](https://img.shields.io/badge/React-18.2.0-blue)](https://reactjs.org/)
[![Leaflet](https://img.shields.io/badge/Leaflet-1.9.4-brightgreen)](https://leafletjs.com/)
[![Turf.js](https://img.shields.io/badge/Turf.js-geospatial-yellow)](https://turfjs.org/)
[![Netlify](https://img.shields.io/badge/Deployed%20on-Netlify-orange)](https://www.netlify.com/)
[![NASA FIRMS](https://img.shields.io/badge/Data%20Source-NASA%20FIRMS-red)](https://firms.modaps.eosdis.nasa.gov/)
[![Lifecycle:experimental](https://img.shields.io/badge/lifecycle-experimental-orange.svg)](https://lifecycle.r-lib.org/articles/stages.html#experimental)


# 🔥 Burn Watch - FIRMS Fire Data Viewer
> This project is **experimental** and was developed for exploratory purposes only.

https://burn-watch.netlify.app

This project is an **interactive experiment** built with React and Leaflet for visualizing fire hotspots detected by **MODIS** and **VIIRS (S-NPP, NOAA-20, NOAA-21)** sensors, using data from the FIRMS (NASA) platform accessed via `API`.

The goal was to **explore the integration between `React`, `Leaflet`, and public satellite monitoring `APIs`**.

---

## Features

- Interactive polygon and rectangle drawing (Leaflet Geoman) to inspect fire hotspots in **any geographic region**
- Displays the most recent fire hotspots (last 5 days via NASA FIRMS NRT)
- Exact polygon filtering via Turf.js with bounding-box validation and per-region `localStorage` caching
- Lightweight color-coded vector dots (`CircleMarker`) for each sensor type (MODIS, VIIRS) unified in the map layer control
- Temporal filtering (`24h`, `48h`, `72h`, or `5 days`) and graceful handling of partial sensor failures

---
## Pipeline Architecture
**Interactive ROI Selection**
The user draws (or edits) a polygon or rectangle anywhere on the Leaflet map via `ROIDrawControl` (`@geoman-io/leaflet-geoman-free`). `geoUtils.js` normalizes coordinates and validates the bounding box span before querying the API.

**API Request**
Fetches CSV data from NASA FIRMS API for each sensor (`MODIS`, `VIIRS S-NPP`, `VIIRS NOAA-20`, `VIIRS NOAA-21`) using the ROI bounding box, with `AbortController` to cancel superseded requests and per-bbox caching in `localStorage`.

**CSV Parsing & Normalization**
`parseFirmsCsv` parses rows, validates headers, assigns the sensor label, and converts coordinates to numeric format.

**ROI Filtering**
Uses Turf.js (`@turf/boolean-point-in-polygon`) to keep only hotspots inside the drawn polygon.

**Mapping & Visualization**
Displays filtered fire points on a persistent Leaflet map, using color-coded `CircleMarker` dots per sensor.
- `<CircleMarker>` renders compact, translucent vector dots colored by `sensorColors[sensorName]` with `pmIgnore` so drawing tools do not alter fire markers
- A `<Popup>` shows additional data (brightness, date, time, satellite)

**Deployment**
Built with React and deployed via Netlify, using `.env` variables to protect the API key.

---

## Component Architecture

The frontend uses a **flat file structure** (no `components/hooks/utils` subfolders) to keep the codebase lightweight and maintainable. Each file has a single responsibility.

| File | Type | Responsibility | Inputs | Outputs |
|------|------|----------------|--------|---------|
| `App.js` | Container | Orchestrates the app. Holds `roi`, `timeFilter`, and `clearTrigger` state and keeps the map mounted with status/error banners and controls. | `useFireData(roi)` return | JSX layout |
| `ROIDrawControl.js` | Component | Integrates `@geoman-io/leaflet-geoman-free` for drawing, editing, dragging, and removing a single active ROI polygon or rectangle. | `onROIChange`, `clearTrigger` | `null` (Leaflet map control) |
| `useFireData.js` | Custom Hook | Validates the ROI, fetches FIRMS data for all 4 sensors in parallel with `AbortController`, caches results per bbox in `localStorage`, parses CSV, and filters by ROI. | `roi`, `REACT_APP_FIRMS_KEY` | `{ fireData, loading, error, sensorErrors }` |
| `geoUtils.js` | Pure Utils | Pure geospatial, CSV, and time functions: `normalizeGeoJSON`, `getBBox`, `validateROI`, `isInsideROI`, `parseFirmsCsv`, `filterByTime`. | GeoJSON / CSV / hotspot array | Normalized GeoJSON / bbox / filtered array |
| `mapConfig.js` | Config | Sensor color palette and sensor constant arrays. | — | `sensorColors`, `DEFAULT_SENSOR_COLOR`, `SENSOR_TYPES`, `FIRMS_SENSORS` |
| `SensorMarkers.js` | Component | Renders color-coded `CircleMarker` + `Popup` for a specific sensor (`pmIgnore`), applying `timeFilter` via `filterByTime`. | `data`, `sensorName`, `timeFilter` | `<LayerGroup>` of circle markers |
| `TimeFilter.js` | Component | Accessible `<fieldset>`/`<legend>` radio group for selecting `all`, `24h`, `48h`, or `72h` (keys `1`–`4`). | `timeFilter`, `setTimeFilter` | Styled radio inputs |
| `KeyboardBar.js` | Component | Omarchy-inspired bottom keybinding bar showing active modes and clickable keyboard shortcuts (`P`, `R`, `E`, `X`, `Esc`, `1`–`4`, `Tab`). | `activeMode`, `hasROI`, `onCommand` | Footer shortcut bar |
| `ErrorBoundary.js` | Component | React Error Boundary wrapping the app with a friendly recovery screen. | `children` | Rendered tree or fallback UI |

**How it works:** The map opens clean and ready for drawing anywhere in the world. When the user draws or edits a polygon/rectangle in `ROIDrawControl`, `App` updates `roi` and `useFireData(roi)` validates the area, checks the per-bbox cache in `localStorage`, fetches all 4 NASA FIRMS sensors in parallel (aborting any in-flight request if the ROI changes), and filters hotspots inside the exact polygon. `App` passes the results to `SensorMarkers` (one overlay per sensor inside `LayersControl`), which applies `timeFilter` before rendering.

**Possible Future Extensions**
- Add filtering by date or intensity
- Comparison between sensors
- Temporal analysis (animation of hotspots)
- Integration with historical FIRMS data

---

### About NRT Data

BurnWatch uses **NRT** (Near Real Time) data from NASA FIRMS. This choice was deliberate for the project's purpose: **testing a working integration between React and a public satellite API**.

**NRT vs SP:**
- **NRT** → available in **3-4 hours** after satellite overpass. Minimal processing: automated detection, quick geolocation, no human validation. This is the "draft" of the data.
- **SP** (Standard Processing) → available in **days/weeks**. Goes through orbital refinement, false positive elimination, and scientific validation. This is the "final product".

**Why NRT is less accurate:**
- No orbital refinement: position may vary by ~hundreds of meters
- More false positives: sun glint on metal surfaces, hot sand
- Algorithm uses approximate thresholds (adjusted in SP with ground data)

**Why we chose NRT:**
BurnWatch is an architecture experiment — not a scientific analysis or emergency response tool. NRT delivers **speed, REST API accessibility, and manageable volume** for a frontend. It is the right fuel for validating that React ↔ Leaflet ↔ FIRMS API work together.

**In practice:** the user sees fire hotspots detected within the last 48 hours, with a few hours of delay. Some points may be artifacts. For scientific use, use SP. For rapid prototyping, [NRT] (https://www.earthdata.nasa.gov/data/tools/firms/faq) is the right choice.

---

## How to run locally

### 1. Clone the repository

```bash
git clone https://github.com/jesseburlamaque/burnwatch
cd burnwatch
```

### 2. Install dependencies

```bash
npm install
```

### 3. Add your FIRMS API key

Create a `.env` file at the root of the project with the following content. You can obtain your free API key at: https://firms.modaps.eosdis.nasa.gov/api/

```bash
REACT_APP_FIRMS_KEY=your_api_key_here
```

### 4. Run the project locally

```bash
npm start
```

## Deploy (Netlify)

This app can be easily hosted on Netlify.  
Make sure to add the REACT_APP_FIRMS_KEY variable in the Site Settings > Environment Variables panel.

#### Sources
- FIRMS archive data - https://firms.modaps.eosdis.nasa.gov/download/
- What is FIRMS - https://www.earthdata.nasa.gov/faq/firms-faq

---

## Status do Projeto

| Status | Categoria | Item |
|--------|-----------|------|
| 🟩 Feito | Funcionalidade | Mapa Leaflet com React |
| 🟩 Feito | Funcionalidade | Integracao API FIRMS (MODIS, VIIRS S-NPP, NOAA-20, NOAA-21) |
| 🟩 Feito | Funcionalidade | Parse de CSV e normalizacao dos dados |
| 🟩 Feito | Funcionalidade | Filtro por ROI via Turf.js |
| 🟩 Feito | Funcionalidade | Desenho interativo de ROI (poligono/retangulo) em qualquer regiao |
| 🟩 Feito | Funcionalidade | Icones personalizados por tipo de sensor |
| 🟩 Feito | Funcionalidade | Filtro temporal (24h/48h/72h/todos) |
| 🟩 Feito | Funcionalidade | Camada base (OpenStreetMap) |
| 🟩 Feito | Funcionalidade | Popup Clicável com metadados do foco |
| 🟩 Feito | Funcionalidade | Legenda dos sensores |
| 🟩 Feito | Funcionalidade | Deploy no Netlify |
| 🟩 Feito | Correcao | URL do Stadia Satellite incorreta (`&api_key=` em vez de `?api_key=`) |
| 🟩 Feito | Correcao | `filterByTime` trata horario como UTC — FIRMS usa hora local |
| 🟩 Feito | Correcao | Console logs de debug esquecidos no codigo de producao |
| 🟩 Feito | Correcao | Camada "Regiao de Interesse" vazia no LayersControl |
| 🟩 Feito | Correcao | Falha de um sensor derruba todos os dados |
| 🟥 Pendente | Seguranca | Rotacionar chave API FIRMS e revogar chave antiga Stadia (expostas no git) |
| 🟩 Feito | Seguranca | Impedir versionamento do `.env` |
| 🟩 Feito | Teste | Testes unitarios: `isInsideROI`, `filterByTime`, parse CSV e cache por bbox |
| 🟥 Pendente | Teste | Testes de integracao: fluxo fetch → parse → filtro → mapa |
| 🟥 Pendente | Teste | Smoke tests: App renderiza sem crash, loading e error states |
| 🟩 Feito | Refatoracao | Componentizar App.js (387 linhas → 7 arquivos separados) |
| 🟩 Feito | Refatoracao | Adicionar Error Boundary |
| 🟩 Feito | Refatoracao | Adicionar PropTypes ou TypeScript (PropTypes) |
| 🟩 Feito | Refatoracao | Acessibilidade (ARIA labels, fieldset/legend, foco e navegacao por teclado) |
| 🟥 Pendente | Melhoria | Filtro por data ou intensidade (brightness) |
| 🟥 Pendente | Melhoria | Comparacao entre sensores |
| 🟥 Pendente | Melhoria | Animacao temporal dos focos |
| 🟥 Pendente | Melhoria | Dados historicos FIRMS |
| 🟩 Feito | Melhoria | Cache local para evitar requisicoes repetidas a API FIRMS |
| 🟩 Feito | Melhoria | Buscar apenas coordenadas da ROI ao inves de 'world' inteiro na API FIRMS |
| 🟩 Feito | Melhoria | Responsividade (media queries) |
