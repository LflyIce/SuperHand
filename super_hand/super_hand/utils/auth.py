import os

from super_hand.temu_api import TemuClient


def _require_env(name: str) -> str:
    value = os.getenv(name, "").strip()
    if not value:
        raise RuntimeError(f"Missing required environment variable: {name}")
    return value


def build_client() -> TemuClient:
    app_key = _require_env("TEMU_APP_KEY")
    app_secret = _require_env("TEMU_APP_SECRET")
    access_token = _require_env("TEMU_ACCESS_TOKEN")
    base_url = os.getenv("TEMU_BASE_URL", "https://openapi-b-global.temu.com").strip()
    return TemuClient(app_key, app_secret, access_token, base_url)


if __name__ == "__main__":
    client = build_client()
    print(client.auth.get_access_token_info())
