<template>
  <view class="page">
    <!-- ===================== 当前积分卡片 ===================== -->
    <view class="points-card">
      <view class="points-card__label">当前积分</view>
      <view class="points-card__value">
        {{ summaryLoading ? '--' : formatNumber(summary.balance) }}
      </view>
      <view class="points-card__meta">
        <text>今日已得 +{{ summary.todayEarned }}</text>
        <text class="points-card__divider"></text>
        <text>即将过期 {{ summary.expiringSoon }}</text>
      </view>
      <!-- 积分规则入口（占位跳转） -->
      <view class="points-card__rule" hover-class="is-hover" @click="onRuleTap">
        <!-- TODO: 线型图标占位（小程序端可替换为图标字体 / image 组件） -->
        <svg class="icon icon--gold" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 8h.01" />
          <path d="M11 12h1v4h1" />
        </svg>
        <text>积分规则</text>
        <svg class="icon icon--arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M9 6l6 6-6 6" />
        </svg>
      </view>
    </view>

    <!-- ===================== 明细列表标题 ===================== -->
    <view class="section-title">
      <text class="section-title__text">积分明细</text>
      <text v-if="!loading && !errorMsg" class="section-title__count">共 {{ total }} 条</text>
    </view>

    <!-- ===================== 加载态 ===================== -->
    <view v-if="loading" class="state">
      <view class="spinner"></view>
      <text class="state__text">正在加载积分明细…</text>
    </view>

    <!-- ===================== 错误态（含重试） ===================== -->
    <view v-else-if="errorMsg" class="state">
      <svg class="icon icon--large" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 8v4" />
        <path d="M12 16h.01" />
      </svg>
      <text class="state__text">{{ errorMsg }}</text>
      <view class="state__btn" hover-class="is-hover" @click="init">重新加载</view>
    </view>

    <!-- ===================== 空态 ===================== -->
    <view v-else-if="records.length === 0" class="state">
      <svg class="icon icon--large" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M21 12a9 9 0 1 1-9-9" />
        <path d="M21 3l-9 9" />
        <path d="M15 3h6v6" />
      </svg>
      <text class="state__text">暂无积分明细</text>
      <text class="state__sub">去逛逛，完成任务即可赚取积分</text>
    </view>

    <!-- ===================== 流水列表 ===================== -->
    <scroll-view v-else scroll-y class="record-list" @scrolltolower="loadMore">
      <view v-for="item in records" :key="item.id" class="record-item">
        <view class="record-item__icon" :class="amountClass(item)">
          <!-- TODO: 按类型替换业务线型图标 -->
          <svg v-if="item.amount > 0" class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 19V5" />
            <path d="M5 12l7-7 7 7" />
          </svg>
          <svg v-else class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 5v14" />
            <path d="M19 12l-7 7-7-7" />
          </svg>
        </view>
        <view class="record-item__main">
          <view class="record-item__row">
            <text class="record-item__type">{{ typeTextMap[item.type] }}</text>
            <text class="record-item__amount" :class="amountClass(item)">
              {{ item.amount > 0 ? '+' : '' }}{{ item.amount }}
            </text>
          </view>
          <view class="record-item__row">
            <text class="record-item__time">{{ item.createdAt }}</text>
            <text class="record-item__balance">余额 {{ formatNumber(item.balanceAfter) }}</text>
          </view>
          <view class="record-item__source">{{ item.source }}</view>
        </view>
      </view>

      <!-- 分页 footer -->
      <view class="list-footer">
        <view v-if="loadingMore" class="spinner spinner--small"></view>
        <text>{{ loadingMore ? '加载中…' : noMore ? '— 没有更多了 —' : '上拉加载更多' }}</text>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue'

