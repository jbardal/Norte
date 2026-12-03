import unittest
from activity_import import preview_running_csv

HEADER = "source,activity_id,date,distance_km\n"

class ImportTests(unittest.TestCase):
    def test_preview_and_idempotence(self):
        raw = HEADER + "coros,a1,2026-12-01,5.25\n"
        existing = []
        result = preview_running_csv(raw, existing)
        self.assertEqual(existing, [])
        self.assertEqual(result["pending"][0]["value"], 5.25)
        self.assertEqual(preview_running_csv(raw, result["pending"]), {"pending": [], "duplicates": 1})
    def test_duplicate_in_file(self):
        row = "coros,a1,2026-12-01,5\n"
        self.assertEqual(preview_running_csv(HEADER + row * 2, [])["duplicates"], 1)
    def test_conflict(self):
        with self.assertRaises(ValueError):
            preview_running_csv(HEADER + "coros,a1,2026-12-01,5\ncoros,a1,2026-12-01,6\n", [])
    def test_invalid(self):
        for row in ("coros,a,2026-02-30,5", "coros,a,2026-12-01,nan", "coros,a,2026-12-01,-1", "other,a,2026-12-01,5", "coros,a,2026-12-01,5,extra"):
            with self.subTest(row=row), self.assertRaises(ValueError):
                preview_running_csv(HEADER + row + "\n", [])
if __name__ == "__main__":
    unittest.main()
