"""
采集接口 - 接收浏览器插件发来的1688页面数据
"""
import json
import logging

from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods

logger = logging.getLogger(__name__)


def _extract_features_from_html(html):
    """Extract product features/attributes from 1688 HTML"""
    import re
    attributes = []
    # Try productFeatureList pattern
    m = re.search(r'"productFeatureList"\s*:\s*\[', html)
    if m:
        from scrapers.spiders.itemDetail import _extract_balanced_array
        arr = _extract_balanced_array(html, m.start() + m.group(0).rfind("["))
        if arr:
            try:
                features = json.loads(arr)
                for f in features:
                    if isinstance(f, dict):
                        name = f.get('name') or f.get('propName') or f.get('featureName') or ''
                        value = f.get('value') or f.get('propValue') or f.get('featureValue') or f.get('content') or ''
                        if name and value:
                            attributes.append({"name": str(name), "value": str(value)})
            except Exception:
                pass
    # Fallback: try attribute dict pattern
    if not attributes:
        m = re.search(r'"attributes"\s*:\s*\[', html)
        if m:
            from scrapers.spiders.itemDetail import _extract_balanced_array
            arr = _extract_balanced_array(html, m.start() + m.group(0).rfind("["))
            if arr:
                try:
                    attrs = json.loads(arr)
                    for a in attrs:
                        if isinstance(a, dict):
                            name = a.get('name') or a.get('attributeName') or ''
                            value = a.get('value') or a.get('attributeValue') or ''
                            if name and value:
                                attributes.append({"name": str(name), "value": str(value)})
                except Exception:
                    pass
    # Fallback: try from offerDetail > featureList / featureAttributes
    if not attributes:
        for pattern in [r'"featureAttributes"\s*:\s*\[', r'"featureList"\s*:\s*\[', r'"productFeatureList"\s*:\s*\[']:
            m = re.search(pattern, html)
            if m:
                from scrapers.spiders.itemDetail import _extract_balanced_array
                arr = _extract_balanced_array(html, m.start() + m.group(0).rfind("["))
                if arr:
                    try:
                        items = json.loads(arr)
                        for item in items:
                            if isinstance(item, dict):
                                name = item.get('name') or item.get('key') or ''
                                value = item.get('value') or item.get('val') or ''
                                if name and value:
                                    attributes.append({"name": str(name), "value": str(value)})
                    except Exception:
                        pass
                if attributes:
                    break
    return attributes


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
    plugin_detail_images = body.get("detail_images", [])
    plugin_detail_url = body.get("detail_url", "")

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

        # Extract detail images - prioritize plugin-provided detailUrl
        detail_images = []
        
        # 0. Plugin-provided detailUrl (most reliable - from browser DOM)
        if plugin_detail_url:
            try:
                from scrapers.spiders.itemDetail import _extract_detail_images
                detail_images = _extract_detail_images(plugin_detail_url)
            except Exception:
                pass
        
        # 1. Try from descInfo (could be URL or HTML)
        if not detail_images and detail and isinstance(detail, str):
            if detail.strip().startswith("http"):
                try:
                    from scrapers.spiders.itemDetail import _extract_detail_images
                    detail_images = _extract_detail_images(detail)
                except Exception:
                    pass
            else:
                detail_images = re.findall(r'src=["\']([^"\'\s]+(?:\.(?:jpg|jpeg|png|gif|webp)))["\']', detail, re.I)
        
        # 2. Try detailUrl from offerDetail
        if not detail_images:
            detail_url = _safe_get(offer_detail, "detailUrl")
            if not detail_url:
                detail_url = _get_nested(payload, ["result", "global", "globalData", "offerDetail", "detailUrl"], "")
            if not detail_url:
                m = re.search(r'"detailUrl"\s*:\s*"([^"]+)"', html)
                if m:
                    detail_url = m.group(1)
            if detail_url:
                try:
                    from scrapers.spiders.itemDetail import _extract_detail_images
                    detail_images = _extract_detail_images(detail_url)
                except Exception:
                    pass
        
        # 3. Plugin-provided detail images (from DOM extraction)
        if not detail_images and plugin_detail_images:
            detail_images = plugin_detail_images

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
    # Only use first sku_prop dimension
    first_prop = sku_props[0] if sku_props else None
    if first_prop:
        pname = first_prop.get("prop", "") or first_prop.get("name", "")
        prop_names = [pname]
        for val in first_prop.get("value", []):
            img = val.get("imageUrl") or val.get("image") or val.get("thumbUrl") or val.get("imageUrlOriginal") or ""
            name = val.get("name", "")
            if img and name:
                img_map_by_name[name] = img
    
    # Also try building image map from skuInfoMap (sku-level images)
    sku_image_map = {}
    for sku_key, sku_val in (sku_info_map.items() if isinstance(sku_info_map, dict) else []):
        if isinstance(sku_val, dict):
            sku_img = sku_val.get("imageUrl") or sku_val.get("image") or sku_val.get("thumbUrl") or ""
            if sku_img:
                sku_image_map[str(sku_val.get("skuId", sku_key))] = sku_img

    # Build name->sku grouping by first prop value
    sku_items = []
    seen_names = set()
    for sku in raw_sku_map:
        spec_attrs_raw = sku.get("specAttrs") or sku.get("specValues") or sku.get("name") or ""
        spec_parts = [s.strip() for s in spec_attrs_raw.replace(">", ";").replace(",", ";").split(";") if s.strip()]
        # Only take first spec part (first dimension)
        first_val = spec_parts[0] if spec_parts else ""
        if not first_val or first_val in seen_names:
            continue
        seen_names.add(first_val)
        sid = str(sku.get("skuId") or sku.get("specId") or "")
        image = img_map_by_name.get(first_val) or sku_image_map.get(sid)
        attrs = [{"prop": prop_names[0] if prop_names else "规格", "value": first_val}]
        sku_items.append({
            "sku_id": sid,
            "name": first_val,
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
            "attributes": attributes or _extract_features_from_html(html),
            "price": min((float(s["price"]) for s in sku_items if s.get("price")), default=0) or price,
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

    GET /api/collect/preview/ — 列出所有采集记录
    GET /api/collect/preview/?collect_id=xxx — 获取单条详情
    """
    collect_id = request.GET.get("collect_id")

    if not collect_id:
        # List all collected items
        from utils.collect_store import list_collected
        items = list_collected()
        return _success(items)

    from utils.collect_store import get_collected
    data = get_collected(collect_id)
    if not data:
        return _error("采集数据不存在或已过期")

    return _success(data)


@csrf_exempt
@require_http_methods(["DELETE", "POST"])
def collect_delete(request):
    """删除单条采集数据

    DELETE /api/collect/delete/?collect_id=xxx
    POST /api/collect/delete/  body: {collect_id: "xxx"}
    """
    if request.method == "DELETE":
        collect_id = request.GET.get("collect_id", "")
    else:
        try:
            body = _parse_body(request)
        except ValueError as exc:
            return _error(str(exc))
        collect_id = body.get("collect_id", "")

    if not collect_id:
        return _error("collect_id is required")

    from utils.collect_store import delete_collected
    if delete_collected(collect_id):
        return _success(message="删除成功")
    return _error("采集数据不存在")


@csrf_exempt
@require_http_methods(["POST"])
def collect_batch_delete(request):
    """批量删除采集数据

    POST /api/collect/batch-delete/  body: {collect_ids: ["xxx", "yyy"]}
    """
    try:
        body = _parse_body(request)
    except ValueError as exc:
        return _error(str(exc))

    collect_ids = body.get("collect_ids", [])
    if not collect_ids:
        return _error("collect_ids is required")

    from utils.collect_store import delete_collected_batch
    count = delete_collected_batch(collect_ids)
    return _success({"deleted": count})
