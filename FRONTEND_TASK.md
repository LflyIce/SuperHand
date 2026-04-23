# SuperHand 前端改造任务

## 项目位置
- 前端：`/root/.openclaw/workspace/SuperHand/web/`
- 后端 API 基础 URL：`http://localhost:8000`（前端通过 Next.js rewrites 代理）
- 框架：Next.js 14 + React 18 + Ant Design 6 + TypeScript

## 当前结构
```
web/src/
  app/
    layout.tsx      — 主布局（侧边栏导航）
    page.tsx        — 主页面（tab切换）
    globals.css     — 全局样式
  components/
    PublishPage.tsx    — 一键上架（121行）
    ProductsPage.tsx   — 商品管理（1068行）
    OrdersPage.tsx     — 订单管理（398行）
    StockPage.tsx      — 库存管理（363行）
```

## 需要改造的内容

### 1. PublishPage 增强（一键上架页）
现在的 PublishPage 只支持输入 1688 商品 ID。需要增强：

- **URL 输入支持**：输入框同时支持商品 ID 和完整 URL（如 https://detail.1688.com/offer/123456.html），自动从 URL 提取 ID
- **采集预览卡片**：点击"预览"后，展示完整预览：
  - 左侧：1688 商品信息（标题、主图轮播、价格、SKU 列表、属性列表）
  - 右侧：TEMU 映射结果（推荐类目、映射标题、映射图片数量、SKU 映射数量）
- **类目选择**：预览中允许用户从推荐类目中选择/切换
- **确认上架按钮**：选择类目后，点击"确认上架"调用 POST /api/publish/

### 2. 新增 CollectPage（采集管理页）
新增一个"采集管理"页面，替换或并列现有菜单：

- **采集历史列表**（表格）：
  - 列：缩略图、1688标题、商品ID、采集时间、来源（插件/URL）、状态（待处理/已预览/已上架/失败）
  - 数据来源：GET /api/collect/preview/ （或后端需要新接口）
- **批量状态展示**：展示从 Chrome 插件批量采集的结果
- **操作**：每行可以"预览映射"或"一键上架"

### 3. 菜单更新
在 layout.tsx / page.tsx 的侧边栏菜单中增加"采集管理"项：
- 一键上架（RocketOutlined）
- 采集管理（新增，CloudDownloadOutlined 或 AppstoreOutlined）
- 商品管理
- 订单管理
- 库存管理

## 后端 API 参考

### 已有接口
- `POST /api/collect/html/` — 接收 HTML 采集数据
  - Body: `{ "offer_id": "xxx", "html": "...", "url": "..." }`
  - 返回: `{ code: 0, data: { collect_id, alibaba: {...}, temu_category, mapped_title, mapped_images, mapped_sku_count, mapped_attributes } }`

- `POST /api/collect/batch/` — 批量采集
  - Body: `{ "items": [{ "offer_id": "xxx", "html": "..." }] }`

- `GET /api/collect/preview/?item_id=xxx` — 预览采集结果

- `GET /api/publish/preview/?item_id=xxx` — 预览上架映射
  - 返回: `{ code: 0, data: { alibaba: {...}, temu_category: {...}, mapped_title, mapped_images, mapped_sku_count, mapped_attributes } }`

- `POST /api/publish/` — 确认上架
  - Body: `{ "item_id": "xxx", "target_category_id": 123 }`
  - 返回: `{ code: 0, data: { success, goods_id, step, warnings } }`

### 注意
- 后端 Django 运行在 8000 端口
- 前端 Next.js 的 next.config.js 已配置 API 代理（需要确认）
- 所有接口返回格式：`{ code: 0, message: "ok", data: {...} }`

## 设计风格
- 使用 Ant Design 6 组件（Card, Table, Descriptions, Image, Tag, Button 等）
- 当前是白色清爽风格，保持一致
- 响应式布局
- CSS 用 style inline 或 globals.css 里的 `.sh-*` 前缀类

## 约束
- 不要修改后端代码
- 不要安装新依赖（antd, next, react 已经有了）
- 保持 TypeScript
- 修改后确保能 `npm run build` 成功
