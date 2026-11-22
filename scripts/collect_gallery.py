"""
올림픽공원 생태공원 갤러리 사진 수집 → data/missions.json + data/photos/

  python scripts/collect_gallery.py --pages 1     # 목록 1페이지만 (테스트)
  python scripts/collect_gallery.py               # 전체 (missions.json 새로 만듦 — 팀장만)
  python scripts/collect_gallery.py --photos-only # 팀원용: missions.json에 있는 사진 중 없는 것만 받기

- --photos-only 는 missions.json을 바꾸지 않고, 이미 받은 사진은 건너뜀 (끊겨도 다시 실행하면 이어받기)
- 게시물마다 사진이 여러 장일 수 있음 → 사진 1장 = 1행
- 촬영일(takenAt)은 원본 사진의 EXIF에서 읽음 (썸네일에는 EXIF가 없음)
- 사람이 정하는 칸(zone, landmark, status)은 다시 실행해도 기존 값을 유지함 (sourceId 기준)
- 출처: 한국체육산업개발(주) 올림픽공원 생태공원 갤러리, 공공누리 제2유형(출처표시+상업적이용금지)
"""
import argparse
import html
import json
import re
import time
import urllib.parse
import urllib.request
from io import BytesIO
from pathlib import Path

BASE = "https://www.ksponco.or.kr/olympicpark"
LIST_URL = BASE + "/gallery.es?mid=a20404000000&bid=0024&nPage={page}"
POST_URL = BASE + "/gallery.es?mid=a20404000000&bid=0024&act=view&list_no={list_no}"
IMG_URL = BASE + "/galleryImgView.es?bid=0024&list_no={list_no}&seq={seq}"

ROOT = Path(__file__).resolve().parents[1]
OUT_JSON = ROOT / "data" / "missions.json"
PHOTO_DIR = ROOT / "data" / "photos"

DELAY = 1.0  # 요청 사이 대기(초) — 기관 서버에 부담 주지 않기
HUMAN_FIELDS = ("zone", "landmark", "status")
NO_DESC = "설명 없음"
BOILERPLATE = ("다운로드 버튼", "공공누리", "창작한")
SEASON_WORDS = {"봄": "spring", "여름": "summer", "가을": "autumn", "겨울": "winter"}


def get(url: str) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (photo-quest data collector)"})
    with urllib.request.urlopen(req, timeout=30) as r:
        data = r.read()
    time.sleep(DELAY)
    return data


def list_posts(max_pages: int | None):
    """목록 페이지를 돌며 [(list_no, title)] 수집. 새 게시물이 안 나오면 멈춤."""
    posts, seen, page = [], set(), 1
    while max_pages is None or page <= max_pages:
        s = get(LIST_URL.format(page=page)).decode("utf-8", "replace")
        found = re.findall(r'act=view&amp;list_no=(\d+)[^"]*"[^>]*>\s*(?:<[^>]+>\s*)*([^<]+)', s)
        new = [(int(n), html.unescape(t).strip()) for n, t in found if int(n) not in seen]
        if not new:
            break
        for n, t in new:
            seen.add(n)
            posts.append((n, t))
        page += 1
    return posts


def read_post(list_no: int):
    """게시물 본문에서 사진 목록·설명을 읽음.
    사진 형식은 두 가지:
      1) 갤러리 슬라이드(galleryImgView ... seq=N)  → sourceId "8053-2"
      2) 본문에 직접 넣은 이미지(/upload/...)       → sourceId "8049-b1"
    """
    s = get(POST_URL.format(list_no=list_no)).decode("utf-8", "replace")
    a = s.find('class="view_cont"')
    b = s.find('<p class="btn_area"', a)
    view = s[a:b] if a != -1 else ""
    body = view.split('<div class="add_file_list"')[0]

    photos = []
    for q in dict.fromkeys(re.findall(
            rf'<img src="/olympicpark/galleryImgView\.es\?bid=0024&amp;list_no={list_no}&amp;seq=(\d+)"', view)):
        photos.append((f"{list_no}-{q}", IMG_URL.format(list_no=list_no, seq=q)))
    for i, src in enumerate(dict.fromkeys(re.findall(r'<img src="(/upload/[^"]+)"', body)), start=1):
        url = "https://www.ksponco.or.kr" + urllib.parse.quote(html.unescape(src))
        photos.append((f"{list_no}-b{i}", url))

    # 설명: 슬라이드 영역을 뺀 본문 글자에서 안내 문구 제거
    text_html = re.sub(r'<div class="gallery_slide">.*?</div>\s*</div>\s*</div>', "", body, flags=re.S)
    text_html = text_html[text_html.find(">") + 1:]           # 'class="view_cont">' 앞부분 제거
    text_html = re.sub(r"<[^>]*$", "", text_html)             # 끝에 잘린 태그 제거
    text = html.unescape(re.sub(r"<[^>]+>", "\n", text_html)).replace("\xa0", " ")
    lines = [l.strip() for l in text.split("\n") if l.strip()]
    lines = [l for l in lines if not any(w in l for w in BOILERPLATE)]
    desc = " ".join(lines)
    desc = re.sub(r"한국체육산업개발\(주\).*?이용\s*할\s*수\s*있습니다\.?", "", desc)  # 공공누리 안내 문장
    desc = re.sub(r"\s+", " ", desc).strip()

    posted = re.search(r"Date</strong>\s*<span>(\d{4}-\d{2}-\d{2})", s)
    return {
        "photos": photos,
        "postedAt": posted.group(1) if posted else None,
        "description": desc or NO_DESC,
    }


