# Super Hand

This repository contains:

- A minimal Django project scaffold (`manage.py`, `super_hand/settings.py`)
- A local Temu OpenAPI client package (`super_hand/temu_api`)
- A 1688 product detail scraper (`scrapers/spiders/itemDetail.py`)

## Requirements

- Python 3.9+
- Packages: `django`, `requests`, `debugpy`

Install dependencies:

```bash
pip install django requests debugpy
```

## Environment Variables

The Temu test scripts and auth helper read credentials from environment variables:

- `TEMU_APP_KEY`
- `TEMU_APP_SECRET`
- `TEMU_ACCESS_TOKEN`
- `TEMU_BASE_URL` (optional, default: `https://openapi-b-global.temu.com`)

PowerShell example:

```powershell
$env:TEMU_APP_KEY="your_app_key"
$env:TEMU_APP_SECRET="your_app_secret"
$env:TEMU_ACCESS_TOKEN="your_access_token"
$env:TEMU_BASE_URL="https://openapi-b-global.temu.com"
```

## Run

Check Django project:

```bash
python manage.py check
```

Run Temu API sample:

```bash
python -m super_hand.test_api.TestApi
```

Run signed request sample:

```bash
python -m super_hand.test_api.TestRequestwithSign
```

Run scraper sample:

```bash
python scrapers/base.py
```

## Notes

- `super_hand/temu_api` now uses package-relative imports to avoid conflicts with any externally installed `temu_api` package.
- Do not commit real API credentials.
