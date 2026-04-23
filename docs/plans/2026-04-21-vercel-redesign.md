# SuperHand Vercel-Style Frontend Redesign

> **For agent:** REQUIRED SUB-SKILL: Use Section 4 or Section 5 to implement this plan.
> **Goal:** 将 SuperHand 前端重设计为纯 Vercel 风格 — 极致黑白灰、shadow-as-border、Geist 字体、gallery 式留白。
> **Architecture:** 单页 Next.js 应用，antd 组件 + 全局 CSS 覆盖。所有样式集中在 globals.css，组件内联样式最小化。
> **Tech Stack:** Next.js 14, antd 5, CSS (globals.css), DM Sans + Noto Sans SC 字体

## Design Tokens

- **主背景**: #ffffff (纯白)
- **侧边栏**: #171717 (Vercel Black)
- **主文字**: #171717
- **副文字**: #4d4d4d
- **弱文字**: #808080
- **边框**: shadow-as-border `0px 0px 0px 1px rgba(0,0,0,0.08)` 替代 border
- **卡片阴影**: `rgba(0,0,0,0.08) 0px 0px 0px 1px, rgba(0,0,0,0.04) 0px 2px 2px`
- **圆角**: 6px (按钮), 8px (卡片), 12px (图片)
- **字体**: DM Sans (英文) + Noto Sans SC (中文)
- **字重**: 400 (正文), 500 (UI), 600 (标题)
- **Accent**: #171717 (主按钮黑底白字)
- **Focus**: hsla(212, 100%, 48%, 1)

---

### Task 1: Rewrite globals.css — Design System Foundation

**Files:**
- Modify: `web/src/app/globals.css`

**Step 1:** Rewrite entire globals.css with Vercel design system:
- CSS variables matching Vercel tokens (colors, shadows, radii, spacing)
- Font: DM Sans with negative letter-spacing at display sizes
- Sidebar: #171717 background, minimal hover states, Geist-style menu items
- Cards: shadow-as-border technique, no CSS borders
- Table overrides: minimal, clean, white background, subtle row hover
- Antd overrides: buttons (black primary), tags (pill badges), inputs (shadow borders)
- Stats cards: large numbers + small labels, no colored backgrounds
- Preview grid: align-items start, clean spacing
- Pagination, modal, descriptions overrides

**Step 2:** Run `cd web && npm run build` to verify no CSS errors.

**Step 3:** Commit: `git commit -m "style: Vercel design system foundation"`

---

### Task 2: Redesign CollectPage.tsx

**Files:**
- Modify: `web/src/components/CollectPage.tsx`

**Step 1:** Rewrite CollectPage with Vercel aesthetics:
- Header: minimal — "采集管理" title in 24px weight 600, no eyebrow, stats as inline pills
- Stats: remove card wrapper, use inline metric display (大数字 + 小标签)
- Toolbar: ghost-style buttons, subtle count text
- Table: clean with shadow-as-border card wrapper
- Thumbnails: 40x40, 8px radius, subtle shadow
- Action buttons: ghost style (预览), black primary (上架), minimal danger (删除)
- Remove all colored backgrounds on stats, keep pure B&W

**Step 2:** Run build to verify.

**Step 3:** Commit: `git commit -m "style: CollectPage Vercel redesign"`

---

### Task 3: Redesign publishShared.tsx (Preview Panel)

**Files:**
- Modify: `web/src/components/publishShared.tsx`

**Step 1:** Rewrite PublishPreviewPanel:
- Two-column grid with `align-items: start`
- Left card "1688 商品信息": clean title, pill tags for metadata, image carousel with 12px radius, SKU list as minimal cards with shadow borders, scrollable (max-height 50vh)
- Right card "TEMU 映射结果": category select, mapped info as key-value rows, image grid with shadow borders
- Both cards: white bg, shadow-as-border, no CSS border
- Tags: pill badges (9999px radius), subtle gray/blue backgrounds
- Remove all inline styles that should be in CSS, use className instead

**Step 2:** Run build to verify.

**Step 3:** Commit: `git commit -m "style: Preview panel Vercel redesign"`

---

### Task 4: Redesign page.tsx (Layout & Sidebar)

**Files:**
- Modify: `web/src/app/page.tsx`

**Step 1:** Update layout:
- Sidebar: #171717, logo clean (🖐 emoji + "SuperHand" text + "TEMU 半托管" sub), menu items minimal
- Menu active state: white text + subtle left indicator
- Footer: version number in muted text
- Main area: generous padding (32px), white background
- Page transitions: subtle fade-in

**Step 2:** Run build to verify.

**Step 3:** Commit: `git commit -m "style: Layout and sidebar Vercel redesign"`

---

### Task 5: Update Remaining Pages (OrdersPage, ProductsPage, StockPage, PublishPage)

**Files:**
- Modify: `web/src/components/PublishPage.tsx`
- Modify: `web/src/components/OrdersPage.tsx`
- Modify: `web/src/components/ProductsPage.tsx`
- Modify: `web/src/components/StockPage.tsx`

**Step 1:** Apply Vercel style to all pages:
- Remove all colored backgrounds, gradients, glow effects
- Use shadow-as-border for cards
- Stats cards: white bg, large number, small label, no icons
- Tables: clean, minimal, white card wrapper
- Buttons: black primary, ghost secondary
- Tags: pill badges only
- Consistent spacing: 24px gaps, 16px padding in cards

**Step 2:** Run build to verify.

**Step 3:** Commit: `git commit -m "style: All pages Vercel redesign"`

---

### Task 6: Final Build & Deploy

**Step 1:** Run full build: `cd web && npm run build`
**Step 2:** Verify all pages render without errors
**Step 3:** Restart service on port 3001
**Step 4:** Commit all remaining changes

---

## Execution Notes
- Each task is independent in files but sequential in design consistency
- Tasks 2-5 can be parallelized if needed (different files)
- Task 1 must complete first (CSS foundation)
- Keep all component interfaces/props/types unchanged
- All functionality must remain identical
