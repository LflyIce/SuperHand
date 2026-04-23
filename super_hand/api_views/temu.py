"""
TEMU API 视图 - 商品管理
"""
import json
import logging
import urllib.parse

import requests as http_requests
from django.http import JsonResponse, HttpResponse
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


def _get_client():
    from super_hand.utils.auth import build_client
    return build_client()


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


def _api_call(fn):
    """装饰器：统一异常处理"""
    def wrapper(request, *args, **kwargs):
        try:
            return fn(request, *args, **kwargs)
        except ValueError as exc:
            return _error(str(exc), 400)
        except RuntimeError as exc:
            return _error(str(exc), 429, 429)
        except Exception as exc:
            logger.exception("API call failed")
            return _error(str(exc), 500, 500)
    return wrapper


# ========== 商品管理 ==========

@csrf_exempt
@require_http_methods(["GET"])
@_api_call
def product_list(request):
    """商品列表查询
    GET 参数:
    - page_no: 页码（默认1）
    - page_size: 每页数量（默认20，最大100）
    - goods_search_type: 商品状态（1-在售/下架，4-未发布，5-草稿，6-已删除）
    - search_text: 搜索关键词（可选）
    - cat_id: 类目ID（可选）
    """
    page_no = int(request.GET.get("page_no", 1))
    page_size = min(int(request.GET.get("page_size", 20)), 100)
    goods_search_type = int(request.GET.get("goods_search_type", 1))
    search_text = request.GET.get("search_text", "")
    cat_id = request.GET.get("cat_id", "")

    client = _get_client()
    result = client.product.goods_list_query(
        page_no=page_no,
        page_size=page_size,
        goods_search_type=goods_search_type,
        search_text=search_text or None,
        cat_id_list=[int(cat_id)] if cat_id else None,
    )
    return _success(result)


@csrf_exempt
@require_http_methods(["GET"])
@_api_call
def sku_list(request):
    """SKU 列表查询
    GET 参数:
    - sku_search_type: SKU状态（2-在售，3-不可售）
    - sku_status_filter_type: 状态筛选（必填）
    - page_no: 页码
    - page_size: 每页数量
    - search_text: 搜索关键词
    """
    client = _get_client()
    result = client.product.sku_list_query(
        sku_search_type=int(request.GET.get("sku_search_type", 2)),
        sku_status_filter_type=int(request.GET.get("sku_status_filter_type", 2)),
        page_no=int(request.GET.get("page_no", 1)) or None,
        page_size=int(request.GET.get("page_size", 20)) or None,
        search_text=request.GET.get("search_text") or None,
    )
    return _success(result)


@csrf_exempt
@require_http_methods(["GET"])
@_api_call
def category_list(request):
    """类目查询
    GET 参数:
    - parent_cat_id: 父类目ID（不传则查全部一级类目）
    - language: 语言（可选）
    """
    parent_cat_id = request.GET.get("parent_cat_id")
    language = request.GET.get("language")

    client = _get_client()
    result = client.product.cats_get(
        parent_cat_id=int(parent_cat_id) if parent_cat_id else 0,
        language=language,
    )
    return _success(result)


@csrf_exempt
@require_http_methods(["GET"])
@_api_call
def category_recommend(request):
    """根据商品名推荐类目
    GET 参数:
    - goods_name: 商品名称（必填）
    - description: 商品描述（可选）
    """
    goods_name = request.GET.get("goods_name", "")
    if not goods_name:
        return _error("goods_name is required")

    client = _get_client()
    result = client.product.category_recommend(
        goods_name=goods_name,
        description=request.GET.get("description"),
    )
    return _success(result)


@csrf_exempt
@require_http_methods(["GET"])
@_api_call
def product_template(request):
    """查询商品属性模板
    GET 参数:
    - cat_id: 叶子类目ID（必填）
    - language: 语言（可选）
    """
    cat_id = request.GET.get("cat_id")
    if not cat_id:
        return _error("cat_id is required")

    client = _get_client()
    result = client.product.template_get(
        cat_id=int(cat_id),
        language=request.GET.get("language"),
    )
    return _success(result)


