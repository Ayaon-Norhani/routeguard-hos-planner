# RouteGuard ELD — FMCSA HOS Route Planner & Log Generator

Full-stack commercial trucking route planner and automated Electronic Logging Device (ELD) Record of Duty Status (RODS) generator built with **Django REST Framework** and **React + TypeScript**.

## Features
- **FMCSA 49 CFR § 395 Compliance:** Enforces the 11-hour driving limit, 14-hour driving window, mandatory 30-minute break after 8 cumulative driving hours, 10-hour daily reset, optional **7+3 Sleeper-Berth Split** (`§ 395.1(g)`), 70-hour/8-day rolling cycle limit, and 34-hour restart.
- **Automated Trip Assumptions:** Inserts 1-hour on-duty stops at Pickup and Dropoff and mandatory 30-minute fueling stops every 1,000 miles.
- **Interactive Route Map:** Displays driving polyline and color-coded markers for Start, Pickup, Dropoff, Fueling, 30-Min Breaks, and Rest Resets using OpenStreetMap & OSRM.
- **24-Hour DOT Log Sheets:** Dynamically draws SVG step-lines across all four duty statuses, calculates exact 24.00-hour totals, logs city/state remarks at every status change, computes the 70-Hour/8-Day Recap, and exports monochrome DOT paper logs to PDF.
