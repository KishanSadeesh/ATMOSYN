import unittest
import os
import sys

# Ensure backend root is on sys.path
backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

from fastapi.testclient import TestClient
from app.main import app
from app.services.aqi_service import calculate_indian_naqi, get_indian_aqi_category, get_meter_band

class TestModule1(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)

    def test_indian_naqi_calculation_logic(self):
        # Good band
        aqi_good, dom = calculate_indian_naqi({"pm25": 15.0, "pm10": 25.0})
        self.assertLessEqual(aqi_good, 50)
        self.assertEqual(get_indian_aqi_category(aqi_good), "Good")
        self.assertEqual(get_meter_band(aqi_good), "Low")

        # Moderate band
        aqi_mod, dom = calculate_indian_naqi({"pm25": 75.0, "pm10": 150.0})
        self.assertTrue(101 <= aqi_mod <= 200)
        self.assertEqual(get_indian_aqi_category(aqi_mod), "Moderate")
        self.assertEqual(get_meter_band(aqi_mod), "Moderate")

        # High band
        aqi_high, dom = calculate_indian_naqi({"pm25": 280.0, "pm10": 450.0})
        self.assertGreaterEqual(aqi_high, 201)
        self.assertEqual(get_meter_band(aqi_high), "High")

    def test_location_resolve_query(self):
        response = self.client.get("/api/location/resolve?query=Coimbatore")
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(data["name"], "Coimbatore")
        self.assertEqual(data["resolved_from"], "query")
        self.assertIn("latitude", data)
        self.assertIn("longitude", data)

    def test_location_resolve_coordinates(self):
        response = self.client.get("/api/location/resolve?lat=11.0168&lon=76.9558")
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(data["resolved_from"], "coordinates")
        self.assertAlmostEqual(data["latitude"], 11.0168, delta=0.05)

    def test_location_resolve_errors(self):
        res_empty = self.client.get("/api/location/resolve")
        self.assertEqual(res_empty.status_code, 400)

        res_none = self.client.get("/api/location/resolve?query=XYZ987UnknownCityName123")
        self.assertEqual(res_none.status_code, 404)

        res_bad_coords = self.client.get("/api/location/resolve?lat=999&lon=999")
        self.assertEqual(res_bad_coords.status_code, 400)

    def test_air_quality_current(self):
        response = self.client.get("/api/air-quality/current?lat=11.0168&lon=76.9558&city=Coimbatore")
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertIsInstance(data["aqi"], int)
        self.assertEqual(data["standard"], "Indian NAQI")
        self.assertIn(data["category"], ["Good", "Satisfactory", "Moderate", "Poor", "Very Poor", "Severe"])
        self.assertIn(data["band"], ["Low", "Moderate", "High"])
        self.assertIn(data["kind"], ["measured", "forecast"])
        self.assertIn("pollutants", data)

    def test_air_quality_hourly(self):
        response = self.client.get("/api/air-quality/hourly?lat=11.0168&lon=76.9558&location_name=Coimbatore")
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(data["standard"], "Indian NAQI")
        self.assertEqual(data["kind"], "forecast")
        self.assertEqual(len(data["hours"]), 24)
        
        first = data["hours"][0]
        self.assertIn("time", first)
        self.assertIn("aqi", first)
        self.assertEqual(first["kind"], "forecast")
        self.assertEqual(first["standard"], "Indian NAQI")
        self.assertIn(first["band"], ["Low", "Moderate", "High"])

    def test_weather_current(self):
        response = self.client.get("/api/weather/current?lat=11.0168&lon=76.9558&location_name=Coimbatore")
        self.assertEqual(response.status_code, 200)
        data = response.json()
        curr = data["current"]
        self.assertIn("temperature_c", curr)
        self.assertIn("humidity_percent", curr)
        self.assertIn("wind_speed_kmh", curr)
        self.assertIn("condition", curr)
        self.assertEqual(curr["kind"], "measured")
        self.assertEqual(curr["source"], "Open-Meteo")

    def test_weather_hourly(self):
        response = self.client.get("/api/weather/hourly?lat=11.0168&lon=76.9558&location_name=Coimbatore")
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(len(data["hours"]), 24)
        first = data["hours"][0]
        self.assertIn("temperature_c", first)
        self.assertIn("humidity_percent", first)
        self.assertEqual(first["kind"], "forecast")
        self.assertEqual(first["source"], "Open-Meteo")

if __name__ == "__main__":
    unittest.main()