@csrf_exempt
@require_http_methods(["POST"])
@_api_call
def product_add(request):
    """新增商品
    POST Body: 商品信息 JSON
    """
    body = _parse_body(request)
    if not body.get("goodsBasic"):
        return _error("goodsBasic is required")

    client = _get_client()
    result = client.product.goods_add(**body)
    return _success(result)


@csrf_exempt
@require_http_methods(["POST"])
@_api_call
def product_delete(request):
    """删除商品
    POST Body: {"goods_id": 123456}
    """
    body = _parse_body(request)
    goods_id = body.get("goods_id")
    if not goods_id:
        return _error("goods_id is required")

    client = _get_client()
    result = client.product.delete_goods(goods_id=int(goods_id))
    return _success(result)


@csrf_exempt
@require_http_methods(["POST"])
@_api_call
def stock_update(request):
    """更新库存
    POST Body:
    {
        "goods_id": 123456,
        "sku_stock_change_list": [{"skuId": 789, "stockDiff": 10}]
    }
    """
    body = _parse_body(request)
    goods_id = body.get("goods_id")
    if not goods_id:
        return _error("goods_id is required")

    client = _get_client()
    result = client.product.stock_edit(
        goods_id=int(goods_id),
        sku_stock_change_list=body.get("sku_stock_change_list"),
        sku_stock_target_list=body.get("sku_stock_target_list"),
    )
    return _success(result)


@csrf_exempt
@require_http_methods(["GET"])
@_api_call
def illegal_words_check(request):
    """违规词预检查
    GET 参数:
    - goods_name: 商品名称
    - goods_desc: 商品描述
    - bullet_points: 卖点（逗号分隔）
    """
    client = _get_client()
    bullet_points = request.GET.get("bullet_points", "")
    result = client.product.illegal_vocabulary_check(
        goods_name=request.GET.get("goods_name"),
        goods_desc=request.GET.get("goods_desc"),
        bullet_points=bullet_points.split(",") if bullet_points else None,
    )
    return _success(result)


# ========== 订单管理 ==========

@csrf_exempt
@require_http_methods(["GET"])
@_api_call
def order_list(request):
    """订单列表查询
    GET 参数:
    - page_no: 页码
    - page_size: 每页数量
    - parent_order_status: 父单状态（可选）
    - create_before / create_after: 时间范围
    """
    from super_hand.temu_api.api.order import Order

    page_no = int(request.GET.get("page_no", 1))
    page_size = min(int(request.GET.get("page_size", 20)), 100)

    client = _get_client()
    result = client.order.list_orders_v2(
        page_number=page_no,
        page_size=page_size,
        parent_order_status=int(request.GET.get("parent_order_status")) if request.GET.get("parent_order_status") else None,
        create_before=request.GET.get("create_before") or None,
        create_after=request.GET.get("create_after") or None,
    )
    return _success(result)


# ========== 物流管理 ==========

@csrf_exempt
@require_http_methods(["GET"])
@_api_call
def logistics_companies(request):
    """查询物流公司列表"""
    client = _get_client()
    result = client.logistics.list()
    return _success(result)


# ========== 图片代理 ==========

@csrf_exempt
@require_http_methods(["GET"])
def image_proxy(request):
    """代理加载外部图片（TEMU/1688 CDN），解决防盗链和服务器直连问题"""
    url = request.GET.get('url', '')
    if not url:
        return HttpResponse(status=400, content='missing url param')

    try:
        proxies = {'http': 'http://127.0.0.1:7890', 'https': 'http://127.0.0.1:7890'}
        # Auto-detect referer based on URL
        if 'alicdn.com' in url or '1688.com' in url:
            referer = 'https://detail.1688.com/'
        else:
            referer = 'https://www.temu.com/'
        headers = {
            'Referer': referer,
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        }
        resp = http_requests.get(url, proxies=proxies, headers=headers, timeout=15)
        content_type = resp.headers.get('Content-Type', 'image/jpeg')
        response = HttpResponse(resp.content, content_type=content_type)
        response['Cache-Control'] = 'public, max-age=86400'
        return response
    except Exception as e:
        logger.warning(f'image proxy failed: {e}')
        return HttpResponse(status=502, content=str(e))