def exif_date(img_bytes: bytes) -> str | None:
    from PIL import Image  # 전체 수집 때만 필요 (--photos-only는 Pillow 없이 동작)
    try:
        ex = Image.open(BytesIO(img_bytes)).getexif()
        sub = ex.get_ifd(0x8769)
        raw = sub.get(0x9003) or ex.get(0x0132)  # DateTimeOriginal, DateTime
        if raw and re.match(r"\d{4}:\d{2}:\d{2}", str(raw)) and not str(raw).startswith("0000"):
            return str(raw)[:10].replace(":", "-")
    except Exception:
        pass
    return None


def season_of(taken_at: str | None, *texts: str) -> str | None:
    if taken_at:
        m = int(taken_at[5:7])
        return {3: "spring", 4: "spring", 5: "spring", 6: "summer", 7: "summer", 8: "summer",
                9: "autumn", 10: "autumn", 11: "autumn"}.get(m, "winter")
    for t in texts:
        for word, season in SEASON_WORDS.items():
            if t and word in t:
                return season
    return None


def photos_only():
    """missions.json에 적힌 사진 중 data/photos/에 없는 것만 받는다. missions.json은 건드리지 않음."""
    if not OUT_JSON.exists():
        raise SystemExit(f"{OUT_JSON} 가 없습니다. 저장소를 최신으로 받았는지(git pull) 확인하세요.")
    rows = json.loads(OUT_JSON.read_text(encoding="utf-8"))
    PHOTO_DIR.mkdir(parents=True, exist_ok=True)
    todo = [r for r in rows if not ((p := PHOTO_DIR / f"{r['id']}.jpg").exists() and p.stat().st_size > 0)]
    print(f"사진 {len(rows)}장 중 받을 것 {len(todo)}장 (이미 있는 사진은 건너뜀)")

    posts, failed = {}, []
    for i, r in enumerate(todo, 1):
        list_no, seq = r["sourceId"].split("-")
        if seq.startswith("b"):  # 본문 이미지: 게시물을 읽어 주소 확인
            if list_no not in posts:
                posts[list_no] = dict(read_post(int(list_no))["photos"])
            url = posts[list_no].get(r["sourceId"])
        else:
            url = IMG_URL.format(list_no=list_no, seq=seq)
        try:
            img = get(url) if url else b""
        except Exception as e:
            img = b""
            print(f"  {r['id']}: 오류 {e}")
        if not img.startswith(b"\xff\xd8"):
            failed.append(r["id"])
            print(f"  [{i}/{len(todo)}] {r['id']} 실패")
            continue
        tmp = PHOTO_DIR / f"{r['id']}.jpg.part"  # 받는 중 끊겨도 깨진 파일이 남지 않게
        tmp.write_bytes(img)
        tmp.replace(PHOTO_DIR / f"{r['id']}.jpg")
        print(f"  [{i}/{len(todo)}] {r['id']} ({len(img) // 1024}KB)")

    print("완료" if not failed else f"실패 {len(failed)}장: {', '.join(failed)} — 다시 실행하면 재시도합니다")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--pages", type=int, default=None, help="목록 몇 페이지까지 (기본: 전부)")
    ap.add_argument("--photos-only", action="store_true", help="팀원용: 사진만 받기 (missions.json 변경 없음)")
    args = ap.parse_args()
    if args.photos_only:
        return photos_only()

    PHOTO_DIR.mkdir(parents=True, exist_ok=True)
    old = {}
    if OUT_JSON.exists():
        old = {r["sourceId"]: r for r in json.loads(OUT_JSON.read_text(encoding="utf-8"))}

    posts = list_posts(args.pages)
    print(f"게시물 {len(posts)}개")

    rows = []
    next_num = max([int(r["id"][1:]) for r in old.values()] + [0]) + 1
    for list_no, title in sorted(posts):  # 오래된 게시물부터 → 새 게시물은 뒤에 붙음
        post = read_post(list_no)
        print(f"  {list_no} {title}: 사진 {len(post['photos'])}장, 설명={'있음' if post['description'] != NO_DESC else '없음'}")
        if not post["photos"]:
            print("    ⚠ 사진을 찾지 못함 — 게시물 형식 확인 필요")
        for source_id, url in post["photos"]:
            img = get(url)
            if len(img) == 0 or not img.startswith(b"\xff\xd8"):
                print(f"    {source_id}: JPEG가 아님/빈 파일, 건너뜀")
                continue
            prev = old.get(source_id, {})
            mid = prev.get("id")
            if not mid:
                mid = f"m{next_num:03d}"
                next_num += 1
            photo = f"photos/{mid}.jpg"
            (PHOTO_DIR / f"{mid}.jpg").write_bytes(img)
            taken = exif_date(img)
            rows.append({
                "id": mid,
                "zone": prev.get("zone"),
                "landmark": prev.get("landmark"),
                "title": title,
                "description": post["description"],
                "photo": photo,
                "takenAt": taken,
                "season": season_of(taken, title, post["description"]),
                "status": prev.get("status", "review"),
                "sourceId": source_id,
            })

    # 이번에 안 읽은 기존 행(예: --pages로 일부만 돌린 경우)은 그대로 보존
    done = {r["sourceId"] for r in rows}
    rows += [r for sid, r in old.items() if sid not in done]
    rows.sort(key=lambda r: r["id"])

    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    OUT_JSON.write_text(json.dumps(rows, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"저장: {OUT_JSON} ({len(rows)}행), 사진: {PHOTO_DIR}")


if __name__ == "__main__":
    main()
