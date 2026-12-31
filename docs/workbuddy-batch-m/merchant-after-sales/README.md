# 批M：商家端售后处理 + 退款审核

uni-app + Vue 3 (`<script setup>`) + TypeScript 实现，样式全部使用 CSS 变量，图标为线型 SVG（mask 实现，继承文字颜色，无 emoji）。

## 文件清单

| 文件 | 用途 |
| --- | --- |
| `types/after-sales.ts` | 统一类型定义：售后状态枚举、售后类型枚举、中文映射、状态色板、tab 与状态分组映射、实体接口。**与客户端售后共用同一枚举口径** |
| `mock/after-sales.ts` | mock 数据与模拟服务（含 350ms 延迟与错误模拟开关），每个函数均标注真实接口的 TODO 与建议路由 |
| `utils/format.ts` | 金额格式化（分 → ¥xx,xxx.xx）、时间格式化（YYYY-MM-DD HH:mm）、状态文案/标签样式 |
| `styles/after-sales.css` | 公共样式：CSS 变量（颜色/圆角/字号/状态色板）、线型图标、按钮、状态标签、骨架屏动画 |
| `pages/after-sales/list.vue` | 售后单列表页：待审核/处理中/已完成 tab 切换（含数量徽标）、卡片列表、进入详情，含加载/空/错误（重试）三态 |
| `pages/after-sales/detail.vue` | 售后详情页：商品、客户诉求、凭证预览、退款信息、订单与售后信息、处理结果、操作记录；同意/拒绝（理由必填校验）并更新状态反馈 |
| `pages/refund/review.vue` | 退款审核页：退款金额、原路退回信息（渠道/脱敏账户/预计到账）、关联售后单入口；通过/驳回（理由必填校验）并更新状态反馈 |

## 状态枚举（与客户端共用同一口径）

```
pending     待审核
processing  处理中
refunding   退款审核中
refunded    已退款
completed   已完成
rejected    已拒绝
```

状态流转：

```
pending --同意(仅退款/退货退款)--> refunding --通过--> refunded
        \-同意(换货)-------------> processing --完成--> completed
        \-拒绝-------------------> rejected
refunding --驳回--> processing（售后单回到处理中，可再次处理）
```

列表 tab 分组（`TAB_STATUS_MAP`）：

- 待审核：`pending` + `refunding`
- 处理中：`processing`
- 已完成：`completed` + `refunded` + `rejected`

## 集成方式

1. 将 `pages`、`types`、`mock`、`utils`、`styles` 目录整体拷入 uni-app 项目源码根目录。
2. 在 `pages.json` 注册页面：

```json
{
  "pages": [
    {
      "path": "pages/after-sales/list",
      "style": { "navigationBarTitleText": "售后管理" }
    },
    {
      "path": "pages/after-sales/detail",
      "style": { "navigationBarTitleText": "售后详情" }
    },
    {
      "path": "pages/refund/review",
      "style": { "navigationBarTitleText": "退款审核" }
    }
  ]
}
```

3. 页面间跳转已按上述路径写好（列表 → 详情携带 `?id=`；详情 → 退款审核）。

## 真实接口接入（TODO）

`mock/after-sales.ts` 中每个函数顶部均标注了建议路由，替换时保持函数签名不变，页面零改动：

- `fetchAfterSalesList` → `GET /api/merchant/after-sales?statuses=...`
- `fetchTabCounts` → `GET /api/merchant/after-sales/counts`
- `fetchAfterSalesDetail` → `GET /api/merchant/after-sales/:id`
- `auditAfterSales` → `POST /api/merchant/after-sales/:id/audit`
- `fetchRefundQueue` → `GET /api/merchant/refunds?status=refunding`
- `auditRefund` → `POST /api/merchant/refunds/:id/audit`

## 调试说明

- 错误态验证：将 `mock/after-sales.ts` 中 `SIMULATE_ERROR` 置为 `true`，所有请求约 50% 概率失败，可验证错误状态与重试。
- mock 数据为模块内可变存储：审核/退款操作后返回列表页（`onShow` 刷新）即可看到最新状态与 tab 徽标数。
- 凭证/商品图片使用 picsum 占位图，接入真实数据后替换 URL 即可（`uni.previewImage` 预览逻辑无需改动）。
