# RouteGuard ELD — FMCSA HOS Route Planner & Log Generator

Full-stack commercial trucking route planner and automated Electronic Logging Device (ELD) Record of Duty Status (RODS) generator built with **Django REST Framework** and **React + TypeScript**. Enter trip origins, destinations, and current cycle hours to generate a compliant driving schedule, interactive route map, and printable 24-hour U.S. DOT daily log sheets.

- **Live Demo:** https://routeguard-hos-planner.vercel.app/
- **Backend API:** https://routeguard-eld-api.onrender.com

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS, Leaflet (`react-leaflet`), Axios, Lucide Icons |
| **Backend** | Python 3, Django, Django REST Framework, Django CORS Headers |
| **HOS Engine** | Pure Python FMCSA 49 CFR § 395 simulation engine (independently unit-tested) |
| **Routing** | OSRM driving profile + Nominatim geocoding (with offline city gazetteer + Haversine fallback) |
| **Database** | SQLite (zero-config trip persistence & history) |
| **Deployment** | Vercel (Frontend), Render (`render.yaml` Blueprint for Backend) |

## Architecture

```text
routeguard-hos-planner/
├── backend/
│   ├── config/                 # Django settings, root URLs, WSGI entrypoint
│   └── api/
│       ├── services/
│       │   ├── hos_engine.py   # FMCSA 49 CFR § 395 simulation, 7+3 sleeper split, 24h log splitting
│       │   └── routing.py      # Geocoding + OSRM driving distance/polyline + offline fallback
│       ├── models.py           # Trip ORM model storing inputs & computed JSON schedule
│       ├── serializers.py      # DRF input validation & output serialization
│       ├── views.py            # GET/POST /api/trips/ endpoints
│       └── tests.py            # Automated unit & API test suite
├── frontend/
│   └── src/
│       ├── components/
│       │   ├── RouteMap.tsx    # Interactive Leaflet map with custom color-coded stop markers
│       │   └── EldLogSheet.tsx # 24-hour SVG DOT grid, remarks, 70h/8d recap & print CSS
│       └── App.tsx             # Workspace dashboard, trip planner, HOS gauge & recent trips
└── render.yaml                 # Infrastructure-as-code deployment config for Render