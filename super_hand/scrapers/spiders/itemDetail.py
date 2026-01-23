"""
1688 商品详情抓取，返回：标题、SKU（含图片/重量/价格）、属性、包装信息、详情、主图与阶梯价。
"""

from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional, Union
import json
import re
import requests


@dataclass
class ProductItem:
    offer_id: str  # 商品ID
    title: str  # 商品标题
    english_title: str  # 英文标题
    item_category: str  # 类目
    skus: List[Dict[str, Any]] = field(default_factory=list)  # 商品规格
    attributes: List[Dict[str, Any]] = field(default_factory=list)  # 商品属性
    sku_images: List[Dict[str, str]] = field(default_factory=list)  # 商品sku图片
    price: float = 0  # 价格
    main_images: List[str] = field(default_factory=list)  # 商品主图
    detail_images: List[str] = field(default_factory=list)  # 详情图片


def _extract_json(text: str) -> Dict[str, Any]:
    """将页面脚本块转换为 Python dict。"""
    payload = json.loads(text)
    if not isinstance(payload, dict):
        raise ValueError("Unexpected payload type")
    return payload


def _safe_get(obj: Dict[str, Any], key: str, default: Any = None):
    value = obj.get(key, default) if isinstance(obj, dict) else default
    return value if value is not None else default


