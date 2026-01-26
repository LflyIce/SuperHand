"""
1688 item detail scraper.
Returns: title, sku_map (with images/weight/price), attributes, package info,
detail content, main images, and detail images.
"""

from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional, Union
import json
import re
import requests

@dataclass
class ProductItem:
    offer_id: str
    title: str
    english_title: str = ""
    item_category: str = ""
    sku_props: List[Dict[str, Any]] = field(default_factory=list)
    sku_map: List[Dict[str, Any]] = field(default_factory=list)
    attributes: List[Dict[str, Any]] = field(default_factory=list)
    price: float = 0
    package_info: Dict[str, Any] = field(default_factory=dict)
    detail: Union[Dict[str, Any], str, None] = None
    main_images: List[str] = field(default_factory=list)
    item_detail: Dict[str, Any] = field(default_factory=dict)
    detail_images: List[str] = field(default_factory=list)


def _extract_json(text: str) -> Dict[str, Any]:
    """
    Load JSON with light cleanup (strip JS comments / trailing commas) to survive
    slightly non‑strict payloads that 1688 页面里常见。
    """
    def _clean(s: str) -> str:
        # remove //... and /* ... */ comments
        s = re.sub(r"//.*?(?=\n|$)", "", s)
        s = re.sub(r"/\*.*?\*/", "", s, flags=re.S)
        # remove trailing commas before } or ]
        s = re.sub(r",(\s*[}\]])", r"\1", s)
        return s

    try:
        payload = json.loads(text)
    except Exception:
        payload = json.loads(_clean(text))

    if not isinstance(payload, dict):
        raise ValueError("Unexpected payload type")
    return payload


def _safe_get(obj: Dict[str, Any], key: str, default: Any = None):
    value = obj.get(key, default) if isinstance(obj, dict) else default
    return value if value is not None else default


def _get_nested(obj: Dict[str, Any], keys: List[str], default: Any = None):
    cur = obj
    for k in keys:
        if isinstance(cur, dict) and k in cur:
            cur = cur[k]
        else:
            return default
    return cur if cur is not None else default


def _extract_balanced_object(text: str, start: int) -> Optional[str]:
    depth = 0
    for i in range(start, len(text)):
        ch = text[i]
        if ch == "{":
            depth += 1
        elif ch == "}":
            depth -= 1
            if depth == 0:
                return text[start:i + 1]
    return None


def _extract_balanced_array(text: str, start: int) -> Optional[str]:
    """Return substring of a balanced [...] starting at index start (pointing to '[')."""
    depth = 0
    for i in range(start, len(text)):
        ch = text[i]
        if ch == "[":
            depth += 1
        elif ch == "]":
            depth -= 1
            if depth == 0:
                return text[start:i + 1]
    return None


def _extract_balanced_json(html: str, match_start: int) -> Optional[str]:
    """Given html and start index at '[' or '{', return balanced JSON substring."""
    if match_start < 0 or match_start >= len(html):
        return None
    ch = html[match_start]
    if ch == "{":
        return _extract_balanced_object(html, match_start)
    if ch == "[":
        return _extract_balanced_array(html, match_start)
    return None


def _locate_embedded_json(html: str) -> Optional[Dict[str, Any]]:
    # Prefer the object passed into the context initializer: (window.contextPath, { ... });
    m = re.search(r"\(window\.contextPath\s*,\s*\{", html)
    if m:
        brace_idx = m.end() - 1
        obj_text = _extract_balanced_object(html, brace_idx)
        if obj_text:
            try:
                return _extract_json(obj_text)
            except Exception:
                pass

    patterns = [
        r"\(window\.contextPath,\s*({.*?})\s*\);",  # old version
        r"window\.__INIT_DATA__\s*=\s*({.*?})\s*;</script>",
        r"window\.__GLOBAL_DATA__\s*=\s*({.*?})\s*;</script>",
        r"window\._PAGE_DATA_\s*=\s*({.*?})\s*;</script>",
    ]
    for pat in patterns:
        m = re.search(pat, html, re.S)
        if not m:
            continue
        try:
            return _extract_json(m.group(1))
        except Exception as e:
            continue
    return None


def _extract_detail_images(detail_url: Optional[str]) -> List[str]:
    if not detail_url:
        return []
    try:
        resp = requests.get(detail_url, timeout=10)
        resp.raise_for_status()
        html = resp.text.replace("\\/", "/")
        img_urls = re.findall(r'<img[^>]+src="([^"]+)"', html, re.I)
        return img_urls
    except Exception:
        return []


def _cookie_str_to_dict(raw: str) -> Dict[str, str]:
    """Parse a Cookie header string into dict."""
    if not raw:
        return {}
    pairs = [seg.strip() for seg in raw.split(";") if seg.strip()]
    cookies: Dict[str, str] = {}
    for p in pairs:
        if "=" in p:
            k, v = p.split("=", 1)
            cookies[k.strip()] = v.strip()
    return cookies


