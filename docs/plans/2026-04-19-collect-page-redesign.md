# CollectPage 改造实施计划
> **Goal:** 修复缩略图、增加删除功能、美化页面修复溢出
> **Tech Stack:** Next.js 14 + Antd 6 + TypeScript + Django

### Task 1: 后端 - list_collected 加主图 + 删除接口
**Files:**
- Modify: `super_hand/utils/collect_store.py` — `list_collected()` 加 `main_image` 字段
- Modify: `super_hand/api_views/collect.py` — 新增 `collect_delete` 和 `collect_batch_delete`
- Modify: `super_hand/super_hand/urls.py` — 注册新路由

**Step 1:** `collect_store.list_collected()` 从 data 中提取 `main_images[0]` 作为 `image` 字段
**Step 2:** 新增 `delete_collected(collect_id)` 函数，删除对应 json 文件
**Step 3:** 新增 `delete_collected_batch(collect_ids)` 批量删除
**Step 4:** `collect.py` 新增 `collect_delete` 视图（DELETE /api/collect/delete/?collect_id=xxx）
**Step 5:** `collect.py` 新增 `collect_batch_delete` 视图（POST /api/collect/batch-delete/）
**Step 6:** urls.py 注册路由
**Step 7:** curl 验证接口

### Task 2: 前端 - CollectPage 全面改造
**Files:**
- Modify: `web/src/components/CollectPage.tsx` — 缩略图修复 + 删除功能 + UI重构
- Modify: `web/src/app/globals.css` — 修复溢出、美化样式

**Step 1:** 修复缩略图 — normalizeHistory 读取 `image` 字段，走 image-proxy
**Step 2:** 添加 rowSelection + selectedRowKeys 状态
**Step 3:** 添加单条删除（Popconfirm）和批量删除按钮
**Step 4:** 重构 hero-panel 为紧凑单栏头部，去掉 grid 双栏
**Step 5:** 修复 Table 列宽溢出 — 给操作列固定宽度，标题列 ellipsis
**Step 6:** 美化 stats 区域和 batch-bar
**Step 7:** npm run build 验证
**Step 8:** systemctl restart superhand-web
