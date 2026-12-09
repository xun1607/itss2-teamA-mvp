"""HUST lunch MVP API. Venue and timing data are explicitly simulated."""
from __future__ import annotations

import json
import os
import sqlite3
from datetime import date, datetime, timedelta
from pathlib import Path
from contextlib import contextmanager
from typing import Literal
from zoneinfo import ZoneInfo

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

TZ = ZoneInfo("Asia/Ho_Chi_Minh")
DB = Path(os.getenv("DB_PATH", str(Path(__file__).resolve().parent / "data" / "mvp.db")))
DATABASE_URL = os.getenv("DATABASE_URL")
PLACES = ("Cổng Trần Đại Nghĩa", "Thư viện Tạ Quang Bửu", "Giảng đường D3")
# Thời gian đi và về là hai ước lượng độc lập, tính bằng phút.
VENUES = [
    {"id": "a", "name": "Bếp trưa A", "dish": "Cơm gà", "price": 35000, "wait": 8, "eat": 18, "travel": [5, 8, 12, 0, 7, 8, 10], "return": [7, 5, 11], "category": "Cơm", "tag": "Nhanh gọn"},
    {"id": "b", "name": "Góc bún B", "dish": "Bún bò", "price": 42000, "wait": 12, "eat": 20, "travel": [9, 6, 8, 7, 0, 6, 8], "return": [10, 7, 8], "category": "Bún / phở", "tag": "Đậm vị"},
    {"id": "c", "name": "Bánh mì C", "dish": "Bánh mì", "price": 25000, "wait": 4, "eat": 12, "travel": [7, 10, 5, 8, 6, 0, 7], "return": [6, 9, 6], "category": "Bánh mì", "tag": "Mang đi"},
    {"id": "d", "name": "Quán D", "dish": "Phở", "price": 40000, "wait": 10, "eat": 19, "travel": [11, 7, 9, 10, 8, 7, 0], "return": [9, 8, 7], "category": "Bún / phở", "tag": "Nóng hổi"},
]
LOCATIONS = PLACES + tuple(v["name"] for v in VENUES)


def validate_venue_catalogue() -> None:
    """Fail fast if simulated venue records are incomplete or inconsistent."""
    if len(set(PLACES)) != len(PLACES) or len(set(LOCATIONS)) != len(LOCATIONS):
        raise ValueError("Địa điểm hoặc tên quán bị trùng.")
    if len({venue["id"] for venue in VENUES}) != len(VENUES):
        raise ValueError("Mã quán bị trùng.")
    for index, venue in enumerate(VENUES):
        if not all(isinstance(venue[key], str) and venue[key].strip()
                   for key in ("id", "name", "dish", "category", "tag")):
            raise ValueError("Thiếu mã quán, tên quán, món hoặc nhóm món.")
        if type(venue["price"]) is not int or venue["price"] <= 0:
            raise ValueError(f"Giá của {venue['id']} không hợp lệ.")
        if type(venue["wait"]) is not int or venue["wait"] < 0:
            raise ValueError(f"Thời gian chờ của {venue['id']} không hợp lệ.")
        if type(venue["eat"]) is not int or venue["eat"] <= 0:
            raise ValueError(f"Thời gian ăn của {venue['id']} không hợp lệ.")
        travel, back = venue["travel"], venue["return"]
        if len(travel) != len(LOCATIONS) or len(back) != len(PLACES):
            raise ValueError(f"Thiếu thời gian di chuyển của {venue['id']}.")
        if any(type(value) is not int or value < 0 for value in travel + back):
            raise ValueError(f"Thời gian di chuyển của {venue['id']} không hợp lệ.")
        if travel[len(PLACES) + index] != 0 or any(value <= 0 for value in back):
            raise ValueError(f"Thời gian từ chính quán hoặc chiều về của {venue['id']} không hợp lệ.")


validate_venue_catalogue()
app = FastAPI(title="Bữa trưa kịp giờ — MVP team A")
CORS_ORIGINS = ["http://localhost:5173", "http://127.0.0.1:5173"] + [origin.strip().rstrip("/") for origin in os.getenv("CORS_ORIGINS", "").split(",") if origin.strip()]
app.add_middleware(CORSMiddleware, allow_origins=CORS_ORIGINS, allow_credentials=False, allow_methods=["*"], allow_headers=["*"])


class PostgresConnection:
    def __init__(self, conn):
        self.conn = conn

    def execute(self, query: str, params: tuple = ()):
        return self.conn.execute(query.replace("?", "%s"), params)


