"""
사진 라벨링 도구 서버 (로컬 전용)

  python tools/labeler/server.py yanggyeongmo   # 내 파트(data/parts/yanggyeongmo.json)만
  python tools/labeler/server.py                # 전체(data/missions.json) — 팀장 검수용
  → 브라우저에서 http://localhost:8765

- 사람이 정하는 칸(zone, landmark, status)만 저장한다.
- 다른 칸(title, takenAt 등)은 수집 스크립트 담당이라 건드리지 않는다.
- 주의: collect_gallery.py 를 돌리는 중에는 라벨링하지 말 것 (스크립트가 끝날 때 파일을 덮어씀)
"""
import json
import os
import re
import sys
import tempfile
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))
from team import MISSIONS, TEAM, part_path  # noqa: E402

PHOTOS = ROOT / "data" / "photos"
HERE = Path(__file__).resolve().parent
PORT = int(os.environ.get("PORT", 8765))  # 다른 포트: PORT=8766 python tools/labeler/server.py ...

ZONES = [chr(c) for c in range(ord("A"), ord("K") + 1)]  # A ~ K
STATUSES = {"confirmed", "excluded", "review"}

# 실행 인자로 누구 파트인지 정함
KEY = sys.argv[1] if len(sys.argv) > 1 else None
if KEY and KEY not in TEAM:
    sys.exit(f"이름이 틀렸어요: {KEY}\n가능한 이름: {', '.join(TEAM)}")
DATA = part_path(KEY) if KEY else MISSIONS
LABELER = TEAM[KEY] if KEY else "전체 (검수)"


def load():
    data = json.loads(DATA.read_text(encoding="utf-8"))
    return data["rows"] if KEY else data


def save(rows):
    data = {"labeler": TEAM[KEY], "key": KEY, "rows": rows} if KEY else rows
    # 임시 파일에 쓴 뒤 교체 → 저장 중 꺼져도 파일이 깨지지 않음
    fd, tmp = tempfile.mkstemp(dir=DATA.parent, suffix=".tmp")
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    os.replace(tmp, DATA)


class Handler(SimpleHTTPRequestHandler):
    def send_json(self, code, obj):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def send_file(self, path: Path, ctype: str):
        if not path.is_file():
            return self.send_error(404)
        data = path.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if self.path in ("/", "/index.html"):
            return self.send_file(HERE / "index.html", "text/html; charset=utf-8")
        if self.path == "/api/missions":
            return self.send_json(200, {"zones": ZONES, "labeler": LABELER, "rows": load()})
        m = re.fullmatch(r"/photos/(m\d+\.jpg)", self.path)
        if m:
            return self.send_file(PHOTOS / m.group(1), "image/jpeg")
        self.send_error(404)

    def do_POST(self):
        m = re.fullmatch(r"/api/missions/(m\d+)", self.path)
        if not m:
            return self.send_error(404)
        try:
            patch = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))) or b"{}")
        except (json.JSONDecodeError, UnicodeDecodeError):
            return self.send_json(400, {"error": "JSON 형식 오류"})

        if "zone" in patch and patch["zone"] not in ZONES + [None]:
            return self.send_json(400, {"error": f"zone은 A~K 또는 null: {patch['zone']}"})
        if "status" in patch and patch["status"] not in STATUSES:
            return self.send_json(400, {"error": f"status 값 오류: {patch['status']}"})
        if "landmark" in patch:
            patch["landmark"] = (patch["landmark"] or "").strip() or None

        rows = load()
        row = next((r for r in rows if r["id"] == m.group(1)), None)
        if not row:
            return self.send_json(404, {"error": "없는 id"})
        for key in ("zone", "landmark", "status"):
            if key in patch:
                row[key] = patch[key]
        if row["status"] == "confirmed" and not row["zone"]:
            return self.send_json(400, {"error": "사용(confirmed)하려면 구역을 먼저 정하세요"})
        save(rows)
        self.send_json(200, row)

    def log_message(self, fmt, *args):  # 사진 요청 로그로 터미널이 도배되지 않게
        if "/photos/" not in str(args[0] if args else ""):
            super().log_message(fmt, *args)


if __name__ == "__main__":
    if not DATA.exists():
        raise SystemExit(f"{DATA} 가 없습니다. 저장소를 최신으로 받았는지(git pull) 확인하세요.")
    # Windows에서는 기본 설정이면 같은 포트에 두 번 켜져도 오류가 안 나고 요청이 섞임 → 막음
    ThreadingHTTPServer.allow_reuse_address = False
    try:
        server = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    except OSError:
        sys.exit(f"포트 {PORT}을 이미 쓰고 있어요. 라벨링 도구가 다른 터미널에서 켜져 있는지 확인하세요.")
    print(f"[{LABELER}] {DATA.relative_to(ROOT)}")
    print(f"라벨링 도구: http://localhost:{PORT}   (끄려면 Ctrl+C)")
    server.serve_forever()
