"""라벨링 팀원 목록 (분할·병합·라벨링 도구가 함께 씀). 파일 이름은 git 호환을 위해 로마자."""
from pathlib import Path

TEAM = {
    "jeonyongje": "전용제",
    "yanggyeongmo": "양경모",
    "hongsujin": "홍수진",
    "seoseungjun": "서승준",
}

ROOT = Path(__file__).resolve().parents[1]
MISSIONS = ROOT / "data" / "missions.json"
PARTS_DIR = ROOT / "data" / "parts"
HUMAN_FIELDS = ("zone", "landmark", "status")


def part_path(key: str) -> Path:
    return PARTS_DIR / f"{key}.json"
