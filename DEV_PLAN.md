# SuperHand 开发计划

## 项目现状分析

### 已完成
- **TEMU API SDK** (`temu_api/`): BaseClient 签名、请求框架已完成
  - auth.py: 认证
  - product.py: 商品管理（列表、SKU、类目、属性、品牌、库存等）— 非常完善
  - order.py: 订单管理
  - fulfillment.py: 履约/发货
  - logistics.py: 物流
  - ads.py: 广告
  - price.py: 价格
  - promotion.py: 促销
  - aftersales.py: 售后
- **1688 爬虫** (`scrapers/spiders/itemDetail.py`): 商品详情抓取已完成
- **Django 后端**: 基础框架 + 商品详情 API

### 需要完善的
1. **README.md** — 当前是 Gitee 默认模板，需要重写
2. **Django API 层** — 只有 item_detail_api，需要补充更多接口
3. **配置管理** — 缺少 .env.example、requirements.txt
4. **采集→上架流程** — 1688采集后一键上架到 TEMU 的流程未打通
5. **错误处理** — base_client.py 的错误处理较简单
6. **日志系统** — 缺少统一日志配置

## 开发任务

### Task 1: README.md 完善
- 项目介绍、架构图、功能列表
- 快速开始指南（环境变量、安装、运行）
- API 文档索引
- 参考竞品说明

### Task 2: 项目工程化
- requirements.txt
- .env.example（TEMU 凭证）
- .gitignore 完善
- pytest 基础测试框架

### Task 3: Django API 补充
基于已有 SDK，补充以下 REST API：
- 商品管理: 列表查询、类目查询、属性模板查询
- 订单管理: 订单列表、订单详情
- 库存管理: 查询、更新
- 采集上架: 1688采集 → TEMU 上架流程

### Task 4: 采集上架流程
核心功能：1688商品 → TEMU商品
1. 输入1688商品ID/URL
2. 抓取商品信息（已有）
3. 智能映射到 TEMU 类目
4. 转换图片/属性/SKU
5. 调用 TEMU API 上架

## 约束
- 分支: dev-enhance（已创建）
- 保护原始代码，不删除已有功能
- Python 3.10+
- TEMU 半托管模式
