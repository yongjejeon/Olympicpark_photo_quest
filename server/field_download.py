"""앱 TEST 화면으로 모은 현장 사진을 PC로 받는다 (server/field_test_photos.py).

  server/.venv/Scripts/python.exe server/field_download.py

- 판정 서버 주소: 환경변수 JUDGE_URL (기본: 배포된 Cloud Run)
- 암호: 환경변수 FIELD_TEST_PASSCODE 가 없으면 물어본다 (화면에 보이지 않게 입력, 어디에도 저장하지 않음)
- 저장: server/field/park/<미션>_pass_<id>.jpg / <미션>_fail_<id>.jpg  (git에 올라가지 않는 폴더, server/.gitignore)
  → 그대로 server/field_test.py 가 읽는다. 파일 이름의 fail = '실패해야 함' (field_test.FAIL_WORDS)
- 이미 받은 사진은 건너뛴다. 앱에서 지운 사진은 PC에서도 지운다.
"""
from __future__ import annotations

import getpass
import os
import sys
from pathlib import Path

import httpx

JUDGE_URL = os.getenv("JUDGE_URL", "https://judge-1056844439429.asia-northeast3.run.app").rstrip("/")
OUT = Path(__file__).parent / "field" / "park"


def local_name(path: str) -> str:
    mission, label, file = path.split("/")
    return f"{mission}_{label}_{file[:12]}.jpg"


def main():
    passcode = os.getenv("FIELD_TEST_PASSCODE") or getpass.getpass("시험 사진 암호: ")
    headers = {"X-Test-Passcode": passcode}
    OUT.mkdir(parents=True, exist_ok=True)
    with httpx.Client(base_url=JUDGE_URL, headers=headers, timeout=60.0) as client:
        response = client.get("/field-test/list")
        if response.status_code == 401:
            sys.exit("암호가 맞지 않아요.")
        response.raise_for_status()
        paths = response.json()["paths"]
        wanted = {local_name(p): p for p in paths}
        new = [name for name in wanted if not (OUT / name).exists()]
        print(f"서버 {len(paths)}장, 새로 받을 사진 {len(new)}장")
        for i, name in enumerate(new, 1):
            photo = client.get("/field-test/photo", params={"path": wanted[name]})
            photo.raise_for_status()
            (OUT / name).write_bytes(photo.content)
            if i % 20 == 0 or i == len(new):
                print(f"  {i}/{len(new)}")
    # 앱에서 되돌리기로 지운 사진은 PC에서도 지운다 (이 스크립트가 받은 이름 형식만)
    removed = [p for p in OUT.glob("m[0-9][0-9][0-9]_pass_*.jpg")] + [p for p in OUT.glob("m[0-9][0-9][0-9]_fail_*.jpg")]
    removed = [p for p in removed if p.name not in wanted]
    for p in removed:
        p.unlink()
    if removed:
        print(f"서버에서 지운 사진 {len(removed)}장을 PC에서도 지움")
    counts: dict[str, list[int]] = {}
    for name in wanted:
        mission, label, _ = name.split("_", 2)
        counts.setdefault(mission, [0, 0])[label == "fail"] += 1
    print("\n미션별 (통과 가능 / 통과 불가):")
    for mission, (ok, bad) in sorted(counts.items()):
        print(f"  {mission}: {ok} / {bad}")
    print(f"\n저장: {OUT}\n판정 시험: server/.venv/Scripts/python.exe server/field_test.py")


if __name__ == "__main__":
    main()