def _is_punish_page(resp: requests.Response, text: str) -> bool:
    if "_____tmd_____/punish" in resp.url:
        return True
    if 'window._config_' in text and '"action":"captcha"' in text:
        return True
    return False


def get_item_detail(
        item_id: str,
        *,
        cookies: Optional[Dict[str, str]] = None,
        cookie_str: Optional[str] = None,
        timeout: int = 10,
) -> ProductItem:
    url = f"https://detail.1688.com/offer/{item_id}.html"
    headers = {
        "accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,"
                  "application/signed-exchange;v=b3;q=0.7",
        "accept-language": "zh-CN,zh;q=0.9",
        "accept-encoding": "gzip, deflate, br",
        "cache-control": "no-cache",
        "pragma": "no-cache",
        "upgrade-insecure-requests": "1",
        "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 "
                      "Safari/537.36",
        "referer": "https://detail.1688.com/",
    }

    session = requests.Session()
    session.headers.update(headers)

    merged_cookies = {}
    if cookies:
        merged_cookies.update(cookies)
    if cookie_str:
        merged_cookies.update(_cookie_str_to_dict(cookie_str))
    if merged_cookies:
        session.cookies.update(merged_cookies)

    response = session.get(url, timeout=timeout)
    response.raise_for_status()
    html = response.text

    if _is_punish_page(response, html):
        raise RuntimeError("captcha_required: request was redirected to punish/captcha page; please refresh cookies "
                           "or lower request frequency.")

    payload = _locate_embedded_json(html)

    title = ""
    offer_id = str(item_id)
    main_images: List[str] = []

    raw_sku_map: List[Dict[str, Any]] = []
    sku_props: List[Dict[str, Any]] = []
    sku_info_map: Dict[str, Any] = {}
    package_info: Dict[str, Any] = {}
    attributes: List[Dict[str, Any]] = []
    price: float = 0
    detail: Union[Dict[str, Any], str, None] = None

    if payload:
        data_json = _get_nested(payload, ["result", "data", "Root", "fields", "dataJson"], {})
        offer_detail = _get_nested(payload, ["result", "global", "globalData", "model", "offerDetail"], {})
        if not offer_detail:
            offer_detail = _safe_get(payload, "offerDetail", {})
        sku_model = _safe_get(data_json, "skuModel", {}) or _safe_get(payload, "skuModel", {})
        package_info = _safe_get(_safe_get(data_json, "productPackInfo", {}), "fields", {}) or _safe_get(payload, "pieceWeightScale", {})

        title = _safe_get(offer_detail, "subject") or _get_nested(payload, ["result", "global", "globalData", "title"], "")
        offer_id = str(_get_nested(payload, ["result", "global", "globalData", "offerId"], item_id))
        attributes = (
            _safe_get(offer_detail, "attributes", [])
            or _safe_get(offer_detail, "productFeatureList", [])
            or []
        )

        sku_props = _safe_get(sku_model, "skuProps", []) or _safe_get(offer_detail, "skuProps", [])
        sku_info_map = _safe_get(sku_model, "skuInfoMap", {}) or _safe_get(sku_model, "skuInfoMapOriginal", {})
        if isinstance(sku_info_map, dict) and sku_info_map:
            raw_sku_map = list(sku_info_map.values())
        elif isinstance(sku_info_map, list):
            raw_sku_map = sku_info_map

        main_images = _safe_get(offer_detail, "mainImage", []) or _safe_get(payload, "mainImage", []) or _safe_get(payload, "images", [])
        detail = (
            _safe_get(offer_detail, "descInfo")
            or _safe_get(offer_detail, "desc")
            or _safe_get(offer_detail, "description")
            or _safe_get(payload, "descInfo")
        )

    def _extract_block(pattern: str, default):
        m = re.search(pattern, html, re.S)
        if not m:
            return default
        start = m.start(1)
        balanced = _extract_balanced_json(html, start)
        try_text = balanced or m.group(1)
        try:
            return json.loads(try_text)
        except Exception:
            # final fallback to cleaned json
            try:
                return _extract_json(try_text)
            except Exception:
                return default

    if not title:
        m = re.search(r'"subject"\s*:\s*"([^"]+)"', html)
        title = m.group(1) if m else title
    if not main_images:
        main_images = _extract_block(r'"mainImage"\s*:\s*(\[[^\]]+\])', [])
    if not raw_sku_map:
        sku_info_map = _extract_block(r'"skuInfoMap"\s*:\s*(\{.*?\})', {})
        if isinstance(sku_info_map, dict) and sku_info_map:
            raw_sku_map = list(sku_info_map.values())
        else:
            sku_map_dict = _extract_block(r'"skuMap"\s*:\s*(\{.*?\})', {})
            if isinstance(sku_map_dict, dict) and sku_map_dict:
                raw_sku_map = []
                for k, v in sku_map_dict.items():
                    v["specAttrs"] = k
                    raw_sku_map.append(v)
            else:
                raw_sku_map = _extract_block(r'"skuMapOriginal"\s*:\s*(\[[^\]]+\])', [])
    if not package_info:
        piece = _extract_block(r'"pieceWeightScale"\s*:\s*(\{.*?\})', {})
        if piece:
            package_info = piece
        else:
            piece_info = _extract_block(r'"pieceWeightScaleInfo"\s*:\s*(\[[^\]]+\])', [])
            if piece_info:
                package_info = {"pieceWeightScale": {"pieceWeightScaleInfo": piece_info}}

    detail_images_url = _extract_block(r'"detailUrl"\s*:\s*(\{.*?\})', {})
    if detail is None:
        detail = _extract_block(r'"detailUrl"\s*:\s*(\{.*?\})', {})

    detail_url = None
    if isinstance(detail, dict):
        detail_url = detail.get("detailUrl")
    elif isinstance(detail, str):
        detail_url = detail
    detail_images = _extract_detail_images(detail_url)

    if not sku_props:
        # regex with balanced brackets to avoid premature cutoff
        m = re.search(r'"skuProps"\s*:\s*\[', html)
        if m:
            arr = _extract_balanced_array(html, m.start() + m.group(0).rfind("["))
            if arr:
                try:
                    sku_props = json.loads(arr)
                except Exception:
                    sku_props = []
        if not sku_props:
            sku_props = _extract_block(r'"skuProps"\s*:\s*(\[[^\]]+\])', [])
    img_map_by_name = {}
    prop_names: List[str] = []
    for prop in sku_props:
        pname = prop.get("prop", "") or prop.get("name", "")
        prop_names.append(pname)
        for val in prop.get("value", []):
            if val.get("imageUrl"):
                img_map_by_name[val.get("name")] = val.get("imageUrl")

    piece_list = []
    if isinstance(package_info, dict):
        piece_list = (
            _safe_get(_safe_get(package_info, "pieceWeightScale", {}), "pieceWeightScaleInfo", [])
            or _safe_get(package_info, "pieceWeightScaleInfo", [])
        )
    weight_by_sku = {str(p.get("skuId")): p for p in piece_list if p.get("skuId")}
    default_pack = {
        "weight": _safe_get(package_info, "weight"),
        "length": _safe_get(package_info, "length"),
        "width": _safe_get(package_info, "width"),
        "height": _safe_get(package_info, "height"),
    }

    def _find_price_by_spec(spec_id: str) -> Optional[str]:
        if not spec_id:
            return None
        m = re.search(rf'"specId"\s*:\s*"{re.escape(spec_id)}".*?"discountPrice"\s*:\s*"([^"]+)"', html, re.S)
        return m.group(1) if m else None

    def _split_spec_attrs(raw: Any) -> List[str]:
        if isinstance(raw, str):
            raw = raw.replace("&gt;", ">")
            raw = raw.replace(">", ";").replace(",", ";")
            return [s.strip() for s in raw.split(";") if s.strip()]
        if isinstance(raw, list):
            return [str(s).strip() for s in raw if str(s).strip()]
        return []

    sku_items: List[Dict[str, Any]] = []
    for sku in raw_sku_map:
        spec_attrs_raw = sku.get("specAttrs") or sku.get("specValues") or sku.get("name")
        spec_parts = _split_spec_attrs(spec_attrs_raw)
        name = ">".join(spec_parts)
        sid = str(sku.get("skuId") or sku.get("specId") or "")
        pack = weight_by_sku.get(sid, {}) or default_pack
        spec_id = str(sku.get("specId") or "")
        sku_price = (
            sku.get("discountPrice")
            or sku.get("price")
            or _find_price_by_spec(spec_id)
        )
        attrs = []
        for idx, val in enumerate(spec_parts):
            prop = prop_names[idx] if idx < len(prop_names) else f"prop{idx + 1}"
            attrs.append({"prop": prop, "value": val})
        image = None
        for val in spec_parts:
            if img_map_by_name.get(val):
                image = img_map_by_name[val]
                break
        sku_items.append(
            {
                "sku_id": sid,
                "name": name,
                "stock": sku.get("canBookCount"),
                "is_promotion": sku.get("promotionSku") or sku.get("isPromotionSku"),
                "price": sku_price,
                "image": image,
                "attrs": attrs,
                "weight_g": pack.get("weight"),
                "length_cm": pack.get("length"),
                "width_cm": pack.get("width"),
                "height_cm": pack.get("height"),
            }
        )

    return ProductItem(
        offer_id=offer_id,
        title=title,
        sku_props=sku_props,
        sku_map=sku_items,
        attributes=attributes,
        package_info=package_info,
        detail=detail,
        main_images=main_images,
        detail_images=detail_images,
    )


if __name__ == "__main__":
    item = get_item_detail("853312559240")
    print(json.dumps(item.__dict__, ensure_ascii=False, indent=2))