/* =====================================================================
 * TODO: 接口对接说明（当前全部为 mock 数据，请勿直接上线）
 *
 * 1) 积分总览
 *    GET /api/v1/points/summary
 *    请求：无（从登录态取 uid）
 *    响应：{ balance: number; todayEarned: number; expiringSoon: number }
 *
 * 2) 积分流水（分页）
 *    GET /api/v1/points/records?page={page}&pageSize={pageSize}
 *    响应：{
 *      list: Array<{
 *        id: string
 *        type: 'EARN' | 'SPEND' | 'EXPIRE' | 'REFUND'   // 获得/消耗/过期/退回
 *        amount: number        // 变动值，正为获得、负为消耗
 *        balanceAfter: number  // 变动后余额
 *        source: string        // 来源说明，如「订单返现」「签到奖励」
 *        createdAt: string     // 发生时间，yyyy-MM-dd HH:mm
 *      }>
 *      total: number
 *      hasMore: boolean
 *    }
 *
 * 3) 积分规则
 *    GET /api/v1/points/rules 返回富文本，或 uni.navigateTo 跳转规则页（见 onRuleTap TODO）
 * ===================================================================== */

/** 积分变动类型枚举 */
enum PointsChangeType {
  EARN = 'EARN', // 获得
  SPEND = 'SPEND', // 消耗
  EXPIRE = 'EXPIRE', // 过期扣减
  REFUND = 'REFUND', // 售后退回
}

const typeTextMap: Record<PointsChangeType, string> = {
  [PointsChangeType.EARN]: '积分获得',
  [PointsChangeType.SPEND]: '积分消耗',
  [PointsChangeType.EXPIRE]: '积分过期',
  [PointsChangeType.REFUND]: '积分退回',
}

interface PointsSummary {
  balance: number
  todayEarned: number
  expiringSoon: number
}

interface PointsRecord {
  id: string
  type: PointsChangeType
  amount: number
  balanceAfter: number
  source: string
  createdAt: string
}

const PAGE_SIZE = 10

const summaryLoading = ref(true)
const summary = reactive<PointsSummary>({ balance: 0, todayEarned: 0, expiringSoon: 0 })

const loading = ref(true)
const loadingMore = ref(false)
const errorMsg = ref('')
const records = ref<PointsRecord[]>([])
const page = ref(1)
const total = ref(0)
const noMore = ref(false)

/* ---------------- mock 数据生成 ---------------- */
const mockSummary: PointsSummary = { balance: 2680, todayEarned: 50, expiringSoon: 200 }

const mockPool: PointsRecord[] = [
  { id: '1', type: PointsChangeType.EARN, amount: 500, balanceAfter: 2680, source: '订单完成奖励 · 订单号 SO20260518001', createdAt: '2026-05-18 14:32' },
  { id: '2', type: PointsChangeType.SPEND, amount: -200, balanceAfter: 2180, source: '积分商城兑换 · 定制帆布袋', createdAt: '2026-05-16 10:05' },
  { id: '3', type: PointsChangeType.EARN, amount: 50, balanceAfter: 2380, source: '每日签到奖励', createdAt: '2026-05-15 08:20' },
  { id: '4', type: PointsChangeType.REFUND, amount: 100, balanceAfter: 2330, source: '售后退回 · 售后单 AS20260512003', createdAt: '2026-05-12 19:48' },
  { id: '5', type: PointsChangeType.EXPIRE, amount: -80, balanceAfter: 2230, source: '年度积分过期清算', createdAt: '2026-05-01 00:00' },
  { id: '6', type: PointsChangeType.EARN, amount: 300, balanceAfter: 2310, source: '邀请好友奖励 · 好友完成首单', createdAt: '2026-04-28 16:11' },
  { id: '7', type: PointsChangeType.SPEND, amount: -1000, balanceAfter: 2010, source: '积分抵现 · 订单号 SO20260425007', createdAt: '2026-04-25 11:36' },
  { id: '8', type: PointsChangeType.EARN, amount: 20, balanceAfter: 3010, source: '评价晒单奖励', createdAt: '2026-04-22 09:02' },
  { id: '9', type: PointsChangeType.EARN, amount: 150, balanceAfter: 2990, source: '会员日活动 · 双倍积分', createdAt: '2026-04-18 20:15' },
  { id: '10', type: PointsChangeType.SPEND, amount: -60, balanceAfter: 2840, source: '积分抽奖 · 幸运转盘', createdAt: '2026-04-10 13:44' },
  { id: '11', type: PointsChangeType.EARN, amount: 400, balanceAfter: 2900, source: '生日月专属礼包', createdAt: '2026-04-01 00:00' },
]

/** 模拟请求（替换为真实接口调用时删除） */
function mockFetch<T>(data: T, fail = false, delay = 600): Promise<T> {
  return new Promise((resolve, reject) => {
    setTimeout(() => (fail ? reject(new Error('网络异常，请稍后重试')) : resolve(data)), delay)
  })
}