@contextmanager
def connect():
    if DATABASE_URL:
        import psycopg
        from psycopg.rows import dict_row
        conn = psycopg.connect(DATABASE_URL, row_factory=dict_row)
        db = PostgresConnection(conn)
        review_id = "BIGSERIAL PRIMARY KEY"
    else:
        DB.parent.mkdir(parents=True, exist_ok=True)
        conn = sqlite3.connect(DB)
        conn.row_factory = sqlite3.Row
        db = conn
        review_id = "INTEGER PRIMARY KEY AUTOINCREMENT"
    try:
        db.execute("CREATE TABLE IF NOT EXISTS profiles (name TEXT PRIMARY KEY, budget INTEGER NOT NULL, tastes TEXT NOT NULL, dietary TEXT NOT NULL)")
        db.execute(f"""CREATE TABLE IF NOT EXISTS reviews (
            id {review_id}, venue_id TEXT NOT NULL, author TEXT NOT NULL,
            author_profile TEXT NOT NULL, dish TEXT NOT NULL, paid INTEGER NOT NULL,
            visited TEXT NOT NULL, rating INTEGER NOT NULL, good TEXT NOT NULL,
            concern TEXT NOT NULL, demo INTEGER NOT NULL DEFAULT 0,
            created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP)""")
        yield db
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


class PlanRequest(BaseModel):
    start: str
    return_to: str
    deadline: datetime
    buffer_minutes: int = Field(ge=0, le=60)
    extra_wait: int = Field(default=0, ge=0, le=180)
    wait_venue_id: str | None = None
    budget: int | None = Field(default=None, gt=0)


class Profile(BaseModel):
    name: str = Field(min_length=1, max_length=60)
    budget: int = Field(gt=0, le=1000000)
    tastes: list[str] = Field(min_length=1)
    dietary: list[str] = Field(min_length=1)


class ReviewInput(BaseModel):
    venue_id: str
    author: str = Field(min_length=1)
    dish: str = Field(min_length=1)
    paid: int = Field(gt=0, le=1000000)
    visited: date
    rating: int = Field(ge=1, le=5)
    good: str = Field(min_length=1)
    concern: str = Field(min_length=1)


def deadline_in_vietnam(value: datetime) -> datetime:
    return value.replace(tzinfo=TZ) if value.tzinfo is None else value.astimezone(TZ)


def compute_options(req: PlanRequest, now: datetime) -> list[dict]:
    if req.start not in LOCATIONS or req.return_to not in PLACES:
        raise ValueError("Vị trí hiện tại hoặc điểm quay lại không hợp lệ.")
    if req.wait_venue_id is not None and req.wait_venue_id not in {venue["id"] for venue in VENUES}:
        raise ValueError("Quán cần cập nhật thời gian chờ không hợp lệ.")
    if req.extra_wait > 0 and req.wait_venue_id is None:
        raise ValueError("Hãy chọn quán có thời gian chờ thay đổi.")
    deadline = deadline_in_vietnam(req.deadline)
    if deadline <= now:
        raise ValueError("Giờ cần quay lại đã qua.")
    options = []
    for venue in VENUES:
        if req.budget is not None and venue["price"] > req.budget:
            continue
        travel = venue["travel"][LOCATIONS.index(req.start)]
        wait = venue["wait"] + (req.extra_wait if venue["id"] == req.wait_venue_id else 0)
        eat = venue["eat"]
        back = venue["return"][PLACES.index(req.return_to)]
        total = travel + wait + eat + back + req.buffer_minutes
        arrival = now + timedelta(minutes=total)
        if arrival <= deadline:
            options.append({"venue": {k: v for k, v in venue.items() if k not in ("travel", "return")},
                            "travel": travel, "wait": wait, "eat": eat, "back": back,
                            "buffer": req.buffer_minutes, "total": total, "arrival": arrival.isoformat()})
    return sorted(options, key=lambda x: (x["total"], x["venue"]["price"], x["venue"]["id"]))


def match_review(row: dict, profile: Profile | None) -> tuple[int, list[str]]:
    if profile is None:
        return 0, []
    author = json.loads(row["author_profile"])
    shared = []
    tastes = set(profile.tastes) & set(author.get("tastes", []))
    if tastes:
        shared.append("Cùng khẩu vị: " + ", ".join(sorted(tastes)))
    author_budget = author.get("budget")
    if author_budget and abs(profile.budget - author_budget) <= max(5000, profile.budget * 0.2):
        shared.append("Mức chi gần nhau")
    dietary = (set(profile.dietary) & set(author.get("dietary", []))) - {"Không yêu cầu"}
    if dietary:
        shared.append("Cùng yêu cầu: " + ", ".join(sorted(dietary)))
    return len(shared), shared


@app.get("/api/meta")
def meta():
    return {"places": PLACES, "locations": LOCATIONS, "venues": [{k: v for k, v in item.items() if k not in ("travel", "return")} for item in VENUES], "data_notice": "4 quán mẫu: tên, món, giá và thời gian là dữ liệu mô phỏng. Thời gian đi và về được ước lượng riêng theo từng vị trí; chờ và ăn là mức cố định. Không phải dữ liệu trực tiếp."}


