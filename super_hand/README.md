# Super Hand

本仓库包含：

- 一个最小化的 Django 项目骨架（`manage.py`、`super_hand/settings.py`）
- 本地 Temu OpenAPI 客户端包（`super_hand/temu_api`）
- 1688 商品详情爬虫（`scrapers/spiders/itemDetail.py`）

## 环境要求

- Python 3.9+
- 依赖包：`django`、`requests`、`debugpy`

安装依赖：

```bash
pip install django requests debugpy
```

## 环境变量

Temu 测试脚本和认证辅助代码通过环境变量读取凭证：

- `TEMU_APP_KEY`
- `TEMU_APP_SECRET`
- `TEMU_ACCESS_TOKEN`
- `TEMU_BASE_URL`（可选，默认：`https://openapi-b-global.temu.com`）

PowerShell 示例：

```powershell
$env:TEMU_APP_KEY="4ebbc9190ae410443d65b4c2faca981f"
$env:TEMU_APP_SECRET="4782d2d827276688bf4758bed55dbdd4bbe79a79"
$env:TEMU_ACCESS_TOKEN="uplyepsglnfhhropcgjh5e1i3lk8e28mmg8gkuuwnsofj6uve4o6v6wxphf"
$env:TEMU_BASE_URL="https://openapi-b-global.temu.com"
```

## 运行方式

检查 Django 项目：

```bash
python manage.py check
```

运行 Temu API 示例：

```bash
python -m super_hand.test_api.TestApi
```

运行签名请求示例：

```bash
python -m super_hand.test_api.TestRequestwithSign
```

运行爬虫示例：

```bash
python scrapers/base.py
```

## 说明

- `super_hand/temu_api` 已改为包内相对导入，避免与系统已安装的 `temu_api` 包冲突。
- 不要提交真实的 API 密钥或访问令牌。
