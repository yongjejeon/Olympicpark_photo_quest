# 판정 서버 이미지 (Google Cloud Run). 배포: server/deploy_cloudrun.py
# 빌드 재료는 저장소 전체가 아니라 deploy_cloudrun.py가 모아 둔 묶음 폴더다 (server/ 코드 + references.npz).
# 모델(DINOv2)을 이미지를 만들 때 미리 받아 둔다 → 서버가 잠들었다 깨어날 때 다시 받지 않고 바로 시작 (docs/judge-connect.md 2장)
FROM python:3.13-slim

ENV PYTHONUNBUFFERED=1 \
    HF_HOME=/app/hf-cache \
    HF_HUB_DISABLE_TELEMETRY=1

# opencv(headless)가 쓰는 시스템 라이브러리
RUN apt-get update && apt-get install -y --no-install-recommends libglib2.0-0 && rm -rf /var/lib/apt/lists/*

# 관리자(root)가 아닌 일반 사용자로 실행한다
RUN useradd -m -u 1000 user
WORKDIR /app

COPY server/requirements.txt server/requirements.txt
RUN pip install --no-cache-dir -r server/requirements.txt

RUN python -c "from transformers import AutoImageProcessor, AutoModel; m='facebook/dinov2-small'; AutoImageProcessor.from_pretrained(m); AutoModel.from_pretrained(m)"

# 서버 코드 + 미리 계산한 기준 데이터 (server/data/references.npz)
COPY server/ server/
COPY data/missions.json data/missions.json
RUN chown -R user /app
USER user

# 실행 중에는 인터넷에서 모델을 다시 받지 않는다 (이미지에 있는 것만 씀)
ENV HF_HUB_OFFLINE=1

EXPOSE 7860
CMD ["python", "-m", "uvicorn", "app:app", "--app-dir", "server", "--host", "0.0.0.0", "--port", "7860"]
