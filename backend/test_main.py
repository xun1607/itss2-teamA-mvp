from datetime import datetime, timedelta
from pathlib import Path

from fastapi.testclient import TestClient
import pytest
import main


def test_catalogue_complete_and_estimate_method():
    main.validate_venue_catalogue()
    assert len(main.VENUES) == 4
    for venue in main.VENUES:
        assert venue["dish"] and venue["price"] > 0
        assert len(venue["travel"]) == len(main.LOCATIONS)
        assert len(venue["return"]) == len(main.PLACES)
    assert "mô phỏng" in main.meta()["data_notice"]


@pytest.mark.parametrize("start", main.LOCATIONS)
@pytest.mark.parametrize("return_to", main.PLACES)
def test_all_routes_return_and_buffer_are_counted(start, return_to):
    now = datetime(2026, 12, 8, 12, 0, tzinfo=main.TZ)
    request = main.PlanRequest(start=start, return_to=return_to,
                               deadline=now + timedelta(hours=3), buffer_minutes=7, extra_wait=3, wait_venue_id="a")
    options = main.compute_options(request, now)
    assert len(options) == len(main.VENUES)
    for item in options:
        venue = next(v for v in main.VENUES if v["id"] == item["venue"]["id"])
        assert item["travel"] == venue["travel"][main.LOCATIONS.index(start)]
        assert item["wait"] == venue["wait"] + (3 if venue["id"] == "a" else 0)
        assert item["eat"] == venue["eat"]
        assert item["back"] == venue["return"][main.PLACES.index(return_to)]
        assert item["buffer"] == 7
        assert item["total"] == sum(item[k] for k in ("travel", "wait", "eat", "back", "buffer"))
        assert datetime.fromisoformat(item["arrival"]) == now + timedelta(minutes=item["total"])


@pytest.mark.parametrize("changes", [
    {"start": "Không tồn tại"},
    {"return_to": "Không tồn tại"},
    {"deadline": "sai giờ"},
    {"buffer_minutes": -1},
    {"buffer_minutes": 61},
    {"extra_wait": -1},
    {"extra_wait": 181},
    {"budget": 0},
    {"extra_wait": 1},
    {"wait_venue_id": "unknown"},
])
def test_invalid_plan_inputs_return_422(changes):
    payload = {"start": main.PLACES[0], "return_to": main.PLACES[1],
               "deadline": (datetime.now(main.TZ) + timedelta(hours=2)).isoformat(),
               "buffer_minutes": 5}
    payload.update(changes)
    assert TestClient(main.app).post("/api/plans", json=payload).status_code == 422


@pytest.mark.parametrize("buffer, extra_wait", [(0, 0), (60, 180)])
def test_valid_time_input_limits(buffer, extra_wait):
    now = datetime(2026, 12, 8, 12, 0, tzinfo=main.TZ)
    request = main.PlanRequest(start=main.PLACES[0], return_to=main.PLACES[1],
                               deadline=now + timedelta(hours=6),
                               buffer_minutes=buffer, extra_wait=extra_wait,
                               wait_venue_id="a" if extra_wait else None)
    options = main.compute_options(request, now)
    assert len(options) == len(main.VENUES)
    assert all(item["buffer"] == buffer for item in options)
    for item in options:
        venue = next(v for v in main.VENUES if v["id"] == item["venue"]["id"])
        assert item["wait"] == venue["wait"] + (extra_wait if venue["id"] == "a" else 0)


def test_plan_boundary_and_recalculation():
    now = datetime(2026, 12, 8, 12, 0, tzinfo=main.TZ)
    request = main.PlanRequest(start=main.PLACES[0], return_to=main.PLACES[1],
                               deadline=now + timedelta(minutes=37), buffer_minutes=5)
    options = main.compute_options(request, now)
    assert [item["venue"]["id"] for item in options] == ["c"]
    request.extra_wait = 1
    request.wait_venue_id = "c"
    assert main.compute_options(request, now) == []


def test_switch_from_current_venue_uses_current_time_and_only_its_wait():
    started = datetime(2026, 12, 8, 12, 0, tzinfo=main.TZ)
    switched = started + timedelta(minutes=10)
    request = main.PlanRequest(start=main.VENUES[0]["name"], return_to=main.PLACES[1],
                               deadline=started + timedelta(minutes=50), buffer_minutes=5,
                               extra_wait=25, wait_venue_id="a")
    options = main.compute_options(request, switched)
    assert [item["venue"]["id"] for item in options] == ["c"]
    backup = options[0]
    assert backup["travel"] == main.VENUES[2]["travel"][main.LOCATIONS.index(request.start)]
    assert backup["wait"] == main.VENUES[2]["wait"]
    assert datetime.fromisoformat(backup["arrival"]) == switched + timedelta(minutes=backup["total"])


def test_plan_sort_breakdown_and_no_options():
    now = datetime(2026, 12, 8, 12, 0, tzinfo=main.TZ)
    request = main.PlanRequest(start=main.PLACES[0], return_to=main.PLACES[1],
                               deadline=now + timedelta(minutes=60), buffer_minutes=5)
    options = main.compute_options(request, now)
    assert [item["venue"]["id"] for item in options] == ["c", "a", "d", "b"]
    for item in options:
        assert item["total"] == sum(item[key] for key in ("travel", "wait", "eat", "back", "buffer"))
        assert datetime.fromisoformat(item["arrival"]) == now + timedelta(minutes=item["total"])
        assert datetime.fromisoformat(item["arrival"]) <= request.deadline
    request.deadline = now + timedelta(minutes=36)
    assert main.compute_options(request, now) == []


def test_plan_api_returns_normalized_deadline(monkeypatch):
    fixed_now = datetime(2026, 12, 8, 12, 0, tzinfo=main.TZ)
    class FrozenDateTime(datetime):
        @classmethod
        def now(cls, tz=None):
            return fixed_now.astimezone(tz)
    monkeypatch.setattr(main, "datetime", FrozenDateTime)
    client = TestClient(main.app)
    response = client.post("/api/plans", json={
        "start": main.PLACES[0], "return_to": main.PLACES[1],
        "deadline": "2026-12-08T12:37", "buffer_minutes": 5,
    })
    assert response.status_code == 200
    data = response.json()
    assert data["deadline"] == "2026-12-08T12:37:00+07:00"
    assert [item["venue"]["id"] for item in data["options"]] == ["c"]
    assert data["options"][0]["arrival"] == data["deadline"]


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

