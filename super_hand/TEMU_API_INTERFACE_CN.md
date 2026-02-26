# Temu API Django 接口文档

## 1. 概述

本项目已提供基于 `super_hand/temu_api` 的 Django 网关接口，用于统一调用 Temu OpenAPI 方法。  
当前自动识别到：

- 模块数：9
- 方法数：91
- 模块列表：`auth`、`ads`、`aftersales`、`order`、`logistics`、`promotion`、`price`、`product`、`fulfillment`

## 2. 环境变量

调用前需配置以下环境变量：

- `TEMU_APP_KEY`
- `TEMU_APP_SECRET`
- `TEMU_ACCESS_TOKEN`
- `TEMU_BASE_URL`（可选，默认：`https://openapi-b-global.temu.com`）

## 3. 接口清单

### 3.1 获取方法目录

- URL：`GET /api/temu/methods/`
- 说明：返回全部模块、方法名、独立 URL、对应 action、参数要求（必填/可选）和注释文档。

响应示例（节选）：

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "total_methods": 91,
    "modules": {
      "product": {
        "method_count": 43,
        "methods": [
          {
            "method": "cats_get",
            "url": "/api/temu/product/cats_get/",
            "action": "bg.local.goods.cats.get",
            "required_args": ["parent_cat_id"],
            "optional_args": ["language"],
            "supports_extra_kwargs": true
          }
        ]
      }
    }
  }
}
```

### 3.2 调用 Temu 方法

- URL：`POST /api/temu/invoke/`
- `Content-Type`：`application/json`
- 说明：通过 `module + method + params` 动态调用对应 `temu_api` 方法。

请求体格式：

```json
{
  "module": "product",
  "method": "cats_get",
  "params": {
    "parent_cat_id": 0,
    "language": "zh-Hans"
  }
}
```

### 3.3 独立方法 URL 调用（新增）

- URL 规则：`POST /api/temu/{module}/{method}/`
- 说明：每个方法都有独立 endpoint，便于前端按业务能力直接对接。
- 示例（调用 `product.cats_get`）：
  - URL：`POST /api/temu/product/cats_get/`
  - 请求体：

```json
{
  "parent_cat_id": 0,
  "language": "zh-Hans"
}
```

也支持与统一网关一致的 `params` 包裹格式：

```json
{
  "params": {
    "parent_cat_id": 0,
    "language": "zh-Hans"
  }
}
```

响应格式：

```json
{
  "code": 0,
  "message": "ok",
  "data": {}
}
```

## 4. 调用示例

PowerShell 示例：

```powershell
$body = @{
  module = "product"
  method = "cats_get"
  params = @{
    parent_cat_id = 0
    language = "zh-Hans"
  }
} | ConvertTo-Json -Depth 8

Invoke-RestMethod `
  -Uri "http://127.0.0.1:8000/api/temu/invoke/" `
  -Method Post `
  -ContentType "application/json" `
  -Body $body
```

## 5. 错误码

- `code=0`：成功
- `code=400`：参数错误（缺少参数、JSON 格式错误、参数类型错误）
- `code=404`：模块或方法不存在
- `code=500`：服务端错误（含环境变量缺失、第三方请求异常等）

## 6. 设计说明

- 保留统一网关 `/api/temu/invoke/`，用于通用调试与快速接入。
- 新增独立 URL 方案 `/api/temu/{module}/{method}/`，用于前端按接口粒度调用。
- 独立 URL 自动生成，无需手写 91 个视图函数。
- 参数名请以 `/api/temu/methods/` 返回内容为准。
- 传参仅支持关键字参数（`kwargs`）方式。