def _locate_embedded_json(html: str) -> Optional[Dict[str, Any]]:
    """
    1688 页面里通常有多个全局 JSON 片段；按常见变量名顺序尝试。
    若解析失败返回 None，后续用正则兜底。
    """
    patterns = [
        r"\(window\.contextPath,\s*({.*?})\s*\);",  # 旧版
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
        except Exception:
            # 某些片段含未加引号的数值键等非 JSON 结构，继续尝试下一种
            print(Exception)
            continue
    return None


def _extract_detail_images(detail_url: Optional[str]) -> List[str]:
    """根据 detailUrl 拉取富文本，提取图片 URL。"""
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


def get_item_detail(item_id: str, *, cookies: Optional[Dict[str, str]] = None) -> ProductItem:
    """
    拉取并解析 1688 商品详情，返回 ProductItem。
    item_id: 1688 offerId
    cookies: 可选 cookie；未提供时匿名访问（成功率可能较低）。
    """
    url = f"https://detail.1688.com/offer/{item_id}.html"
    headers = {
        "accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7",
        "accept-language": "zh-CN,zh;q=0.9",
        "accept-encoding": "gzip, deflate, br",
        "cache-control": "no-cache",
        "pragma": "no-cache",
        "upgrade-insecure-requests": "1",
        "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36",
    }

    response = requests.get(url, headers=headers, cookies=cookies, timeout=10)
    response.raise_for_status()
    html = response.text

    # 根据返回值类型提取出json
    payload = _locate_embedded_json(html)

    title = ""
    offer_id = str(item_id)
    main_images: List[str] = []
    price_ranges: List[Dict[str, Any]] = []
    skus_raw: List[Dict[str, Any]] = []
    package_info: Dict[str, Any] = {}
    attributes: List[Dict[str, Any]] = []
    detail: Union[Dict[str, Any], str, None] = None

    if payload:
        offer_detail = _safe_get(payload, "offerDetail", {})
        sku_model = _safe_get(payload, "skuModel", {})
        package_info = _safe_get(payload, "pieceWeightScale", {})

        title = _safe_get(offer_detail, "subject") or _safe_get(payload, "globalData", {}).get("title", "")
        offer_id = str(_safe_get(payload, "offerId", item_id))
        attributes = (
                _safe_get(offer_detail, "attributes", [])
                or _safe_get(offer_detail, "productFeatureList", [])
                or []
        )

        skus_raw = (
                _safe_get(sku_model, "skuInfoList", [])
                or _safe_get(sku_model, "skuMapOriginal", [])
        )
        main_images = _safe_get(payload, "mainImage", []) or _safe_get(payload, "images", [])
        price_ranges = _safe_get(payload, "offerPriceRanges", [])
        detail = (
                _safe_get(offer_detail, "descInfo")
                or _safe_get(offer_detail, "desc")
                or _safe_get(offer_detail, "description")
                or _safe_get(payload, "descInfo")
        )

    # 兜底：正则直接提取关键块
    def _extract_block(pattern: str, default):
        m = re.search(pattern, html, re.S)
        if not m:
            return default
        try:
            return json.loads(m.group(1))
        except Exception:
            return default

    if not title:
        m = re.search(r'"subject"\s*:\s*"([^"]+)"', html)
        title = m.group(1) if m else title
    if not main_images:
        main_images = _extract_block(r'"mainImage"\s*:\s*(\[[^\]]+\])', [])
    if not price_ranges:
        price_ranges = _extract_block(r'"offerPriceRanges"\s*:\s*(\[[^\]]+\])', [])
    if not skus_raw:
        # skuMap 可能是字典，键为组合（优先）
        sku_map_dict = _extract_block(r'"skuMap"\s*:\s*(\{.*?\})', {})
        if isinstance(sku_map_dict, dict) and sku_map_dict:
            skus_raw = []
            for k, v in sku_map_dict.items():
                v["specAttrs"] = k
                skus_raw.append(v)
        else:
            skus_raw = _extract_block(r'"skuMapOriginal"\s*:\s*(\[[^\]]+\])', [])
    if not package_info:
        piece = _extract_block(r'"pieceWeightScale"\s*:\s*(\{.*?\})', {})
        if piece:
            package_info = piece
        else:
            piece_info = _extract_block(r'"pieceWeightScaleInfo"\s*:\s*(\[[^\]]+\])', [])
            if piece_info:
                package_info = {"pieceWeightScale": {"pieceWeightScaleInfo": piece_info}}
    if detail is None:
        detail = _safe_get(_extract_block(r'"description"\s*:\s*(\{.*?\})', {}), "detailUrl", None) or _extract_block(
            r'"descInfo"\s*:\s*(\{.*?\})', {})

    # 详情图片（从 description.fields.detailUrl 拉取）
    detail_url = None
    if isinstance(detail, dict):
        detail_url = detail.get("detailUrl") or detail.get("detail_url")
    elif isinstance(detail, str):
        detail_url = detail
    detail_images = _extract_detail_images(detail_url)

    # skuProps：规格与图片映射
    sku_props = _extract_block(r'"skuProps"\s*:\s*(\[[^\]]+\])', [])
    img_map_by_name = {}
    prop_names: List[str] = []
    for prop in sku_props:
        pname = prop.get("prop", "") or prop.get("name", "")
        prop_names.append(pname)
        for val in prop.get("value", []):
            if val.get("imageUrl"):
                img_map_by_name[val.get("name")] = val.get("imageUrl")

    # 包装重量映射（通过 skuId）
    piece_list = []
    if isinstance(package_info, dict):
        piece_list = (
                _safe_get(_safe_get(package_info, "pieceWeightScale", {}), "pieceWeightScaleInfo", [])
                or _safe_get(package_info, "pieceWeightScaleInfo", [])
        )
    weight_by_sku = {str(p.get("skuId")): p for p in piece_list if p.get("skuId")}

    # 阶梯价展示范围
    if price_ranges:
        try:
            prices = [float(p.get("price") or p.get("discountPrice")) for p in price_ranges if
                      p.get("price") or p.get("discountPrice")]
            if prices:
                min_price, max_price = min(prices), max(prices)
                price_range_display = f"{min_price:.2f}-{max_price:.2f}" if min_price != max_price else f"{min_price:.2f}"
            else:
                price_range_display = ""
        except Exception:
            price_range_display = ""
    else:
        price_range_display = ""

    def _find_price_by_spec(spec_id: str) -> Optional[str]:
        """从页面文本中按 specId 反查 discountPrice。"""
        if not spec_id:
            return None
        m = re.search(rf'"specId"\s*:\s*"{re.escape(spec_id)}".*?"discountPrice"\s*:\s*"([^"]+)"', html, re.S)
        return m.group(1) if m else None

    def _split_spec_attrs(raw: Any) -> List[str]:
        if isinstance(raw, str):
            raw = raw.replace(">", ";").replace(",", ";")
            return [s.strip() for s in raw.split(";") if s.strip()]
        if isinstance(raw, list):
            return [str(s).strip() for s in raw if str(s).strip()]
        return []

    # 组装 SKU 详情（以 skuMap 组合为主）
    skus: List[Dict[str, Any]] = []
    for sku in skus_raw:
        spec_attrs_raw = sku.get("specAttrs") or sku.get("specValues") or sku.get("name")
        spec_parts = _split_spec_attrs(spec_attrs_raw)
        name = "&gt;".join(spec_parts)
        sid = str(sku.get("skuId") or sku.get("specId") or "")
        pack = weight_by_sku.get(sid, {})
        spec_id = str(sku.get("specId") or "")
        sku_price = (
                sku.get("discountPrice")
                or sku.get("price")
                or _find_price_by_spec(spec_id)
                or price_range_display
        )
        # 属性列表与图片匹配
        attrs = []
        for idx, val in enumerate(spec_parts):
            prop = prop_names[idx] if idx < len(prop_names) else f"prop{idx + 1}"
            attrs.append({"prop": prop, "value": val})
        image = None
        for val in spec_parts:
            if img_map_by_name.get(val):
                image = img_map_by_name[val]
                break
        skus.append(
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
        skus=skus,
        attributes=attributes,
        package_info=package_info,
        detail=detail,
        main_images=main_images,
        price_ranges=price_ranges,
        detail_images=detail_images,
    )


if __name__ == "__main__":
    item = get_item_detail("985737777764")
    print(json.dumps(item.__dict__, ensure_ascii=False, indent=2))