/* ---------------- 数据加载 ---------------- */
async function fetchSummary() {
  summaryLoading.value = true
  try {
    // TODO: 替换为 GET /api/v1/points/summary
    const res = await mockFetch(mockSummary)
    Object.assign(summary, res)
  } catch {
    // 总览失败不阻塞列表，仅静默降级
  } finally {
    summaryLoading.value = false
  }
}

async function fetchRecords(reset = false) {
  if (reset) {
    page.value = 1
    noMore.value = false
  }
  if (!reset && (noMore.value || loadingMore.value)) return

  if (reset) {
    loading.value = true
    errorMsg.value = ''
  } else {
    loadingMore.value = true
  }

  try {
    // TODO: 替换为 GET /api/v1/points/records?page=&pageSize=
    const start = (page.value - 1) * PAGE_SIZE
    const slice = mockPool.slice(start, start + PAGE_SIZE)
    const res = await mockFetch({
      list: slice,
      total: mockPool.length,
      hasMore: start + PAGE_SIZE < mockPool.length,
    })
    records.value = reset ? res.list : [...records.value, ...res.list]
    total.value = res.total
    noMore.value = !res.hasMore
    page.value += 1
  } catch (e) {
    if (reset) {
      errorMsg.value = e instanceof Error ? e.message : '加载失败'
    } else {
      uni.showToast({ title: '加载失败，请重试', icon: 'none' })
    }
  } finally {
    loading.value = false
    loadingMore.value = false
  }
}

function init() {
  fetchSummary()
  fetchRecords(true)
}

function loadMore() {
  fetchRecords(false)
}

/* ---------------- 交互 ---------------- */
function onRuleTap() {
  // TODO: 占位跳转。方案一：uni.navigateTo({ url: '/pages/points/rules' })
  //       方案二：请求 GET /api/v1/points/rules 后弹层展示富文本规则
  uni.showToast({ title: 'TODO：跳转积分规则页', icon: 'none' })
}

/* ---------------- 工具 ---------------- */
function formatNumber(n: number): string {
  return n.toLocaleString('zh-CN')
}

function amountClass(item: PointsRecord): string {
  return item.amount > 0 ? 'is-earn' : 'is-spend'
}

init()
</script>

<style scoped>
/* ===================== CSS 变量统一管理 ===================== */
.page {
  /* 颜色 */
  --color-bg: #ffffff;
  --color-card: #ffffff;
  --color-gold: #c9a35c;
  --color-gold-light: #f7efe0;
  --color-text: #1f1f1f;
  --color-text-secondary: #8c8c8c;
  --color-text-placeholder: #bfbfbf;
  --color-border: #f0ebe1;
  --color-error: #c0504d;
  /* 间距 */
  --spacing-xs: 8rpx;
  --spacing-sm: 16rpx;
  --spacing-md: 24rpx;
  --spacing-lg: 32rpx;
  --spacing-xl: 48rpx;
  /* 圆角 */
  --radius-sm: 8rpx;
  --radius-md: 16rpx;
  --radius-lg: 24rpx;
  /* 字号 */
  --font-size-xs: 22rpx;
  --font-size-sm: 24rpx;
  --font-size-md: 28rpx;
  --font-size-lg: 32rpx;
  --font-size-xl: 56rpx;

  min-height: 100vh;
  background: var(--color-bg);
  display: flex;
  flex-direction: column;
  padding: var(--spacing-md) var(--spacing-md) var(--spacing-xl);
  box-sizing: border-box;
}

/* ===================== 图标基础 ===================== */
.icon {
  width: 32rpx;
  height: 32rpx;
  flex-shrink: 0;
}
.icon--gold { color: var(--color-gold); }
.icon--arrow { width: 24rpx; height: 24rpx; color: var(--color-text-placeholder); }
.icon--large { width: 96rpx; height: 96rpx; color: var(--color-text-placeholder); margin-bottom: var(--spacing-md); }

