"""
판정 서버를 Google Cloud Run에 올린다 (#22). 자세한 설명: docs/judge-connect.md 4장

  server/.venv/Scripts/python.exe server/deploy_cloudrun.py --tag v2          # 빌드 → 올리기 → 배포
  server/.venv/Scripts/python.exe server/deploy_cloudrun.py --stage out_dir   # 묶음만 만들기 (docker build로 미리 시험)

하는 일
  1. 묶음 폴더 만들기: 서버 코드, 판정 기준 파일, 미션 목록
  2. docker build → Artifact Registry(서울)에 push
  3. gcloud run deploy (2 CPU, 2GB, 안 쓰면 0대로 줄어 비용 없음)

필요한 것
  - Docker Desktop 실행 중
  - gcloud 설치 + 로그인 (`gcloud auth login`), 프로젝트에 결제 계정 연결
  - server/data/references.npz (git에 없음, server/precompute.py로 만듦)

--tag는 바꿀 때마다 새로 정한다 (v1, v2, ...). 같은 태그로 다시 올리면 어떤 버전인지 헷갈린다.
"""
from __future__ import annotations

import argparse
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

SERVER = Path(__file__).resolve().parent
PROJECT = "olympicpark-judge"
REGION = "asia-northeast3"  # 서울
SERVICE = "judge"
IMAGE = f"{REGION}-docker.pkg.dev/{PROJECT}/judge/judge"
# 판정 서버를 부를 수 있는 앱 주소 (CORS). 정식 주소 + Vercel 미리보기 주소 + 내 PC
ALLOWED_ORIGINS = "https://olympicpark-photo-quest.vercel.app,http://localhost:5174,http://localhost:5173"
ALLOWED_ORIGIN_REGEX = r"^https://olympicpark-photo-quest[a-z0-9-]*\.vercel\.app$"

FILES = {
    "Dockerfile": SERVER / "Dockerfile",
    "server/app.py": SERVER / "app.py",
    "server/judge_core.py": SERVER / "judge_core.py",
    "server/shared_photos.py": SERVER / "shared_photos.py",
    "server/requirements.txt": SERVER / "requirements.txt",
    "server/data/references.npz": SERVER / "data" / "references.npz",
    "data/missions.json": SERVER.parent / "data" / "missions.json",
}


def stage(out: Path) -> Path:
    missing = [str(src) for src in FILES.values() if not src.exists()]
    if missing:
        sys.exit("없는 파일: " + ", ".join(missing) + "\n(references.npz가 없으면 server/precompute.py 먼저)")
    for dst, src in FILES.items():
        (out / dst).parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, out / dst)
    return out


def gcloud() -> str:
    found = shutil.which("gcloud")
    if found:
        return found
    default = Path(os.environ.get("LOCALAPPDATA", "")) / "Google/Cloud SDK/google-cloud-sdk/bin/gcloud.cmd"
    if default.exists():
        return str(default)
    sys.exit("gcloud를 찾을 수 없습니다 (winget install Google.CloudSDK)")


def run(*cmd: str, env=None):
    print("$", " ".join(cmd), flush=True)
    subprocess.run(cmd, check=True, env=env)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--tag", help="이미지 버전 이름 (예: v2)")
    ap.add_argument("--stage", help="올리지 않고 이 폴더에 묶음만 만든다")
    args = ap.parse_args()

    if args.stage:
        out = Path(args.stage)
        out.mkdir(parents=True, exist_ok=True)
        stage(out)
        print(f"묶음 만듦: {out}  (시험: docker build -t judge {out} && docker run -p 7860:7860 judge)")
        return
    if not args.tag:
        sys.exit("--tag 를 정해 주세요 (예: --tag v2)")

    g = gcloud()
    # docker push가 gcloud 로그인 정보를 쓰려면 gcloud 폴더가 PATH에 있어야 한다
    env = {**os.environ, "PATH": str(Path(g).parent) + os.pathsep + os.environ.get("PATH", "")}
    image = f"{IMAGE}:{args.tag}"
    with tempfile.TemporaryDirectory() as tmp:
        run("docker", "build", "-t", image, str(stage(Path(tmp))))
    run("docker", "push", image, env=env)
    run(g, "run", "deploy", SERVICE, "--image", image, "--project", PROJECT, "--region", REGION,
        "--port", "7860", "--memory", "2Gi", "--cpu", "2", "--cpu-boost", "--concurrency", "4",
        "--min-instances", "0", "--max-instances", "2", "--timeout", "120", "--allow-unauthenticated",
        "--update-env-vars", f"^@^ALLOWED_ORIGINS={ALLOWED_ORIGINS}@ALLOWED_ORIGIN_REGEX={ALLOWED_ORIGIN_REGEX}",
        env=env)


if __name__ == "__main__":
    main()
