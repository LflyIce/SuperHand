import os


APP_KEY = os.getenv("TEMU_APP_KEY", "4ebbc9190ae410443d65b4c2faca981f").strip()
APP_SECRET = os.getenv("TEMU_APP_SECRET", "4782d2d827276688bf4758bed55dbdd4bbe79a79").strip()
ACCESS_TOKEN = os.getenv("TEMU_ACCESS_TOKEN", "uplyepsglnfhhropcgjh5e1i3lk8e28mmg8gkuuwnsofj6uve4o6v6wxphf").strip()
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