/* ===================== 积分卡片 ===================== */
.points-card {
  position: relative;
  background: linear-gradient(135deg, #fffdf8 0%, var(--color-gold-light) 100%);
  border: 1rpx solid var(--color-border);
  border-radius: var(--radius-lg);
  padding: var(--spacing-xl) var(--spacing-lg);
  margin-bottom: var(--spacing-lg);
}
.points-card__label {
  font-size: var(--font-size-sm);
  color: var(--color-text-secondary);
  letter-spacing: 2rpx;
}
.points-card__value {
  font-size: var(--font-size-xl);
  font-weight: 600;
  color: var(--color-gold);
  margin-top: var(--spacing-xs);
  font-variant-numeric: tabular-nums;
}
.points-card__meta {
  display: flex;
  align-items: center;
  margin-top: var(--spacing-sm);
  font-size: var(--font-size-xs);
  color: var(--color-text-secondary);
}
.points-card__divider {
  width: 1rpx;
  height: 20rpx;
  background: var(--color-border);
  margin: 0 var(--spacing-sm);
}
.points-card__rule {
  position: absolute;
  top: var(--spacing-lg);
  right: var(--spacing-lg);
  display: flex;
  align-items: center;
  gap: var(--spacing-xs);
  font-size: var(--font-size-xs);
  color: var(--color-gold);
  padding: var(--spacing-xs) var(--spacing-sm);
  border: 1rpx solid var(--color-gold);
  border-radius: 999rpx;
}

/* ===================== 区块标题 ===================== */
.section-title {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding: 0 var(--spacing-xs) var(--spacing-sm);
}
.section-title__text {
  font-size: var(--font-size-lg);
  font-weight: 600;
  color: var(--color-text);
}
.section-title__count {
  font-size: var(--font-size-xs);
  color: var(--color-text-secondary);
}

/* ===================== 流水列表 ===================== */
.record-list { flex: 1; }
.record-item {
  display: flex;
  align-items: flex-start;
  gap: var(--spacing-md);
  background: var(--color-card);
  border: 1rpx solid var(--color-border);
  border-radius: var(--radius-md);
  padding: var(--spacing-md);
  margin-bottom: var(--spacing-sm);
}
.record-item__icon {
  width: 64rpx;
  height: 64rpx;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.record-item__icon.is-earn { background: var(--color-gold-light); color: var(--color-gold); }
.record-item__icon.is-spend { background: #f5f5f5; color: var(--color-text-secondary); }
.record-item__main { flex: 1; min-width: 0; }
.record-item__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: var(--spacing-xs);
}
.record-item__type { font-size: var(--font-size-md); font-weight: 500; color: var(--color-text); }
.record-item__amount { font-size: var(--font-size-md); font-weight: 600; font-variant-numeric: tabular-nums; }
.record-item__amount.is-earn { color: var(--color-gold); }
.record-item__amount.is-spend { color: var(--color-text); }
.record-item__time { font-size: var(--font-size-xs); color: var(--color-text-placeholder); }
.record-item__balance { font-size: var(--font-size-xs); color: var(--color-text-secondary); font-variant-numeric: tabular-nums; }
.record-item__source {
  font-size: var(--font-size-xs);
  color: var(--color-text-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.list-footer {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--spacing-xs);
  padding: var(--spacing-md) 0;
  font-size: var(--font-size-xs);
  color: var(--color-text-placeholder);
}

/* ===================== 状态（加载/错误/空） ===================== */
.state {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: var(--spacing-xl) 0;
}
.state__text { font-size: var(--font-size-sm); color: var(--color-text-secondary); }
.state__sub { font-size: var(--font-size-xs); color: var(--color-text-placeholder); margin-top: var(--spacing-xs); }
.state__btn {
  margin-top: var(--spacing-lg);
  padding: var(--spacing-sm) var(--spacing-xl);
  font-size: var(--font-size-sm);
  color: var(--color-gold);
  border: 1rpx solid var(--color-gold);
  border-radius: 999rpx;
}

/* ===================== 加载指示器 ===================== */
.spinner {
  width: 48rpx;
  height: 48rpx;
  border: 3rpx solid var(--color-border);
  border-top-color: var(--color-gold);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
  margin-bottom: var(--spacing-md);
}
.spinner--small { width: 28rpx; height: 28rpx; border-width: 2rpx; margin-bottom: 0; }
@keyframes spin { to { transform: rotate(360deg); } }

/* ===================== 点击反馈 ===================== */
.is-hover { opacity: 0.6; }
</style>
