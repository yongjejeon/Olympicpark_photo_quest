"""
data/missions.json → data/parts/<이름>.json 4개로 나누기 (팀장이 한 번만 실행)

  python scripts/split_parts.py          # 파트 파일이 이미 있으면 멈춤
  python scripts/split_parts.py --force  # 덮어쓰기 (이미 한 라벨이 사라지니 주의)

- 게시물 단위로 나눔: 같은 게시물의 사진은 한 사람이 맡음
- 게시물을 오래된 순으로 돌면서, 지금까지 사진이 가장 적은 사람에게 배정
  → 사진 수가 고르게, 오래된(설명 있는) 게시물과 최근 게시물이 골고루 섞임
- 사진 파일은 나누지 않음 (모두 data/photos/). 파트 파일에는 맡은 행만 들어감
"""
import argparse
import json
import sys
from collections import defaultdict

from team import MISSIONS, PARTS_DIR, TEAM, part_path


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--force", action="store_true", help="기존 파트 파일 덮어쓰기")
    args = ap.parse_args()

    existing = [k for k in TEAM if part_path(k).exists()]
    if existing and not args.force:
        sys.exit(f"이미 파트 파일이 있습니다: {', '.join(existing)}\n"
                 "덮어쓰면 그동안 한 라벨이 사라집니다. 정말이면 --force 를 붙이세요.")

    rows = json.loads(MISSIONS.read_text(encoding="utf-8"))
    posts = defaultdict(list)
    for r in rows:
        posts[int(r["sourceId"].split("-")[0])].append(r)

    keys = list(TEAM)
    parts = {k: [] for k in keys}
    for list_no in sorted(posts):
        # 사진이 가장 적은 사람 (같으면 팀 순서대로)
        k = min(keys, key=lambda k: (len(parts[k]), keys.index(k)))
        parts[k].extend(posts[list_no])

    PARTS_DIR.mkdir(parents=True, exist_ok=True)
    for k in keys:
        part_rows = sorted(parts[k], key=lambda r: r["id"])
        data = {"labeler": TEAM[k], "key": k, "rows": part_rows}
        part_path(k).write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
        n_posts = len({r["sourceId"].split("-")[0] for r in part_rows})
        print(f"{TEAM[k]} ({k}): 게시물 {n_posts}개, 사진 {len(part_rows)}장 → {part_path(k).relative_to(MISSIONS.parents[1])}")
    print(f"합계 사진 {sum(len(v) for v in parts.values())}장 / 원본 {len(rows)}장")


if __name__ == "__main__":
    main()
