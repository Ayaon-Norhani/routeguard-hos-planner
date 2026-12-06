import math
import requests

HEADERS = {"User-Agent": "RouteGuard-HOS-Planner/1.0"}

def geocode_location(query: str) -> dict:
    url = "https://nominatim.openstreetmap.org/search"
    params = {"q": query, "format": "json", "limit": 1, "addressdetails": 1}
    resp = requests.get(url, params=params, headers=HEADERS, timeout=10)
    resp.raise_for_status()
    data = resp.json()
    if not data:
        raise ValueError(f"Could not find location: '{query}'")

    item = data[0]
    addr = item.get("address", {})
    city = addr.get("city") or addr.get("town") or addr.get("village") or addr.get("county") or query.split(",")[0]
    state = addr.get("state", "")
    short_label = f"{city}, {state}" if state else city

    return {
        "lat": float(item["lat"]),
        "lng": float(item["lon"]),
        "label": short_label,
    }

def reverse_geocode(lat: float, lng: float) -> str:
    try:
        url = "https://nominatim.openstreetmap.org/reverse"
        params = {"lat": lat, "lon": lng, "format": "json", "zoom": 10}
        resp = requests.get(url, params=params, headers=HEADERS, timeout=5)
        resp.raise_for_status()
        addr = resp.json().get("address", {})
        city = addr.get("city") or addr.get("town") or addr.get("village") or addr.get("county") or "Highway Rest Area"
        state = addr.get("state", "")
        return f"{city}, {state}" if state else city
    except Exception:
        return f"Milepost ({lat:.2f}, {lng:.2f})"

def get_route_leg(start: dict, end: dict) -> dict:
    coords_str = f"{start['lng']},{start['lat']};{end['lng']},{end['lat']}"
    url = f"https://router.project-osrm.org/route/v1/driving/{coords_str}"
    params = {"overview": "full", "geometries": "geojson"}

    try:
        resp = requests.get(url, params=params, headers=HEADERS, timeout=12)
        resp.raise_for_status()
        data = resp.json()
        if data.get("code") != "Ok" or not data.get("routes"):
            raise ValueError("OSRM returned no route")

        route = data["routes"][0]
        miles = route["distance"] * 0.000621371
        duration_mins = max(int(round(route["duration"] / 60)), int(round((miles / 58.0) * 60)))
        geometry = route["geometry"]["coordinates"]

        return {
            "miles": round(miles, 1),
            "duration_mins": duration_mins,
            "coordinates": [[c[1], c[0]] for c in geometry],
        }
    except Exception:
        R = 3958.8
        lat1, lon1 = math.radians(start["lat"]), math.radians(start["lng"])
        lat2, lon2 = math.radians(end["lat"]), math.radians(end["lng"])
        dlat, dlon = lat2 - lat1, lon2 - lon1
        a = math.sin(dlat / 2)**2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlon / 2)**2
        miles = round(2 * R * math.asin(math.sqrt(a)) * 1.18, 1)
        duration_mins = int(round((miles / 55.0) * 60))
        return {
            "miles": miles,
            "duration_mins": duration_mins,
            "coordinates": [[start["lat"], start["lng"]], [end["lat"], end["lng"]]],
        }