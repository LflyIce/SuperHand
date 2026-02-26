import ast
import json
from functools import lru_cache
from pathlib import Path
from typing import Any, Dict, List

from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods

from super_hand.utils.auth import build_client


# Temu SDK 包装方法源码目录，用于动态生成方法目录。
API_SOURCE_DIR = Path(__file__).resolve().parent / "temu_api" / "api"


def _parse_json_body(request) -> Dict[str, Any]:
    """将请求体解析为 JSON。空请求体返回空字典。"""
    if not request.body:
        return {}
    try:
        return json.loads(request.body.decode("utf-8"))
    except json.JSONDecodeError as exc:
        raise ValueError("Request body is not valid JSON") from exc


def _arg_names(args_node: ast.arguments) -> List[str]:
    """提取函数参数名，排除 self。"""
    arg_list = [a.arg for a in args_node.args if a.arg != "self"]
    return arg_list


def _arg_defaults(args_node: ast.arguments) -> Dict[str, bool]:
    """根据默认值计算参数是否必填，返回 {参数名: 是否必填}。"""
    names = _arg_names(args_node)
    defaults = args_node.defaults or []
    required_count = len(names) - len(defaults)
    result: Dict[str, bool] = {}
    for idx, name in enumerate(names):
        result[name] = idx < required_count
    return result


def _extract_action_name(node: ast.FunctionDef) -> str:
    """提取方法上的 @action(\"...\") 值。"""
    for deco in node.decorator_list:
        if isinstance(deco, ast.Call) and getattr(deco.func, "id", None) == "action":
            if deco.args and isinstance(deco.args[0], ast.Constant) and isinstance(deco.args[0].value, str):
                return deco.args[0].value
    return ""


@lru_cache(maxsize=1)
def collect_temu_methods() -> Dict[str, Any]:
    """扫描 temu_api/api 目录并缓存模块/方法目录数据。"""
    modules: Dict[str, Any] = {}
    if not API_SOURCE_DIR.exists():
        return {"modules": modules, "total_methods": 0}

    for file_path in sorted(API_SOURCE_DIR.glob("*.py")):
        if file_path.name in {"__init__.py", "base.py"}:
            continue
        source = file_path.read_text(encoding="utf-8")
        tree = ast.parse(source)
        module_name = file_path.stem
        module_methods: List[Dict[str, Any]] = []

        for node in tree.body:
            if not isinstance(node, ast.ClassDef):
                continue
            for class_node in node.body:
                if not isinstance(class_node, ast.FunctionDef):
                    continue
                if class_node.name.startswith("_"):
                    continue

                args = _arg_names(class_node.args)
                required_map = _arg_defaults(class_node.args)
                required_args = [name for name in args if required_map.get(name)]
                optional_args = [name for name in args if not required_map.get(name)]
                action_name = _extract_action_name(class_node)
                doc = (ast.get_docstring(class_node) or "").strip()

                module_methods.append(
                    {
                        "method": class_node.name,
                        "action": action_name,
                        "required_args": required_args,
                        "optional_args": optional_args,
                        "supports_extra_kwargs": class_node.args.kwarg is not None,
                        "doc": doc,
                    }
                )

        modules[module_name] = {
            "class": module_name.capitalize(),
            "methods": module_methods,
            "method_count": len(module_methods),
        }

    total_methods = sum(info["method_count"] for info in modules.values())
    return {"modules": modules, "total_methods": total_methods}


@require_http_methods(["GET"])
def temu_method_catalog_api(request):
    """返回 Temu 方法目录，供前端联调和文档展示。"""
    data = collect_temu_methods()
    return JsonResponse(
        {"code": 0, "message": "ok", "data": data},
        json_dumps_params={"ensure_ascii": False},
    )


@csrf_exempt
@require_http_methods(["POST"])
def temu_invoke_api(request):
    """通用调用网关：按 module + method + params 动态调用 Temu 方法。"""
    try:
        body = _parse_json_body(request)
        module_name = (body.get("module") or "").strip()
        method_name = (body.get("method") or "").strip()

        if not module_name or not method_name:
            return JsonResponse(
                {"code": 400, "message": "module and method are required"},
                status=400,
                json_dumps_params={"ensure_ascii": False},
            )

        # 兼容两种参数格式：
        # 1) {"module","method","params": {...}}
        # 2) {"module","method", ...直接参数...}
        params = body.get("params", body)
        if not isinstance(params, dict):
            return JsonResponse(
                {"code": 400, "message": "params must be an object"},
                status=400,
                json_dumps_params={"ensure_ascii": False},
            )

        params = {k: v for k, v in params.items() if k not in {"module", "method", "params"}}

        client = build_client()
        module_obj = getattr(client, module_name, None)
        if module_obj is None:
            return JsonResponse(
                {"code": 404, "message": f"unknown module: {module_name}"},
                status=404,
                json_dumps_params={"ensure_ascii": False},
            )

        method_obj = getattr(module_obj, method_name, None)
        if method_obj is None or not callable(method_obj):
            return JsonResponse(
                {"code": 404, "message": f"unknown method: {module_name}.{method_name}"},
                status=404,
                json_dumps_params={"ensure_ascii": False},
            )

        response = method_obj(**params)
        return JsonResponse(
            {"code": 0, "message": "ok", "data": response},
            json_dumps_params={"ensure_ascii": False},
        )
    except RuntimeError as exc:
        # 常见于环境变量缺失等客户端初始化异常。
        return JsonResponse(
            {"code": 500, "message": str(exc)},
            status=500,
            json_dumps_params={"ensure_ascii": False},
        )
    except TypeError as exc:
        # 常见于传参不匹配（缺必填参数或传了未知参数）。
        return JsonResponse(
            {"code": 400, "message": f"invalid params: {exc}"},
            status=400,
            json_dumps_params={"ensure_ascii": False},
        )
    except ValueError as exc:
        return JsonResponse(
            {"code": 400, "message": str(exc)},
            status=400,
            json_dumps_params={"ensure_ascii": False},
        )
    except Exception as exc:
        return JsonResponse(
            {"code": 500, "message": str(exc)},
            status=500,
            json_dumps_params={"ensure_ascii": False},
        )
