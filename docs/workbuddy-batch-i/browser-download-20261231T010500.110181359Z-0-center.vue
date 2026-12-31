<template>
  <view class="page">
    <!-- 顶部统计条 -->
    <view class="summary-card">
      <view class="summary-item">
        <text class="summary-num">{{ summary.available }}</text>
        <text class="summary-label">可领取</text>
      </view>
      <view class="summary-divider" />
      <view class="summary-item">
        <text class="summary-num">{{ summary.claimed }}</text>
        <text class="summary-label">已领取</text>
      </view>
      <view class="summary-divider" />
      <view class="summary-item">
        <text class="summary-num">{{ summary.expiring }}</text>
        <text class="summary-label">即将抢光</text>
      </view>
    </view>

    <!-- 加载态 -->
    <view v-if="loading" class="state-wrap">
      <view v-for="i in 3" :key="i" class="skeleton-card">
        <view class="skeleton skeleton-left" />
        <view class="skeleton-body">
          <view class="skeleton skeleton-line w60" />
          <view class="skeleton skeleton-line w80" />
        </view>
      </view>
    </view>

    <!-- 错误态 -->
    <view v-else-if="error" class="state-wrap">
      <!-- 线型图标占位：/static/icons/empty-error.svg -->
      <image class="state-icon" src="/static/icons/empty-error.svg" mode="aspectFit" />
      <text class="state-title">加载失败</text>
      <text class="state-desc">{{ error }}</text>
      <button class="btn-primary" @click="loadList">重新加载</button>
    </view>

    <!-- 空态 -->
    <view v-else-if="!list.length" class="state-wrap">
      <!-- 线型图标占位：/static/icons/empty-coupon.svg -->
      <image class="state-icon" src="/static/icons/empty-coupon.svg" mode="aspectFit" />
      <text class="state-title">暂无可领优惠券</text>
      <text class="state-desc">新券上架后会第一时间展示在这里</text>
    </view>

    <!-- 券列表 -->
    <scroll-view v-else scroll-y class="list" @scrolltolower="loadMore">
      <view v-for="c in list" :key="c.id" class="coupon-card" :class="{ 'is-disabled': c.status !== 'available' }">
        <!-- 左侧金额区 -->
        <view class="coupon-left">
          <template v-if="c.type === 'cash'">
            <text class="coupon-currency">¥</text>
            <text class="coupon-value">{{ c.value }}</text>
          </template>
          <template v-else>
            <text class="coupon-value">{{ c.value }}</text>
            <text class="coupon-currency">折</text>
          </template>
          <text class="coupon-threshold">{{ c.threshold > 0 ? `满${c.threshold}可用` : '无门槛' }}</text>
        </view>
        <view class="coupon-notch" />

        <!-- 右侧信息区 -->
        <view class="coupon-body">
          <view class="coupon-title-row">
            <text class="coupon-tag">{{ c.type === 'cash' ? '满减券' : '折扣券' }}</text>
            <text class="coupon-title">{{ c.title }}</text>
          </view>
          <text class="coupon-scope">限{{ c.scope }}使用</text>
          <text class="coupon-date">{{ c.validFrom }} - {{ c.validTo }}</text>
          <view v-if="c.remainPercent <= 10 && c.status === 'available'" class="coupon-progress">
            <view class="coupon-progress-bar" :style="{ width: (100 - c.remainPercent) + '%' }" />
            <text class="coupon-progress-text">仅剩 {{ c.remainPercent }}%</text>
          </view>
        </view>

        <!-- 领取按钮 -->
        <view class="coupon-action">
          <button
            class="btn-claim"
            :class="{ 'is-claimed': c.status === 'claimed', 'is-empty': c.status === 'soldOut' }"
            :disabled="c.status !== 'available' || claimingId === c.id"
            @click="handleClaim(c)"
          >
            {{ c.status === 'available' ? (claimingId === c.id ? '领取中' : '立即领取') : c.status === 'claimed' ? '已领取' : '已抢光' }}
          </button>
        </view>
      </view>

      <view v-if="loadingMore" class="list-footer">加载中...</view>
      <view v-else-if="!hasMore" class="list-footer">没有更多了</view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'

// ==================== 类型定义 ====================
type CouponType = 'cash' | 'discount'
type CouponStatus = 'available' | 'claimed' | 'soldOut'

