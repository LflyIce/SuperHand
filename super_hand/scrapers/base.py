import json

from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods

from scrapers.spiders.itemDetail import get_item_detail


def _parse_json_body(request) -> dict:
    if not request.body:
        return {}
    try:
        return json.loads(request.body.decode("utf-8"))
    except json.JSONDecodeError as exc:
        raise ValueError("Request body is not valid JSON") from exc


@csrf_exempt
@require_http_methods(["GET", "POST"])
def item_detail_api(request):
    try:
        body = {}
        if request.method == "POST":
            content_type = request.headers.get("Content-Type", "")
            if "application/json" in content_type:
                body = _parse_json_body(request)
            else:
                body = request.POST.dict()

        item_id = request.GET.get("item_id") or body.get("item_id")
        cookie_str = request.GET.get("cookie_str") or body.get("cookie_str")
        timeout_raw = request.GET.get("timeout") or body.get("timeout")
        cookies = body.get("cookies")

        if not item_id:
            return JsonResponse(
                {"code": 400, "message": "item_id is required"},
                status=400,
                json_dumps_params={"ensure_ascii": False},
            )

        timeout = 10
        if timeout_raw not in (None, ""):
            try:
                timeout = int(timeout_raw)
            except (TypeError, ValueError):
                return JsonResponse(
                    {"code": 400, "message": "timeout must be an integer"},
                    status=400,
                    json_dumps_params={"ensure_ascii": False},
                )

        if cookies is not None and not isinstance(cookies, dict):
            return JsonResponse(
                {"code": 400, "message": "cookies must be an object"},
                status=400,
                json_dumps_params={"ensure_ascii": False},
            )

        item = get_item_detail(
            item_id=str(item_id),
            cookies=cookies,
            cookie_str=cookie_str,
            timeout=timeout,
        )
        return JsonResponse(
            {"code": 0, "message": "ok", "data": item.__dict__},
            json_dumps_params={"ensure_ascii": False},
        )
    except ValueError as exc:
        return JsonResponse(
            {"code": 400, "message": str(exc)},
            status=400,
            json_dumps_params={"ensure_ascii": False},
        )
    except RuntimeError as exc:
        return JsonResponse(
            {"code": 429, "message": str(exc)},
            status=429,
            json_dumps_params={"ensure_ascii": False},
        )
    except Exception as exc:
        return JsonResponse(
            {"code": 500, "message": str(exc)},
            status=500,
            json_dumps_params={"ensure_ascii": False},
        )


if __name__ == "__main__":
    item = get_item_detail("1017147276055")
    print(json.dumps(item.__dict__, ensure_ascii=False, indent=2))
