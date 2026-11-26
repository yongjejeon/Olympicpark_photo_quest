"""
판정 서버를 Google Cloud Run에 올린다 (#22). 자세한 설명: docs/judge-connect.md 4장

  server/.venv/Scripts/python.exe server/deploy_cloudrun.py --tag v3              # 빌드 → 올리기 → 배포
  server/.venv/Scripts/python.exe server/deploy_cloudrun.py --tag v3 --no-build   # 이미 올린 v3을 배포만
  server/.venv/Scripts/python.exe server/deploy_cloudrun.py --origins             # 허용할 앱 주소(CORS)만 바꾸기
  server/.venv/Scripts/python.exe server/deploy_cloudrun.py --stage out_dir       # 묶음만 만들기 (docker build로 미리 시험)

하는 일 (--tag)
  1. 묶음 폴더 만들기: 서버 코드, 판정 기준 파일, 미션 목록
  2. docker build → Artifact Registry(서울)에 push
  3. gcloud run deploy: 이미지만 바꾼다 (2 CPU, 2GB, 안 쓰면 0대로 줄어 비용 없음)
     서비스에 저장된 설정(허용 주소, SUPABASE_URL, Supabase 키 연결)은 건드리지 않아 그대로 남는다.
     허용 주소를 바꿀 때만 --origins. Supabase 설정은 docs/issue-13-implementation.md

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
# 판정 서버를 부를 수 있는 앱 주소 (CORS). 정식 주소 + Vercel 미리보기 주소 + 내 PC. --origins 로 서비스에 넣는다
ALLOWED_ORIGINS = "https://olympicpark-photo-quest.vercel.app,http://localhost:5174,http://localhost:5173"
ALLOWED_ORIGIN_REGEX = r"^https://olympicpark-photo-quest[a-z0-9-]*\.vercel\.app$"

FILES = {
    "Dockerfile": SERVER / "Dockerfile",
    "server/app.py": SERVER / "app.py",
    "server/judge_core.py": SERVER / "judge_core.py",
    "server/shared_photos.py": SERVER / "shared_photos.py",
    "server/field_test_photos.py": SERVER / "field_test_photos.py",
    "server/success_records.py": SERVER / "success_records.py",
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


def gcloud() -> list[str]:
    """
    gcloud를 실행하는 명령.
    윈도우의 gcloud.cmd는 명령 창(cmd)을 거치는데, cmd는 ^ 를 특수 문자로 지워 버린다
    (예: 허용 주소의 구분자 ^@^, 정규식의 ^). 그래서 윈도우에서는 SDK 안의 파이썬으로 gcloud.py를 직접 실행한다.
    """
    found = shutil.which("gcloud")
    cmd = Path(found) if found else Path(os.environ.get("LOCALAPPDATA", "")) / "Google/Cloud SDK/google-cloud-sdk/bin/gcloud.cmd"
    if not cmd.exists():
        sys.exit("gcloud를 찾을 수 없습니다 (winget install Google.CloudSDK)")
    if cmd.suffix.lower() in (".cmd", ".bat"):
        root = cmd.resolve().parent.parent   # google-cloud-sdk
        python = root / "platform" / "bundledpython" / "python.exe"
        entry = root / "lib" / "gcloud.py"
        if python.exists() and entry.exists():
            return [str(python), str(entry)]
    return [str(cmd)]


def run(*cmd: str, env=None):
    print("$", " ".join(cmd), flush=True)
    subprocess.run(cmd, check=True, env=env)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--tag", help="이미지 버전 이름 (예: v3)")
    ap.add_argument("--no-build", action="store_true", help="빌드·올리기 없이 이미 올린 --tag 이미지를 배포만 한다")
    ap.add_argument("--origins", action="store_true", help="허용할 앱 주소(ALLOWED_ORIGINS, ALLOWED_ORIGIN_REGEX)만 서비스에 넣는다")
    ap.add_argument("--stage", help="올리지 않고 이 폴더에 묶음만 만든다")
    args = ap.parse_args()

    if args.stage:
        out = Path(args.stage)
        out.mkdir(parents=True, exist_ok=True)
        stage(out)
        print(f"묶음 만듦: {out}  (시험: docker build -t judge {out} && docker run -p 7860:7860 judge)")
        return

    g = gcloud()
    where = ("--project", PROJECT, "--region", REGION, "--quiet")

    if args.origins:
        # 다른 설정(SUPABASE_URL, Supabase 키 연결)은 그대로 두고 이 두 값만 바꾼다
        run(*g, "run", "services", "update", SERVICE, *where,
            "--update-env-vars", f"^@^ALLOWED_ORIGINS={ALLOWED_ORIGINS}@ALLOWED_ORIGIN_REGEX={ALLOWED_ORIGIN_REGEX}")
        return

    if not args.tag:
        sys.exit("--tag 를 정해 주세요 (예: --tag v3)")
    image = f"{IMAGE}:{args.tag}"
    if not args.no_build:
        # docker push가 gcloud 로그인 정보(docker-credential-gcloud)를 쓰려면 gcloud bin 폴더가 PATH에 있어야 한다
        bin_dir = Path(shutil.which("gcloud") or Path(os.environ.get("LOCALAPPDATA", "")) / "Google/Cloud SDK/google-cloud-sdk/bin/gcloud.cmd").parent
        env = {**os.environ, "PATH": str(bin_dir) + os.pathsep + os.environ.get("PATH", "")}
        with tempfile.TemporaryDirectory() as tmp:
            run("docker", "build", "-t", image, str(stage(Path(tmp))))
        run("docker", "push", image, env=env)
    # 이미지와 실행 사양만 지정한다. 환경변수·비밀 연결은 서비스에 저장된 값이 그대로 남는다
    run(*g, "run", "deploy", SERVICE, "--image", image, *where,
        "--port", "7860", "--memory", "2Gi", "--cpu", "2", "--cpu-boost", "--concurrency", "4",
        "--min-instances", "0", "--max-instances", "2", "--timeout", "120", "--allow-unauthenticated")


if __name__ == "__main__":
    main()