interface Coupon {
  id: string
  type: CouponType
  /** cash=减免金额(元)，discount=折扣(如 8.5 折) */
  value: number
  /** 使用门槛金额(元)，0 表示无门槛 */
  threshold: number
  title: string
  /** 适用范围，如「全场商品」「美妆类目」 */
  scope: string
  validFrom: string
  validTo: string
  /** 剩余库存百分比 */
  remainPercent: number
  status: CouponStatus
}

// ==================== 状态 ====================
const list = ref<Coupon[]>([])
const summary = ref({ available: 0, claimed: 0, expiring: 0 })
const loading = ref(false)
const error = ref('')
const loadingMore = ref(false)
const hasMore = ref(true)
const page = ref(1)
const claimingId = ref('')

// ==================== Mock 数据 ====================
const mockCoupons: Coupon[] = [
  { id: 'c1', type: 'cash', value: 20, threshold: 199, title: '新客专享立减券', scope: '全场商品', validFrom: '2025-01-01', validTo: '2025-06-30', remainPercent: 45, status: 'available' },
  { id: 'c2', type: 'discount', value: 8.5, threshold: 0, title: '会员日折扣券', scope: '美妆类目', validFrom: '2025-01-10', validTo: '2025-02-10', remainPercent: 8, status: 'available' },
  { id: 'c3', type: 'cash', value: 50, threshold: 399, title: '年货节大额券', scope: '全场商品', validFrom: '2025-01-01', validTo: '2025-01-31', remainPercent: 0, status: 'soldOut' },
  { id: 'c4', type: 'cash', value: 10, threshold: 99, title: '周末狂欢券', scope: '服饰类目', validFrom: '2025-01-01', validTo: '2025-03-31', remainPercent: 62, status: 'claimed' },
]

// ==================== 接口调用 ====================
// TODO: 接入真实接口 GET /api/coupons/available?page=&size=
// 返回：{ list: Coupon[], summary: { available, claimed, expiring }, hasMore: boolean }
async function loadList() {
  loading.value = true
  error.value = ''
  page.value = 1
  try {
    await new Promise((r) => setTimeout(r, 600))
    list.value = mockCoupons
    summary.value = {
      available: mockCoupons.filter((c) => c.status === 'available').length,
      claimed: mockCoupons.filter((c) => c.status === 'claimed').length,
      expiring: mockCoupons.filter((c) => c.remainPercent <= 10 && c.status === 'available').length,
    }
    hasMore.value = false
  } catch (e) {
    error.value = '网络异常，请稍后重试'
  } finally {
    loading.value = false
  }
}

// TODO: 分页加载，合并到 list
async function loadMore() {
  if (!hasMore.value || loadingMore.value) return
  loadingMore.value = true
  await new Promise((r) => setTimeout(r, 400))
  page.value += 1
  loadingMore.value = false
}

// TODO: 接入真实接口 POST /api/coupons/{id}/claim
// 成功后更新本地状态为 claimed；失败 Toast 提示并恢复按钮
async function handleClaim(c: Coupon) {
  claimingId.value = c.id
  try {
    await new Promise((r) => setTimeout(r, 500))
    c.status = 'claimed'
    uni.showToast({ title: '领取成功', icon: 'none' })
  } catch (e) {
    uni.showToast({ title: '领取失败，请重试', icon: 'none' })
  } finally {
    claimingId.value = ''
  }
}

onMounted(loadList)
</script>

<style scoped>
/* ==================== 主题变量（建议同步至 App.vue 全局） ==================== */
.page {
  --c-bg: #ffffff;
  --c-primary: #c8a45d;         /* 金色主色 */
  --c-primary-deep: #a8863c;    /* 深金 */
  --c-primary-bg: #faf5ea;      /* 浅金底 */
  --c-text: #1a1a1a;
  --c-text-sub: #999999;
  --c-border: #f0ebe0;
  --r-card: 24rpx;

  min-height: 100vh;
  background: var(--c-bg);
  padding: 24rpx;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
}

/* 顶部统计 */
.summary-card {
  display: flex;
  align-items: center;
  background: var(--c-primary-bg);
  border-radius: var(--r-card);
  padding: 32rpx 0;
  margin-bottom: 24rpx;
}
.summary-item { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 8rpx; }
.summary-num { font-size: 40rpx; font-weight: 700; color: var(--c-primary-deep); }
.summary-label { font-size: 24rpx; color: var(--c-text-sub); }
.summary-divider { width: 2rpx; height: 48rpx; background: var(--c-border); }

