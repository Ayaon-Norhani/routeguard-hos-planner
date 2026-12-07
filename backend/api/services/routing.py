import math
import time
from functools import lru_cache
import requests

HEADERS = {
    "User-Agent": "RouteGuardELD-HOSPlanner/1.0 (https://routeguard-hos-planner.vercel.app)",
    "Accept": "application/json",
}

_last_nominatim_call = 0.0


def _nominatim_get_json(url: str, params: dict, timeout: int = 12):
    global _last_nominatim_call
    elapsed = time.monotonic() - _last_nominatim_call
    if elapsed < 1.1:
        time.sleep(1.1 - elapsed)

    resp = requests.get(url, params=params, headers=HEADERS, timeout=timeout)
    _last_nominatim_call = time.monotonic()

    if not resp.text or not resp.text.strip().startswith(("{", "[")):
        raise ValueError(
            f"Nominatim geocoding temporarily rate-limited (HTTP {resp.status_code}). Please retry in a few seconds."
        )
    resp.raise_for_status()
    return resp.json()


@lru_cache(maxsize=256)
def _cached_geocode(normalized_query: str) -> dict:
    url = "https://nominatim.openstreetmap.org/search"
    params = {"q": normalized_query, "format": "json", "limit": 1, "addressdetails": 1}
    data = _nominatim_get_json(url, params=params, timeout=12)
    if not data:
        raise ValueError(f"Could not find location: '{normalized_query}'")

    item = data[0]
    addr = item.get("address", {})
    city = (
        addr.get("city")
        or addr.get("town")
        or addr.get("village")
        or addr.get("county")
        or normalized_query.split(",")[0]
    )
    state = addr.get("state", "")
    short_label = f"{city}, {state}" if state else city

    return {
        "lat": float(item["lat"]),
        "lng": float(item["lon"]),
        "label": short_label,
    }


def geocode_location(query: str) -> dict:
    return _cached_geocode(query.strip()).copy()


@lru_cache(maxsize=512)
def _cached_reverse(lat_round: float, lng_round: float) -> str:
    try:
        url = "https://nominatim.openstreetmap.org/reverse"
        params = {"lat": lat_round, "lon": lng_round, "format": "json", "zoom": 10}
        data = _nominatim_get_json(url, params=params, timeout=8)
        addr = data.get("address", {})
        city = (
            addr.get("city")
            or addr.get("town")
            or addr.get("village")
            or addr.get("county")
            or "Highway Rest Area"
        )
        state = addr.get("state", "")
        return f"{city}, {state}" if state else city
    except Exception:
        return f"Milepost ({lat_round:.2f}, {lng_round:.2f})"


def reverse_geocode(lat: float, lng: float) -> str:
    return _cached_reverse(round(lat, 2), round(lng, 2))


def get_route_leg(start: dict, end: dict) -> dict:
    coords_str = f"{start['lng']},{start['lat']};{end['lng']},{end['lat']}"
    url = f"https://router.project-osrm.org/route/v1/driving/{coords_str}"
    params = {"overview": "full", "geometries": "geojson"}

    try:
        resp = requests.get(url, params=params, headers=HEADERS, timeout=15)
        resp.raise_for_status()
        if not resp.text or not resp.text.strip().startswith("{"):
            raise ValueError("OSRM returned non-JSON response")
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
        a = math.sin(dlat / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlon / 2) ** 2
        miles = round(2 * R * math.asin(math.sqrt(a)) * 1.18, 1)
        duration_mins = int(round((miles / 55.0) * 60))
        return {
            "miles": miles,
            "duration_mins": duration_mins,
            "coordinates": [[start["lat"], start["lng"]], [end["lat"], end["lng"]]],
        }