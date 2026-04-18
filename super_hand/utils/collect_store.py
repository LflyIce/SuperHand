"""
采集数据临时存储
使用文件系统存储，简单可靠
"""
import json
import os
import time
import uuid

STORE_DIR = "/tmp/superhand_collect"


def _ensure_dir():
    os.makedirs(STORE_DIR, exist_ok=True)


def save_collected(data: dict) -> str:
    """保存采集数据，返回 collect_id"""
    _ensure_dir()
    collect_id = str(uuid.uuid4())[:8]
    filepath = os.path.join(STORE_DIR, f"{collect_id}.json")
    data["_saved_at"] = time.time()
    with open(filepath, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False)
    return collect_id


def get_collected(collect_id: str) -> dict | None:
    """获取采集数据"""
    _ensure_dir()
    filepath = os.path.join(STORE_DIR, f"{collect_id}.json")
    if not os.path.exists(filepath):
        return None
    with open(filepath, "r", encoding="utf-8") as f:
        return json.load(f)


def list_collected() -> list:
    """列出所有采集数据"""
    _ensure_dir()
    items = []
    for fname in os.listdir(STORE_DIR):
        if not fname.endswith(".json"):
            continue
        filepath = os.path.join(STORE_DIR, fname)
        try:
            with open(filepath, "r", encoding="utf-8") as f:
                data = json.load(f)
            collect_id = fname.replace(".json", "")
            items.append({
                "collect_id": collect_id,
                "title": data.get("alibaba", {}).get("title", "未知"),
                "offer_id": data.get("alibaba", {}).get("offer_id", ""),
                "saved_at": data.get("_saved_at", 0),
                "sku_count": data.get("mapped_sku_count", 0),
            })
        except Exception:
            pass
    items.sort(key=lambda x: x.get("saved_at", 0), reverse=True)
    return items


def cleanup(max_age_hours: int = 24):
    """清理过期数据"""
    _ensure_dir()
    now = time.time()
    for fname in os.listdir(STORE_DIR):
        if not fname.endswith(".json"):
            continue
        filepath = os.path.join(STORE_DIR, fname)
        try:
            if now - os.path.getmtime(filepath) > max_age_hours * 3600:
                os.remove(filepath)
        except Exception:
            pass
