"""
采集接口 - 接收浏览器插件发来的1688页面数据
"""
import json
import logging

from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods

logger = logging.getLogger(__name__)


def _success(data=None, message="ok"):
    return JsonResponse(
        {"code": 0, "message": message, "data": data},
        json_dumps_params={"ensure_ascii": False},
    )


def _error(message, code=400, status=400):
    return JsonResponse(
        {"code": code, "message": message},
        status=status,
        json_dumps_params={"ensure_ascii": False},
    )


def _parse_body(request) -> dict:
    if not request.body:
        return {}
    try:
        return json.loads(request.body.decode("utf-8"))
    except json.JSONDecodeError as exc:
        raise ValueError("Invalid JSON body") from exc


@csrf_exempt
@require_http_methods(["POST"])
def collect_html(request):
    """
    接收浏览器插件发来的1688页面HTML，解析成结构化数据

    POST Body:
    {
        "offer_id": "1038188564628",
        "html": "<html>...</html>",
        "url": "https://detail.1688.com/offer/1038188564628.html"
    }
    """
    try:
        body = _parse_body(request)
    except ValueError as exc:
        return _error(str(exc))

    html = body.get("html", "")
    offer_id = body.get("offer_id", "")
    url = body.get("url", "")

    if not html:
        return _error("html is required")

    if not offer_id and url:
        import re
        m = re.search(r"offer/(\d+)", url)
        if m:
            offer_id = m.group(1)

    # Parse HTML using existing scraper logic
    from scrapers.spiders.itemDetail import (
        _locate_embedded_json,
        _extract_balanced_json,
        _extract_balanced_array,
        _safe_get,
        _get_nested,
    )
    import re

    title = ""
    main_images = []
    sku_props = []
    raw_sku_map = []
    sku_info_map = {}
    package_info = {}
    attributes = []
    price = 0
    item_detail = []
    detail_images = []
    detail = None

    # Try embedded JSON first
    payload = _locate_embedded_json(html)

    if payload:
        data_json = _get_nested(payload, ["result", "data", "Root", "fields", "dataJson"], {})
        offer_detail = _get_nested(payload, ["result", "global", "globalData", "model", "offerDetail"], {})
        if not offer_detail:
            offer_detail = _safe_get(payload, "offerDetail", {})
        sku_model = _safe_get(data_json, "skuModel", {}) or _safe_get(payload, "skuModel", {})

        title = _safe_get(offer_detail, "subject") or _get_nested(payload, ["result", "global", "globalData", "title"], "")
        offer_id = str(_get_nested(payload, ["result", "global", "globalData", "offerId"], offer_id))
        attributes = _safe_get(offer_detail, "attributes", []) or _safe_get(offer_detail, "productFeatureList", []) or []

        sku_props = _safe_get(sku_model, "skuProps", []) or _safe_get(offer_detail, "skuProps", [])
        sku_info_map = _safe_get(sku_model, "skuInfoMap", {}) or _safe_get(sku_model, "skuInfoMapOriginal", {})

        main_images = _safe_get(offer_detail, "mainImage", []) or []
        detail = _safe_get(offer_detail, "descInfo") or _safe_get(offer_detail, "desc")

        package_info = _safe_get(_safe_get(data_json, "productPackInfo", {}), "fields", {})

    # Fallback: regex extraction
    def _extract_block(pattern, default):
        m = re.search(pattern, html, re.S)
        if not m:
            return default
        start = m.start(1)
        balanced = _extract_balanced_json(html, start)
        try_text = balanced or m.group(1)
        try:
            return json.loads(try_text)
        except Exception:
            try:
                import json as _json
                from scrapers.spiders.itemDetail import _extract_json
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

    if not sku_props:
        m = re.search(r'"skuProps"\s*:\s*\[', html)
        if m:
            arr = _extract_balanced_array(html, m.start() + m.group(0).rfind("["))
            if arr:
                try:
                    sku_props = json.loads(arr)
                except Exception:
                    sku_props = []

    # Build SKU items
    img_map_by_name = {}
    prop_names = []
    for prop in sku_props:
        pname = prop.get("prop", "") or prop.get("name", "")
        prop_names.append(pname)
        for val in prop.get("value", []):
            if val.get("imageUrl"):
                img_map_by_name[val.get("name")] = val.get("imageUrl")

    sku_items = []
    for sku in raw_sku_map:
        spec_attrs_raw = sku.get("specAttrs") or sku.get("specValues") or sku.get("name") or ""
        spec_parts = [s.strip() for s in spec_attrs_raw.replace(">", ";").replace(",", ";").split(";") if s.strip()]
        name = ">".join(spec_parts)
        sid = str(sku.get("skuId") or sku.get("specId") or "")
        image = None
        for val in spec_parts:
            if img_map_by_name.get(val):
                image = img_map_by_name[val]
                break
        attrs = []
        for idx, val in enumerate(spec_parts):
            prop = prop_names[idx] if idx < len(prop_names) else f"prop{idx + 1}"
            attrs.append({"prop": prop, "value": val})
        sku_items.append({
            "sku_id": sid,
            "name": name,
            "stock": sku.get("canBookCount"),
            "price": sku.get("discountPrice") or sku.get("price"),
            "image": image,
            "attrs": attrs,
        })

    # TEMU category recommendation
    temu_category = {"success": False, "errorMsg": "跳过类目推荐"}
    if title:
        try:
            from utils.auth import build_client
            client = build_client()
            temu_category = client.product.category_recommend(goods_name=title)
        except Exception as e:
            logger.warning(f"TEMU类目推荐失败: {e}")
            temu_category = {"success": False, "errorMsg": str(e)}

    result = {
        "alibaba": {
            "offer_id": offer_id,
            "title": title,
            "english_title": "",
            "item_category": "",
            "sku_props": sku_props,
            "sku_map": sku_items,
            "attributes": attributes,
            "price": price,
            "package_info": package_info,
            "detail": detail,
            "main_images": main_images,
            "item_detail": item_detail,
            "detail_images": detail_images,
        },
        "temu_category": temu_category,
        "mapped_title": title,
        "mapped_images": main_images[:9],
        "mapped_sku_count": len(sku_items),
        "mapped_attributes": [{"name": a.get("name", ""), "value": a.get("value", "")} for a in attributes],
    }

    # Save to session/storage for preview
    from utils.collect_store import save_collected
    collect_id = save_collected(result)

    return _success({"collect_id": collect_id, **result})


