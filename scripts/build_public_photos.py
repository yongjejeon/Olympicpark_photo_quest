"""
게임에 쓰는 미션 원본 사진을 앱에 넣을 크기로 만든다 → public/photos/ (#22)

  python scripts/build_public_photos.py

- data/missions.json 의 사용(confirmed) 사진만, 긴 변 1600px 이하 · JPEG 품질 85 로 저장
  (원본이 1600px보다 작으면 크기는 그대로, 압축만 다시 함)
- 휴대폰 사진의 회전 정보(EXIF)는 바로잡아 저장하고, 촬영 위치 등 EXIF 정보는 남기지 않음
- 사용하지 않게 된 사진(public/photos에 있는데 confirmed가 아닌 것)은 지움
- 라벨링이 바뀌어 사용 사진이 달라지면 다시 실행한다

왜 필요한가: data/photos(원본 282장, 190MB)는 git에 없어서 배포 앱(Vercel)에는 사진이 없다.
앱은 원본을 /photos/<파일> 주소로 보여준다 (src/lib/missionPhotos.js 의 missionPhotoSrc).
판정 서버는 이 사진을 쓰지 않는다 (원본에서 미리 계산한 server/data/references.npz 사용).
"""
import json
import sys
from pathlib import Path

from PIL import Image, ImageOps

from team import MISSIONS, ROOT

LONG_SIDE = 1600
QUALITY = 85
SRC = ROOT / "data"
OUT = ROOT / "public" / "photos"


def main():
    missions = [m for m in json.loads(MISSIONS.read_text(encoding="utf-8")) if m["status"] == "confirmed"]
    missing = [m["id"] for m in missions if not (SRC / m["photo"]).exists()]
    if missing:
        sys.exit(f"원본 사진이 없습니다 ({len(missing)}장): {', '.join(missing[:10])}\n"
                 "python scripts/collect_gallery.py --photos-only 로 받으세요.")

    OUT.mkdir(parents=True, exist_ok=True)
    keep, before, after = set(), 0, 0
    for m in missions:
        src = SRC / m["photo"]
        dst = OUT / Path(m["photo"]).name
        keep.add(dst.name)
        img = ImageOps.exif_transpose(Image.open(src)).convert("RGB")
        img.thumbnail((LONG_SIDE, LONG_SIDE), Image.LANCZOS)   # 더 작으면 그대로
        img.save(dst, "JPEG", quality=QUALITY, optimize=True, progressive=True)
        before += src.stat().st_size
        after += dst.stat().st_size

    removed = [p for p in OUT.glob("*.jpg") if p.name not in keep]
    for p in removed:
        p.unlink()
    print(f"저장: {OUT} — {len(keep)}장, 원본 {before / 1e6:.0f}MB → {after / 1e6:.0f}MB"
          + (f", 사용 안 하는 사진 {len(removed)}장 삭제" if removed else ""))


if __name__ == "__main__":
    main()
