from datetime import datetime, timedelta
from .routing import reverse_geocode

STATUS_OFF_DUTY = "OFF_DUTY"
STATUS_SLEEPER = "SLEEPER_BERTH"
STATUS_DRIVING = "DRIVING"
STATUS_ON_DUTY = "ON_DUTY"

def interpolate_coord(coords: list, fraction: float) -> list:
    if not coords:
        return [0.0, 0.0]
    fraction = max(0.0, min(1.0, fraction))
    idx = int(fraction * (len(coords) - 1))
    return coords[idx]

def simulate_hos_trip(
    current_loc: dict,
    pickup_loc: dict,
    dropoff_loc: dict,
    leg1: dict,
    leg2: dict,
    current_cycle_used_hrs: float,
    rest_strategy: str = "STANDARD_10",
    enable_reverse_geocode: bool = True,
) -> dict:
    start_dt = datetime.now().replace(hour=6, minute=0, second=0, microsecond=0)
    current_time = start_dt

    driving_since_reset = 0       # Max 660 (11 hrs)
    window_elapsed = 0            # Max 840 (14 hrs)
    driving_since_break = 0       # Max 480 (8 hrs)
    cycle_used_mins = int(round(current_cycle_used_hrs * 60))  # Max 4200 (70 hrs)
    miles_since_fuel = 0.0
    split_phase = 0               # For SPLIT_7_3: 0 = next break is 3h off-duty, 1 = next is 7h sleeper

    events = []
    map_stops = []

    def resolve_loc(coord: list, fallback: str) -> str:
        if not enable_reverse_geocode:
            return fallback
        return reverse_geocode(coord[0], coord[1])

    def add_block(status: str, mins: int, location_label: str, remark: str, miles: float = 0.0):
        nonlocal current_time, driving_since_reset, window_elapsed, driving_since_break, cycle_used_mins, split_phase
        if mins <= 0:
            return
        end_time = current_time + timedelta(minutes=mins)
        events.append({
            "status": status,
            "start": current_time,
            "end": end_time,
            "mins": mins,
            "location": location_label,
            "remark": remark,
            "miles": miles,
        })
        current_time = end_time

        if status == STATUS_DRIVING:
            driving_since_reset += mins
            window_elapsed += mins
            driving_since_break += mins
            cycle_used_mins += mins
        elif status == STATUS_ON_DUTY:
            window_elapsed += mins
            cycle_used_mins += mins
            if mins >= 30:
                driving_since_break = 0
        elif status in (STATUS_OFF_DUTY, STATUS_SLEEPER):
            if mins >= 2040:  # 34-hour restart
                cycle_used_mins = 0
                driving_since_reset = 0
                window_elapsed = 0
                driving_since_break = 0
                split_phase = 0
            elif mins >= 600:  # 10-hour full reset
                driving_since_reset = 0
                window_elapsed = 0
                driving_since_break = 0
                split_phase = 0
            elif rest_strategy == "SPLIT_7_3" and status == STATUS_SLEEPER and mins >= 420 and split_phase == 1:
                driving_since_reset = max(0, driving_since_reset - 300)
                window_elapsed = max(0, window_elapsed - 420)
                driving_since_break = 0
                split_phase = 0
            elif rest_strategy == "SPLIT_7_3" and mins >= 180 and split_phase == 0:
                driving_since_break = 0
                split_phase = 1
            elif mins >= 30:
                window_elapsed += mins
                driving_since_break = 0
            else:
                window_elapsed += mins

    # Midnight to 06:00 AM initial Off-Duty
    midnight_start = start_dt.replace(hour=0, minute=0)
    events.append({
        "status": STATUS_OFF_DUTY,
        "start": midnight_start,
        "end": start_dt,
        "mins": 360,
        "location": current_loc["label"],
        "remark": f"Off Duty at {current_loc['label']}",
        "miles": 0.0,
    })

    # 15-minute Pre-trip inspection
    add_block(STATUS_ON_DUTY, 15, current_loc["label"], f"Pre-trip inspection - {current_loc['label']}")
    map_stops.append({
        "type": "START",
        "title": "Start Location",
        "location": current_loc["label"],
        "coords": [current_loc["lat"], current_loc["lng"]],
        "time": start_dt.strftime("%b %d, %I:%M %p"),
        "details": "Trip start & 15-min pre-trip inspection",
    })

    def drive_segment(leg: dict, from_loc: dict, leg_name: str):
        nonlocal miles_since_fuel
        rem_mins = leg["duration_mins"]
        total_mins = max(1, leg["duration_mins"])
        total_miles = leg["miles"]
        miles_per_min = total_miles / total_mins
        elapsed_leg_mins = 0

        while rem_mins > 0:
            if cycle_used_mins >= 4200:
                coord = interpolate_coord(leg["coordinates"], elapsed_leg_mins / total_mins)
                loc_name = resolve_loc(coord, "En Route Rest Stop")
                map_stops.append({
                    "type": "REST",
                    "title": "34-Hour Cycle Restart",
                    "location": loc_name,
                    "coords": coord,
                    "time": current_time.strftime("%b %d, %I:%M %p"),
                    "details": "70-hr/8-day limit reached. 34-hr off-duty restart.",
                })
                add_block(STATUS_SLEEPER, 2040, loc_name, f"34-hr Restart - {loc_name}")
                continue

            if driving_since_reset >= 660 or window_elapsed >= 840:
                coord = interpolate_coord(leg["coordinates"], elapsed_leg_mins / total_mins)
                loc_name = resolve_loc(coord, "En Route Sleeper Stop")
                if rest_strategy == "SPLIT_7_3" and split_phase == 1:
                    map_stops.append({
                        "type": "REST",
                        "title": "7-Hour Sleeper Split",
                        "location": loc_name,
                        "coords": coord,
                        "time": current_time.strftime("%b %d, %I:%M %p"),
                        "details": "7-hr sleeper berth completing 7+3 split rest (§395.1(g)).",
                    })
                    add_block(STATUS_SLEEPER, 420, loc_name, f"7-hr Sleeper Split - {loc_name}")
                else:
                    map_stops.append({
                        "type": "REST",
                        "title": "10-Hour Rest Reset",
                        "location": loc_name,
                        "coords": coord,
                        "time": current_time.strftime("%b %d, %I:%M %p"),
                        "details": "Mandatory 10-hr sleeper berth reset (11-hr/14-hr limit).",
                    })
                    add_block(STATUS_SLEEPER, 600, loc_name, f"10-hr Sleeper Reset - {loc_name}")
                continue

            if driving_since_break >= 480:
                coord = interpolate_coord(leg["coordinates"], elapsed_leg_mins / total_mins)
                loc_name = resolve_loc(coord, "En Route Rest Area")
                if rest_strategy == "SPLIT_7_3" and split_phase == 0:
                    map_stops.append({
                        "type": "BREAK",
                        "title": "3-Hour Split Break",
                        "location": loc_name,
                        "coords": coord,
                        "time": current_time.strftime("%b %d, %I:%M %p"),
                        "details": "3-hr off-duty break (first leg of 7+3 sleeper split).",
                    })
                    add_block(STATUS_OFF_DUTY, 180, loc_name, f"3-hr Split Off-Duty - {loc_name}")
                else:
                    map_stops.append({
                        "type": "BREAK",
                        "title": "30-Minute Rest Break",
                        "location": loc_name,
                        "coords": coord,
                        "time": current_time.strftime("%b %d, %I:%M %p"),
                        "details": "Mandatory 30-min break after 8 hrs cumulative driving.",
                    })
                    add_block(STATUS_OFF_DUTY, 30, loc_name, f"30-min Rest Break - {loc_name}")
                continue

            if miles_since_fuel >= 1000.0:
                coord = interpolate_coord(leg["coordinates"], elapsed_leg_mins / total_mins)
                loc_name = resolve_loc(coord, "Truck Stop Fueling")
                map_stops.append({
                    "type": "FUEL",
                    "title": "Fueling Stop (1,000 mi)",
                    "location": loc_name,
                    "coords": coord,
                    "time": current_time.strftime("%b %d, %I:%M %p"),
                    "details": "30-min fueling & safety check (satisfies 30-min break).",
                })
                add_block(STATUS_ON_DUTY, 30, loc_name, f"Fuel Stop - {loc_name}")
                miles_since_fuel = 0.0
                continue

            mins_until_1000_miles = (
                max(1, int((1000.0 - miles_since_fuel) / miles_per_min))
                if miles_per_min > 0 else rem_mins
            )
            chunk_mins = max(1, min(
                rem_mins,
                660 - driving_since_reset,
                840 - window_elapsed,
                480 - driving_since_break,
                4200 - cycle_used_mins,
                mins_until_1000_miles,
            ))
            chunk_miles = chunk_mins * miles_per_min
            start_coord = interpolate_coord(leg["coordinates"], elapsed_leg_mins / total_mins)
            loc_label = from_loc["label"] if elapsed_leg_mins == 0 else resolve_loc(start_coord, from_loc["label"])

            add_block(STATUS_DRIVING, chunk_mins, loc_label, f"Driving ({leg_name})", miles=chunk_miles)
            rem_mins -= chunk_mins
            elapsed_leg_mins += chunk_mins
            miles_since_fuel += chunk_miles

    drive_segment(leg1, current_loc, "To Pickup")

    map_stops.append({
        "type": "PICKUP",
        "title": "Pickup Location",
        "location": pickup_loc["label"],
        "coords": [pickup_loc["lat"], pickup_loc["lng"]],
        "time": current_time.strftime("%b %d, %I:%M %p"),
        "details": "1-hour loading & shipping paperwork (On Duty)",
    })
    add_block(STATUS_ON_DUTY, 60, pickup_loc["label"], f"Loading / Pickup - {pickup_loc['label']}")

    drive_segment(leg2, pickup_loc, "To Dropoff")

    map_stops.append({
        "type": "DROPOFF",
        "title": "Dropoff Location",
        "location": dropoff_loc["label"],
        "coords": [dropoff_loc["lat"], dropoff_loc["lng"]],
        "time": current_time.strftime("%b %d, %I:%M %p"),
        "details": "1-hour unloading & post-trip inspection (On Duty)",
    })
    add_block(STATUS_ON_DUTY, 60, dropoff_loc["label"], f"Unloading / Dropoff - {dropoff_loc['label']}")

    next_midnight = (current_time + timedelta(days=1)).replace(hour=0, minute=0, second=0, microsecond=0)
    rem_day_mins = int((next_midnight - current_time).total_seconds() // 60)
    if 0 < rem_day_mins < 1440:
        add_block(STATUS_OFF_DUTY, rem_day_mins, dropoff_loc["label"], f"Off Duty - {dropoff_loc['label']}")

    daily_logs = split_events_by_day(events, current_loc["label"], dropoff_loc["label"], current_cycle_used_hrs)

    return {
        "summary": {
            "total_miles": round(leg1["miles"] + leg2["miles"], 1),
            "total_driving_hrs": round((leg1["duration_mins"] + leg2["duration_mins"]) / 60.0, 2),
            "total_days": len(daily_logs),
            "remaining_cycle_hrs": round(max(0.0, (4200 - cycle_used_mins) / 60.0), 2),
            "rest_strategy": rest_strategy,
        },
        "route_coordinates": leg1["coordinates"] + leg2["coordinates"],
        "stops": map_stops,
        "daily_logs": daily_logs,
    }

def split_events_by_day(events: list, origin_label: str, dest_label: str, initial_cycle_hrs: float) -> list:
    days_map = {}

    for ev in events:
        curr = ev["start"]
        end = ev["end"]
        total_ev_mins = max(1, ev["mins"])
        while curr < end:
            day_key = curr.strftime("%Y-%m-%d")
            day_midnight = (curr + timedelta(days=1)).replace(hour=0, minute=0, second=0, microsecond=0)
            seg_end = min(end, day_midnight)
            seg_mins = int((seg_end - curr).total_seconds() // 60)

            if seg_mins > 0:
                start_min_of_day = curr.hour * 60 + curr.minute
                end_min_of_day = start_min_of_day + seg_mins
                seg_miles = ev["miles"] * (seg_mins / total_ev_mins)

                days_map.setdefault(day_key, []).append({
                    "status": ev["status"],
                    "start_min": start_min_of_day,
                    "end_min": end_min_of_day,
                    "mins": seg_mins,
                    "location": ev["location"],
                    "remark": ev["remark"],
                    "miles": seg_miles,
                })
            curr = seg_end

    logs = []
    rolling_cycle = initial_cycle_hrs

    for idx, (day_key, segs) in enumerate(sorted(days_map.items()), start=1):
        totals_mins = {
            STATUS_OFF_DUTY: 0,
            STATUS_SLEEPER: 0,
            STATUS_DRIVING: 0,
            STATUS_ON_DUTY: 0,
        }
        total_miles = 0.0
        remarks = []
        last_status = None

        for s in segs:
            totals_mins[s["status"]] += s["mins"]
            total_miles += s["miles"]
            if s["status"] != last_status:
                hr = s["start_min"] // 60
                mn = s["start_min"] % 60
                remarks.append({
                    "time": f"{hr:02d}:{mn:02d}",
                    "minute": s["start_min"],
                    "location": s["location"],
                    "note": s["remark"],
                })
                last_status = s["status"]

        on_duty_today = round((totals_mins[STATUS_DRIVING] + totals_mins[STATUS_ON_DUTY]) / 60.0, 2)
        rolling_cycle = round(rolling_cycle + on_duty_today, 2)
        dt_obj = datetime.strptime(day_key, "%Y-%m-%d")

        logs.append({
            "day_number": idx,
            "date": dt_obj.strftime("%m/%d/%Y"),
            "month": dt_obj.strftime("%m"),
            "day": dt_obj.strftime("%d"),
            "year": dt_obj.strftime("%Y"),
            "from_location": origin_label,
            "to_location": dest_label,
            "total_miles": round(total_miles, 1),
            "segments": segs,
            "remarks": remarks,
            "totals": {
                "off_duty": round(totals_mins[STATUS_OFF_DUTY] / 60.0, 2),
                "sleeper_berth": round(totals_mins[STATUS_SLEEPER] / 60.0, 2),
                "driving": round(totals_mins[STATUS_DRIVING] / 60.0, 2),
                "on_duty": round(totals_mins[STATUS_ON_DUTY] / 60.0, 2),
                "total": round(sum(totals_mins.values()) / 60.0, 2),
            },
            "recap": {
                "on_duty_today": on_duty_today,
                "cycle_used_total": min(70.0, rolling_cycle),
                "available_tomorrow": round(max(0.0, 70.0 - rolling_cycle), 2),
            },
        })

    return logs