"""
data/parts/<이름>.json 4개 → data/missions.json 으로 합치고 검수 리포트 출력 (팀장이 실행)

  python scripts/merge_parts.py            # 검사만 (파일 안 바꿈)
  python scripts/merge_parts.py --write    # 검사 후 data/missions.json 에 저장

- 파트 파일에서는 사람이 정한 칸(zone, landmark, status)만 가져옴.
  나머지 칸(title, takenAt 등)은 data/missions.json 의 값을 그대로 씀
- 검사: 누락·중복, 미정(review) 수, 구역 없는 사용, 랜드마크 표기 차이, 구역별 사용 수
"""
import argparse
import json
import re
import sys
from collections import Counter, defaultdict

from team import HUMAN_FIELDS, MISSIONS, TEAM, part_path


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--write", action="store_true", help="검사 후 data/missions.json 에 저장")
    args = ap.parse_args()

    master = json.loads(MISSIONS.read_text(encoding="utf-8"))
    by_id = {r["id"]: r for r in master}
    problems = []

    # 1) 파트 읽기 + 누락·중복
    owner = {}
    labels = {}
    print("== 파트별 진행")
    for k, name in TEAM.items():
        p = part_path(k)
        if not p.exists():
            problems.append(f"{name}: 파트 파일 없음 ({p.name})")
            continue
        rows = json.loads(p.read_text(encoding="utf-8"))["rows"]
        c = Counter(r["status"] for r in rows)
        print(f"  {name:4} 사진 {len(rows):3}장 | 사용 {c['confirmed']:3} · 제외 {c['excluded']:3} · 미정 {c['review']:3}")
        for r in rows:
            if r["id"] in owner:
                problems.append(f"중복: {r['id']} ({TEAM[owner[r['id']]]}, {name})")
            elif r["id"] not in by_id:
                problems.append(f"원본에 없는 id: {r['id']} ({name})")
            owner[r["id"]] = k
            labels[r["id"]] = {f: r.get(f) for f in HUMAN_FIELDS}

    missing = [i for i in by_id if i not in owner]
    if missing:
        problems.append(f"어느 파트에도 없는 사진 {len(missing)}장: {', '.join(missing[:10])}{' …' if len(missing) > 10 else ''}")

    # 2) 합치기
    merged = []
    for r in master:
        merged.append({**r, **labels.get(r["id"], {})})

    # 3) 내용 검사
    review = [r for r in merged if r["status"] == "review"]
    no_zone = [r["id"] for r in merged if r["status"] == "confirmed" and not r["zone"]]
    if no_zone:
        problems.append(f"구역 없이 '사용'인 사진: {', '.join(no_zone)}")

    print(f"\n== 전체: 사진 {len(merged)}장 | 사용 {sum(r['status'] == 'confirmed' for r in merged)} · "
          f"제외 {sum(r['status'] == 'excluded' for r in merged)} · 미정 {len(review)}")

    zones = Counter(r["zone"] for r in merged if r["status"] == "confirmed")
    print("== 구역별 사용 사진 수: " + ", ".join(f"{z} {zones.get(z, 0)}" for z in "ABCDEFGHIJK"))

    seasons = Counter(r["season"] or "없음" for r in merged if r["status"] == "confirmed")
    print("== 계절별 사용 사진 수: " + ", ".join(f"{s} {n}" for s, n in seasons.most_common()))

    # 랜드마크 표기 차이: 띄어쓰기·가운뎃점을 빼면 같은데 적은 모양이 다른 것
    variants = defaultdict(Counter)
    for r in merged:
        if r["landmark"]:
            variants[re.sub(r"[\s·・.]", "", r["landmark"])][r["landmark"]] += 1
    diff = {k: v for k, v in variants.items() if len(v) > 1}
    if diff:
        print("== 랜드마크 표기가 다른 것 (하나로 통일 권장)")
        for v in diff.values():
            print("  " + " / ".join(f"'{s}' {n}건" for s, n in v.most_common()))

    print("\n== 문제" if problems else "\n== 문제 없음")
    for p in problems:
        print("  ⚠ " + p)

    if args.write:
        if any(p.startswith(("중복", "어느 파트", "원본에 없는")) for p in problems):
            sys.exit("누락·중복 문제가 있어 저장하지 않았습니다.")
        MISSIONS.write_text(json.dumps(merged, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"\n저장: {MISSIONS} (미정 {len(review)}장은 게임에 나오지 않음)")
    else:
        print("\n(검사만 했습니다. 저장하려면 --write)")


if __name__ == "__main__":
    main()
