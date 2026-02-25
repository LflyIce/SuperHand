import os


APP_KEY = os.getenv("TEMU_APP_KEY", "").strip()
APP_SECRET = os.getenv("TEMU_APP_SECRET", "").strip()
ACCESS_TOKEN = os.getenv("TEMU_ACCESS_TOKEN", "").strip()
BASE_URL = os.getenv("TEMU_BASE_URL", "https://openapi-b-global.temu.com").strip()


def validate() -> None:
    missing = [
        name
        for name, value in (
            ("TEMU_APP_KEY", APP_KEY),
            ("TEMU_APP_SECRET", APP_SECRET),
            ("TEMU_ACCESS_TOKEN", ACCESS_TOKEN),
        )
        if not value
    ]
    if missing:
        missing_vars = ", ".join(missing)
        raise RuntimeError(f"Missing required environment variables: {missing_vars}")
