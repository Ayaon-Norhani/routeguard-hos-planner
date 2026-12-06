from django.test import TestCase
from api.services.hos_engine import simulate_hos_trip

class HoseEngineTests(TestCase):
    def setUp(self):
        self.curr = {"lat": 32.77, "lng": -96.79, "label": "Dallas, TX"}
        self.pick = {"lat": 35.46, "lng": -97.51, "label": "Oklahoma City, OK"}
        self.drop = {"lat": 41.87, "lng": -87.62, "label": "Chicago, IL"}

    def test_daily_log_sums_to_24_hours(self):
        leg1 = {"miles": 200.0, "duration_mins": 210, "coordinates": [[32.77, -96.79], [35.46, -97.51]]}
        leg2 = {"miles": 800.0, "duration_mins": 840, "coordinates": [[35.46, -97.51], [41.87, -87.62]]}
        result = simulate_hos_trip(self.curr, self.pick, self.drop, leg1, leg2, 10.0, enable_reverse_geocode=False)

        self.assertGreaterEqual(len(result["daily_logs"]), 2)
        for log in result["daily_logs"]:
            self.assertEqual(log["totals"]["total"], 24.0)
            self.assertLessEqual(log["totals"]["driving"], 11.0)

    def test_34_hour_restart_triggers_at_70_hours(self):
        leg1 = {"miles": 100.0, "duration_mins": 100, "coordinates": [[32.77, -96.79], [35.46, -97.51]]}
        leg2 = {"miles": 600.0, "duration_mins": 600, "coordinates": [[35.46, -97.51], [41.87, -87.62]]}
        result = simulate_hos_trip(self.curr, self.pick, self.drop, leg1, leg2, 65.0, enable_reverse_geocode=False)

        stop_titles = [s["title"] for s in result["stops"]]
        self.assertIn("34-Hour Cycle Restart", stop_titles)