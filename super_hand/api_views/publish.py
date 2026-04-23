"""
TEMU API 视图 - 一键上架
"""
import json
import logging

from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods

logger = logging.getLogger(__name__)


def _parse_body(request) -> dict:
    if not request.body:
        return {}
    try:
        return json.loads(request.body.decode("utf-8"))
    except json.JSONDecodeError as exc:
        raise ValueError("Invalid JSON body") from exc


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


@csrf_exempt
@require_http_methods(["POST"])
def publish_from_1688(request):
    """
    1688 商品一键上架到 TEMU

    POST Body:
    {
        "item_id": "1688商品ID",
        "cookie_str": "1688登录Cookie（可选）",
        "target_category_id": 123,  // TEMU类目ID（可选，不传则自动推荐）
        "bind_site_ids": [85],       // 绑定站点（可选，默认日本站）
        "channel_type": 2            // 发货渠道（可选）
    }

    返回:
    {
        "code": 0,
        "message": "ok",
        "data": {
            "success": true,
            "goods_id": 123456,
            "step": "create_product",
            "warnings": []
        }
    }
    """
    try:
        body = _parse_body(request)
    except ValueError as exc:
        return _error(str(exc))

    item_id = body.get("item_id")
    if not item_id:
        return _error("item_id is required")

    try:
        from services.publish import PublishService, MappingConfig, PublishResult

        config = MappingConfig(
            bind_site_ids=body.get("bind_site_ids", [85]),
            default_channel_type=body.get("channel_type", 2),
        )

        service = PublishService(config=config)
        result: PublishResult = service.publish(
            item_id=str(item_id),
            cookie_str=body.get("cookie_str"),
            target_category_id=body.get("target_category_id"),
        )

        if result.success:
            return _success({
                "success": True,
                "goods_id": result.goods_id,
                "step": result.step,
                "warnings": result.warnings,
                "data": result.data,
            })
        else:
            return _success({
                "success": False,
                "step": result.step,
                "message": result.message,
                "data": result.data,
            }, message=result.message)

    except RuntimeError as exc:
        return _error(str(exc), 429, 429)
    except Exception as exc:
        logger.exception("一键上架失败")
        return _error(str(exc), 500, 500)


@csrf_exempt
@require_http_methods(["GET"])
def publish_preview(request):
    """
    预览 1688 商品映射结果（不上架）

    GET 参数:
    - collect_id: 采集ID（优先，从插件采集获取）
    - item_id: 1688 商品 ID（备选，从服务器爬取，可能被风控）
    - cookie_str: 1688 登录 Cookie（可选）

    返回: 1688 商品详情 + TEMU 类目推荐 + 映射预览
    """
    collect_id = request.GET.get("collect_id")
    item_id = request.GET.get("item_id")

    # 优先使用已采集数据（来自Chrome插件）
    if collect_id:
        try:
            from utils.collect_store import get_collected
            data = get_collected(collect_id)
            if data:
                return _success(data)
            return _error("采集数据不存在或已过期", 404, 404)
        except Exception as exc:
            logger.exception("获取采集数据失败")
            return _error(str(exc), 500, 500)

    if not item_id:
        return _error("请提供 collect_id 或 item_id")

    try:
        from scrapers.spiders.itemDetail import get_item_detail
        from services.publish import AlibabaToTemuMapper

        # Step 1: 抓取 1688 商品
        alibaba_item = get_item_detail(
            item_id=str(item_id),
            cookie_str=request.GET.get("cookie_str"),
        )

        # 检查采集结果是否有效
        if not alibaba_item.title:
            return _error("1688商品采集失败：未获取到标题，可能需要更新Cookie或商品不存在", 500, 500)

        # Step 2: 推荐类目
        from utils.auth import build_client
        client = build_client()
        cat_resp = client.product.category_recommend(
            goods_name=alibaba_item.title,
        )

        # Step 3: 映射预览
        mapper = AlibabaToTemuMapper()
        preview = {
            "alibaba": alibaba_item.__dict__,
            "temu_category": cat_resp,
            "mapped_title": mapper.map_title(alibaba_item),
            "mapped_images": mapper.map_main_images(alibaba_item),
            "mapped_sku_count": len(mapper.map_sku_list(alibaba_item)),
            "mapped_attributes": mapper.map_attributes(alibaba_item),
        }

        return _success(preview)

    except RuntimeError as exc:
        return _error(str(exc), 429, 429)
    except Exception as exc:
        logger.exception("预览失败")
        return _error(str(exc), 500, 500)