/* 券卡片 */
.list { flex: 1; }
.coupon-card {
  display: flex;
  align-items: stretch;
  background: var(--c-bg);
  border: 2rpx solid var(--c-border);
  border-radius: var(--r-card);
  margin-bottom: 24rpx;
  overflow: hidden;
}
.coupon-card.is-disabled { opacity: 0.55; }

.coupon-left {
  width: 200rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 32rpx 0;
  background: var(--c-primary-bg);
}
.coupon-currency { font-size: 28rpx; color: var(--c-primary-deep); font-weight: 600; }
.coupon-value { font-size: 64rpx; font-weight: 700; color: var(--c-primary-deep); line-height: 1.1; }
.coupon-threshold { font-size: 22rpx; color: var(--c-text-sub); margin-top: 8rpx; }

/* 中间锯齿分隔（视觉占位） */
.coupon-notch { width: 2rpx; background: repeating-linear-gradient(to bottom, var(--c-border) 0, var(--c-border) 8rpx, transparent 8rpx, transparent 16rpx); }

.coupon-body { flex: 1; padding: 24rpx; display: flex; flex-direction: column; gap: 8rpx; }
.coupon-title-row { display: flex; align-items: center; gap: 12rpx; }
.coupon-tag {
  font-size: 20rpx;
  color: var(--c-primary-deep);
  background: var(--c-primary-bg);
  border: 2rpx solid var(--c-primary);
  border-radius: 8rpx;
  padding: 2rpx 10rpx;
}
.coupon-title { font-size: 30rpx; font-weight: 600; color: var(--c-text); }
.coupon-scope, .coupon-date { font-size: 22rpx; color: var(--c-text-sub); }

.coupon-progress { position: relative; height: 20rpx; background: var(--c-border); border-radius: 10rpx; margin-top: 8rpx; overflow: hidden; }
.coupon-progress-bar { position: absolute; left: 0; top: 0; bottom: 0; background: var(--c-primary); border-radius: 10rpx; }
.coupon-progress-text { position: absolute; right: 8rpx; top: 0; font-size: 16rpx; line-height: 20rpx; color: var(--c-text); }

.coupon-action { display: flex; align-items: center; padding: 0 24rpx 0 8rpx; }
.btn-claim {
  font-size: 26rpx;
  color: #ffffff;
  background: linear-gradient(135deg, var(--c-primary), var(--c-primary-deep));
  border-radius: 999rpx;
  padding: 0 32rpx;
  height: 64rpx;
  line-height: 64rpx;
  border: none;
}
.btn-claim.is-claimed { background: none; color: var(--c-primary-deep); border: 2rpx solid var(--c-primary); }
.btn-claim.is-empty { background: var(--c-border); color: var(--c-text-sub); }

.list-footer { text-align: center; font-size: 24rpx; color: var(--c-text-sub); padding: 32rpx 0; }

/* 状态区（加载/错误/空） */
.state-wrap { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 80rpx 0; gap: 16rpx; }
.state-icon { width: 200rpx; height: 200rpx; }
.state-title { font-size: 30rpx; font-weight: 600; color: var(--c-text); }
.state-desc { font-size: 24rpx; color: var(--c-text-sub); }
.btn-primary {
  margin-top: 24rpx;
  font-size: 28rpx;
  color: #ffffff;
  background: linear-gradient(135deg, var(--c-primary), var(--c-primary-deep));
  border-radius: 999rpx;
  padding: 0 64rpx;
  height: 80rpx;
  line-height: 80rpx;
  border: none;
}

/* 骨架屏 */
.skeleton-card { display: flex; gap: 24rpx; padding: 24rpx; border: 2rpx solid var(--c-border); border-radius: var(--r-card); margin-bottom: 24rpx; }
.skeleton { background: linear-gradient(90deg, #f5f2ec 25%, #ece6d8 50%, #f5f2ec 75%); background-size: 200% 100%; animation: shimmer 1.2s infinite; border-radius: 8rpx; }
.skeleton-left { width: 160rpx; height: 160rpx; }
.skeleton-body { flex: 1; display: flex; flex-direction: column; justify-content: center; gap: 20rpx; }
.skeleton-line { height: 28rpx; }
.skeleton-line.w60 { width: 60%; }
.skeleton-line.w80 { width: 80%; }
@keyframes shimmer { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }
</style>
