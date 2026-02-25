import json
import os
import time

import requests

try:
    from . import TestSign as testSign
except ImportError:
    import TestSign as testSign


def _require_env(name: str) -> str:
    value = os.getenv(name, "").strip()
    if not value:
        raise RuntimeError(f"Missing required environment variable: {name}")
    return value


def main() -> None:
    app_secret = _require_env("TEMU_APP_SECRET")
    app_key = _require_env("TEMU_APP_KEY")
    access_token = _require_env("TEMU_ACCESS_TOKEN")
    base_url = os.getenv("TEMU_BASE_URL", "https://openapi-b-global.temu.com").strip()

    url = f"{base_url.rstrip('/')}/openapi/router?app_secret={app_secret}"
    api_type = "bg.local.goods.template.get"
    version = "V1"
    data_type = "JSON"
    timestamp = int(time.time())

    common_params = {
        "app_key": app_key,
        "data_type": data_type,
        "access_token": access_token,
        "timestamp": timestamp,
        "type": api_type,
        "version": version,
    }

    request_params = {
        "language": "zh-Hans",
        "catId": 25536,
    }

    before_sign_request = {**common_params, **request_params}
    sign = testSign.api_sign_method(app_secret, before_sign_request)

    headers = {
        "Content-Type": "application/json",
    }

    request_payload = {
        **before_sign_request,
        "sign": sign,
    }

    response = requests.post(url, headers=headers, data=json.dumps(request_payload), timeout=30)

    try:
        response_json = response.json()
        print(json.dumps(response_json, indent=4, ensure_ascii=False))
    except json.JSONDecodeError:
        print("Response is not in JSON format:")
        print(response.text)


if __name__ == "__main__":
    main()