@app.post("/api/plans")
def plans(req: PlanRequest):
    now = datetime.now(TZ)
    try:
        options = compute_options(req, now)
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    return {"calculated_at": now.isoformat(), "deadline": deadline_in_vietnam(req.deadline).isoformat(), "options": options}


@app.get("/api/profiles/{name}")
def get_profile(name: str):
    with connect() as conn:
        row = conn.execute("SELECT * FROM profiles WHERE name=?", (name.strip(),)).fetchone()
    if row is None:
        raise HTTPException(404, "Chưa có hồ sơ.")
    return {"name": row["name"], "budget": row["budget"], "tastes": json.loads(row["tastes"]), "dietary": json.loads(row["dietary"])}


@app.put("/api/profiles/{name}")
def put_profile(name: str, profile: Profile):
    if not name.strip() or not profile.name.strip():
        raise HTTPException(422, "Tên không được để trống.")
    if name.strip() != profile.name.strip():
        raise HTTPException(422, "Tên trên đường dẫn và hồ sơ không khớp.")
    if "Không yêu cầu" in profile.dietary and len(profile.dietary) > 1:
        raise HTTPException(422, "Không thể chọn 'Không yêu cầu' cùng điều kiện khác.")
    with connect() as conn:
        conn.execute("INSERT INTO profiles(name,budget,tastes,dietary) VALUES(?,?,?,?) ON CONFLICT(name) DO UPDATE SET budget=excluded.budget,tastes=excluded.tastes,dietary=excluded.dietary", (profile.name.strip(), profile.budget, json.dumps(profile.tastes, ensure_ascii=False), json.dumps(profile.dietary, ensure_ascii=False)))
    return profile


@app.get("/api/reviews")
def reviews(venue_id: str, reader: str | None = None):
    if venue_id not in {v["id"] for v in VENUES}:
        raise HTTPException(404, "Không có quán này.")
    profile = None
    if reader:
        try:
            profile = Profile(**get_profile(reader))
        except HTTPException:
            pass
    with connect() as conn:
        rows = [dict(r) for r in conn.execute("SELECT * FROM reviews WHERE venue_id=? ORDER BY id DESC", (venue_id,)).fetchall()]
    result = []
    for row in rows:
        score, shared = match_review(row, profile)
        result.append({k: v for k, v in row.items() if k != "author_profile"} | {"score": score, "shared": shared})
    return sorted(result, key=lambda r: (-r["score"], -r["id"]))


@app.post("/api/reviews", status_code=201)
def post_review(review: ReviewInput):
    if review.venue_id not in {v["id"] for v in VENUES}:
        raise HTTPException(404, "Không có quán này.")
    if not review.dish.strip() or not review.good.strip() or not review.concern.strip() or not review.author.strip():
        raise HTTPException(422, "Điền đầy đủ món, nhận xét và tên người viết.")
    if review.visited > datetime.now(TZ).date():
        raise HTTPException(422, "Ngày ghé quán không được ở tương lai.")
    profile = get_profile(review.author)
    with connect() as conn:
        cursor = conn.execute("INSERT INTO reviews(venue_id,author,author_profile,dish,paid,visited,rating,good,concern) VALUES(?,?,?,?,?,?,?,?,?) RETURNING id", (review.venue_id, review.author, json.dumps(profile, ensure_ascii=False), review.dish.strip(), review.paid, review.visited.isoformat(), review.rating, review.good.strip(), review.concern.strip()))
        review_id = cursor.fetchone()["id"]
    return {"id": review_id}


# Seed a couple of clearly marked demonstration reviews so matching can be tried.
with connect() as _conn:
    if _conn.execute("SELECT COUNT(*) AS n FROM reviews").fetchone()["n"] == 0:
        _examples = [
            ("a", "Người dùng mẫu 1", {"budget": 40000, "tastes": ["Cơm", "Ăn nhanh"], "dietary": ["Không yêu cầu"]}, "Cơm gà", 35000, "2026-12-05", 4, "Phần ăn vừa đủ trong tình huống mẫu.", "Cần tự kiểm tra thời gian chờ tại quán."),
            ("b", "Người dùng mẫu 2", {"budget": 45000, "tastes": ["Bún / phở", "Ăn cay"], "dietary": ["Không yêu cầu"]}, "Bún bò", 42000, "2026-12-04", 4, "Hợp khẩu vị trong tình huống mẫu.", "Thời gian chờ có thể thay đổi."),
        ]
        for _item in _examples:
            _conn.execute("INSERT INTO reviews(venue_id,author,author_profile,dish,paid,visited,rating,good,concern,demo) VALUES(?,?,?,?,?,?,?,?,?,1)", (_item[0], _item[1], json.dumps(_item[2], ensure_ascii=False), *_item[3:]))



