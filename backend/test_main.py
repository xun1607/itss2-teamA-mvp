from datetime import datetime, timedelta
from pathlib import Path

from fastapi.testclient import TestClient
import main


def test_plan_boundary_and_recalculation():
    now = datetime(2026, 12, 8, 12, 0, tzinfo=main.TZ)
    request = main.PlanRequest(start=main.PLACES[0], return_to=main.PLACES[1],
                               deadline=now + timedelta(minutes=37), buffer_minutes=5)
    options = main.compute_options(request, now)
    assert [item["venue"]["id"] for item in options] == ["c"]
    request.extra_wait = 1
    assert main.compute_options(request, now) == []


def test_profile_review_round_trip(tmp_path: Path, monkeypatch):
    monkeypatch.setattr(main, "DB", tmp_path / "test.db")
    client = TestClient(main.app)
    profile = {"name": "Tester", "budget": 40000, "tastes": ["Cơm"], "dietary": ["Không yêu cầu"]}
    assert client.put("/api/profiles/Tester", json=profile).status_code == 200
    assert client.get("/api/profiles/Tester").json() == profile
    review = {"venue_id": "a", "author": "Tester", "dish": "Cơm gà", "paid": 35000,
              "visited": "2026-12-08", "rating": 4, "good": "Ổn", "concern": "Chờ"}
    assert client.post("/api/reviews", json=review).status_code == 201
    listed = client.get("/api/reviews?venue_id=a&reader=Tester").json()
    assert len(listed) == 1
    assert listed[0]["score"] == 2
    assert "Cùng khẩu vị: Cơm" in listed[0]["shared"]


def test_invalid_inputs(tmp_path: Path, monkeypatch):
    monkeypatch.setattr(main, "DB", tmp_path / "test.db")
    client = TestClient(main.app)
    assert client.post("/api/plans", json={"start": main.PLACES[0], "return_to": main.PLACES[0],
        "deadline": "2020-01-01T12:00", "buffer_minutes": 5}).status_code == 422
    assert client.put("/api/profiles/Test", json={"name": "Test", "budget": 40000,
        "tastes": ["Cơm"], "dietary": ["Không yêu cầu", "Ăn chay"]}).status_code == 422
    client.put("/api/profiles/Test", json={"name": "Test", "budget": 40000,
        "tastes": ["Cơm"], "dietary": ["Không yêu cầu"]})
    assert client.post("/api/reviews", json={"venue_id": "a", "author": "Test", "dish": " ",
        "paid": 35000, "visited": "2026-12-08", "rating": 4,
        "good": "Ổn", "concern": "Chờ"}).status_code == 422

