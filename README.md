# SuperHand 🖐️

> TEMU 半托管 + 1688 采集一站式管理工具

[![Python](https://img.shields.io/badge/Python-3.10+-blue.svg)](https://python.org)
[![Django](https://img.shields.io/badge/Django-5.x-green.svg)](https://djangoproject.com)
[![License](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

## 📖 项目介绍

SuperHand 是一个面向 TEMU 半托管卖家的全流程管理工具，核心解决**采集 → 上架 → 订单 → 发货**的完整链路。

### 核心功能

#### 🔍 1688 商品采集
- 输入 1688 商品 ID/URL，一键抓取商品详情
- 获取：标题、SKU、价格、主图、详情图、规格属性、包装信息
- 返回结构化数据，支持直接映射到 TEMU 上架格式

#### 🛍️ TEMU 商品管理
- 商品列表查询（在售/下架/草稿/已删除）
- SKU 列表及变体管理
- 类目查询与属性模板获取
- 商品新增 / 编辑 / 删除
- 库存查询与更新
- 品牌商标查询
- 违规词预检查
- 合规信息管理

#### 📦 TEMU 订单管理
- 订单列表查询（支持多条件筛选）
- 订单详情与物流信息
- 半托管订单管理

#### 🚚 TEMU 发货与物流
- 发货单管理（创建/取消/查询）
- 物流公司查询与匹配
- 包裹管理
- 半托管物流（发货/面单/仓库）

#### 💰 价格管理
- SKU 供货价查询
- 核价单查询与审核
- 全量调价管理

#### 📢 广告管理
- 广告查询/创建/修改
- ROAS 预测
- 广告数据报表

#### 🎁 促销管理
- 促销活动管理

#### 🔄 售后管理
- 售后订单处理

## 🏗️ 项目架构

```
SuperHand/
├── super_hand/                  # Django 项目
│   ├── settings.py              # Django 配置
│   ├── urls.py                  # URL 路由
│   ├── temu_api/                # TEMU Open API SDK
│   │   ├── __init__.py          # TemuClient 入口
│   │   ├── utils/
│   │   │   ├── base_client.py   # API 基类（签名、请求）
│   │   │   ├── helpers.py       # 工具函数
│   │   │   └── api_response.py  # 响应封装
│   │   └── api/                 # 业务模块
│   │       ├── auth.py          # 认证
│   │       ├── product.py       # 商品管理
│   │       ├── order.py         # 订单管理
│   │       ├── fulfillment.py   # 履约管理
│   │       ├── logistics.py     # 物流管理
│   │       ├── ads.py           # 广告管理
│   │       ├── price.py         # 价格管理
│   │       ├── promotion.py     # 促销管理
│   │       └── aftersales.py    # 售后管理
│   ├── scrapers/                # 爬虫模块
│   │   ├── base.py              # Django API 入口
│   │   └── spiders/
│   │       └── itemDetail.py    # 1688 商品详情爬虫
│   └── utils/
│       └── auth.py              # 凭证构建工具
├── api.md                       # TEMU API 完整文档
├── manage.py
├── requirements.txt
└── .env.example
```

## 🚀 快速开始

### 1. 环境准备

```bash
# 克隆项目
git clone https://github.com/LflyIce/SuperHand.git
cd SuperHand

# 创建虚拟环境
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate

# 安装依赖
pip install -r requirements.txt
```

### 2. 配置环境变量

```bash
cp .env.example .env
# 编辑 .env 填入你的 TEMU 开发者凭证
```

需要的环境变量：

| 变量 | 说明 | 获取方式 |
|---|---|---|
| `TEMU_APP_KEY` | 应用 Key | [TEMU 开发者平台](https://seller.kuajingmaihuo.com/) |
| `TEMU_APP_SECRET` | 应用密钥 | 同上 |
| `TEMU_ACCESS_TOKEN` | 访问令牌 | 同上 |
| `TEMU_BASE_URL` | API 地址 | 默认 `https://openapi-b-global.temu.com` |

### 3. 启动服务

```bash
# Django 开发服务器
python manage.py runserver 0.0.0.0:8000

# 或使用 Django API
python manage.py shell
>>> from super_hand.utils.auth import build_client
>>> client = build_client()
>>> result = client.product.goods_list_query(page_no=1, page_size=10, goods_search_type=1)
>>> print(result)
```

## 📡 API 接口

### 1688 采集

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | `/api/item/detail` | 获取1688商品详情 |

**请求示例：**
```json
{
  "item_id": "723456789012",
  "cookie_str": "你的1688登录Cookie（可选）"
}
```

### TEMU 商品管理

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/temu/products` | 商品列表 |
| GET | `/api/temu/categories` | 类目查询 |
| GET | `/api/temu/product/template` | 属性模板 |
| POST | `/api/temu/product/add` | 新增商品 |

### TEMU 订单管理

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/temu/orders` | 订单列表 |

### 一键上架

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | `/api/publish/` | 1688商品一键上架到TEMU |
| GET | `/api/publish/preview/` | 预览映射结果（不上架） |

## 🔧 TEMU API SDK 使用

```python
from super_hand.utils.auth import build_client

client = build_client()

# 查询商品列表
products = client.product.goods_list_query(
    page_no=1, page_size=20, goods_search_type=1
)

# 查询类目
categories = client.product.cats_get(parent_cat_id=0)

# 推荐1688商品到TEMU类目
recommend = client.product.category_recommend(goods_name="手机壳")

# 查询订单
orders = client.order.list(page_no=1, page_size=20)

# 更新库存
result = client.product.stock_edit(
    goods_id=123456,
    sku_stock_change_list=[
        {"skuId": 789, "stockDiff": 10}
    ]
)
```

## 📋 TEMU API 参考

完整 API 文档见 [api.md](api.md)，涵盖以下服务模块：

- **Goods** — 商品 CRUD、类目、属性、品牌、库存、价格
- **SemiManaged** — 半托管订单、物流、发货、虚拟库存
- **ShipOrder** — 发货单、物流匹配、包裹、发货台
- **PurchaseOrder** — 采购单管理
- **Ad** — 广告投放
- **Mall** — 店铺信息
- **Logistics** — 物流公司
- **JIT** — JIT 模式

## 🎯 与竞品对比

| 功能 | SuperHand | 妙手 | 店小秘 |
|---|---|---|---|
| 1688 采集 | ✅ | ✅ | ✅ |
| TEMU 半托管 | ✅ | ❌ | ✅ |
| 商品管理 | ✅ | ✅ | ✅ |
| 订单管理 | ✅ | ✅ | ✅ |
| 自动上架 | 🔧 开发中 | ✅ | ✅ |
| 本地部署 | ✅ 开源 | ❌ SaaS | ❌ SaaS |
| 免费使用 | ✅ | 💰 付费 | 💰 付费 |
| API 开放 | ✅ | ❌ | ❌ |

## 🛠️ 技术栈

- **Python 3.10+**
- **Django 5.x** — Web 框架
- **Requests** — HTTP 客户端
- **TEMU Open API** — 半托管/全托管接口

## 📝 开发路线

- [x] TEMU API SDK 基础框架
- [x] 1688 商品详情爬虫
- [x] 商品管理 API
- [x] 订单管理 API
- [x] 物流/发货 API
- [x] 价格/广告/售后 API
- [x] 1688→TEMU 一键上架（预览 + 上架）
- [ ] Web 管理界面（Next.js 前端）
- [ ] 批量操作支持
- [ ] 标题自动翻译（中→英）
- [ ] SKU 规格自动匹配
- [ ] 数据看板

## 📄 License

MIT

## 🤝 贡献

欢迎提交 Issue 和 PR！

1. Fork 本仓库
2. 创建特性分支 (`git checkout -b feature/amazing-feature`)
3. 提交代码 (`git commit -m 'Add amazing feature'`)
4. 推送分支 (`git push origin feature/amazing-feature`)
5. 提交 Pull Request
