# SuperHand 前端优化实现计划

> **For agent:** REQUIRED SUB-SKILL: Use Section 4 or Section 5 to implement this plan.
> **Goal:** 优化 SuperHand 三个管理模块的 UI 样式、数据展示、修复点击冒泡 bug
> **Architecture:** Next.js + React + Ant Design 6，纯前端改动，不涉及后端
> **Tech Stack:** TypeScript, Ant Design 6, CSS Variables (Linear/Stripe 风格)

## Task 1: 修复点击冒泡 bug（3个页面）

**Files:**
- Modify: `web/src/components/ProductsPage.tsx`
- Modify: `web/src/components/OrdersPage.tsx`
- Modify: `web/src/components/StockPage.tsx`

**问题：** `onRow` 设置了 `onClick` 打开详情弹窗，但图片点击会冒泡触发弹窗

**修复方案：** 在图片/操作按钮的 `onClick` 中加 `e.stopPropagation()`

**ProductsPage.tsx 修改点：**
- 图片列的 `render` 中，给外层 `div` 加 `onClick={e => e.stopPropagation()}`
- 操作列的删除按钮已有 `stopPropagation`，确认没问题

**OrdersPage.tsx 修改点：**
- 商品列中 `img` 标签没有阻止冒泡，需要给外层 `div` 加 `onClick={e => e.stopPropagation()}`

**StockPage.tsx 修改点：**
- 商品列中 `img` 和外层 `div` 没有阻止冒泡，需要加 `onClick={e => e.stopPropagation()}`
- 操作列按钮也需要加 `onClick={e => e.stopPropagation()}`

## Task 2: 商品管理模块优化

**Files:**
- Modify: `web/src/components/ProductsPage.tsx`

### 2a. 增加 TypeScript 接口字段

在 `Product` 接口中添加缺失字段：
```typescript
interface Product {
  goodsId: number;
  goodsName: string;
  thumbUrl: string;
  price: number;
  currency: string;
  status4VO: number;
  skuIdList: number[];
  quantity: number;
  catId: number;
  retailPrice?: { amount: string; currency: string };
  listPrice?: { amount: string; currency: string } | null;
  createMicroTime?: number;  // 创建时间（毫秒时间戳）
  goodsSn?: string;           // 商品编号
  categoryId?: number;        // 类目ID
  categoryIdPath?: number[];  // 类目路径
  mainImage?: string;         // 主图
}
```

### 2b. 增加表格列

在 `columns` 数组中增加以下列：

1. **商品ID** — `goodsId`，code 样式，width: 80
2. **库存** — `quantity`，数字样式（低库存橙色/红色预警），width: 70
3. **原价** — `listPrice?.amount`，删除线样式，width: 90
4. **创建时间** — `createMicroTime`，格式化显示，width: 140

调整列顺序：商品 → 商品ID → 价格 → 原价 → 库存 → 状态 → SKU → 创建时间 → 操作

### 2c. 增加查询条件

在筛选栏中增加：
- **类目筛选**：调用 `/api/temu/categories/?parent_cat_id=0` 获取一级类目，用 Select 组件展示
- 搜索框宽度适当增加

### 2d. 统计卡片修复

当前统计卡片统计的是当前页数据（不准），应该使用服务端返回的 `total`。
- 商品总数：直接用 `total`
- 在售/下架/草稿数量：这些是当前页的过滤结果，暂时保留但标注"当前页"
- 或者更好的方案：去掉统计卡片中的在售/下架/草稿（因为不同 Tab 本身就是按状态筛选的），只保留总数 + 当前筛选结果数

## Task 3: 订单管理模块优化

**Files:**
- Modify: `web/src/components/OrdersPage.tsx`

### 3a. 增加表格列

1. **金额** — `orderList[0]?.orderAmount?.amount` + `orderAmount?.currencyCode`，多个子单金额求和，width: 100
2. **地区** — `parentOrderMap.regionId`，用数字显示或映射，width: 80
3. **发货方式** — `parentOrderMap.shippingMethod`，映射显示（1=海运/2=空运等），width: 80

### 3b. 优化筛选栏

- 将原生 `<input type="date">` 替换为 Ant Design 的 `DatePicker` 组件（需要 import）
- 统一样式，与整体设计语言一致

### 3c. 详情弹窗增强

- 增加金额汇总（所有子单金额求和）
- 增加地区、发货方式显示

## Task 4: 库存管理模块优化

**Files:**
- Modify: `web/src/components/StockPage.tsx`

### 4a. 增加表格列

1. **商品ID** — `goodsId`，code 样式，width: 80
2. **商品状态** — `status4VO`，用 Tag 展示（复用 STATUS_MAP），width: 80

### 4b. 增加统计卡片

在搜索栏上方增加统计卡片行（与商品/订单模块一致）：
- SKU 总数：`total`
- 低库存预警（stock < 10）：从当前页数据统计
- 零库存：从当前页数据统计

## Task 5: 全局样式微调

**Files:**
- Modify: `web/src/app/globals.css`

- 表格行高优化：padding 适当紧凑
- Tag 组件样式微调：确保所有状态颜色一致
- 确保 Image 组件的预览不会触发冒泡（Ant Design Image 自带预览功能，需要 `preview={false}` 或在点击时阻止）

## Task 6: 构建测试

**Steps:**
1. `cd /root/.openclaw/workspace/SuperHand/web && npm run build`
2. 确认无 TypeScript 编译错误
3. 重启服务验证页面正常

## 注意事项

- 所有日期格式化使用 `toLocaleString('zh-CN')`
- 货币符号根据 `currency` 字段判断
- 保持现有的 CSS Variables 设计系统
- 不修改后端代码
- Ant Design 6 的 DatePicker 在 antd 包中直接引入