@csrf_exempt
@require_http_methods(["POST"])
def collect_batch(request):
    """
    批量采集 - 接收offer_id列表（通道B：URL采集）
    注意：此通道需要用户本地代理才能访问1688
    """
    try:
        body = _parse_body(request)
    except ValueError as exc:
        return _error(str(exc))

    offer_ids = body.get("offer_ids", [])
    if not offer_ids:
        return _error("offer_ids is required")

    results = []
    errors = []

    for oid in offer_ids:
        try:
            from scrapers.spiders.itemDetail import get_item_detail
            item = get_item_detail(str(oid))
            if item.title:
                results.append({"offer_id": oid, "title": item.title, "status": "ok"})
            else:
                errors.append({"offer_id": oid, "error": "采集为空（可能被反爬拦截）"})
        except Exception as e:
            errors.append({"offer_id": oid, "error": str(e)})

    return _success({
        "collected": len(results),
        "failed": len(errors),
        "results": results,
        "errors": errors,
    })


@csrf_exempt
@require_http_methods(["GET"])
def collect_preview(request):
    """
    获取采集预览数据

    GET /api/collect/preview/?collect_id=xxx
    """
    collect_id = request.GET.get("collect_id")
    if not collect_id:
        return _error("collect_id is required")

    from utils.collect_store import get_collected
    data = get_collected(collect_id)
    if not data:
        return _error("采集数据不存在或已过期")

    return _success(data)
