<template>
  <view class="page">
    <!-- Tab 栏 -->
    <view class="tab-bar">
      <view
        v-for="t in tabs"
        :key="t.key"
        class="tab-item"
        :class="{ active: activeTab === t.key }"
        @click="switchTab(t.key)"
      >
        <text class="tab-text">{{ t.label }}</text>
        <text v-if="t.count > 0" class="tab-badge">{{ t.count > 99 ? '99+' : t.count }}</text>
      </view>
      <view class="tab-indicator" :style="{ left: indicatorLeft }" />
    </view>

    <!-- 去领券入口（未使用 tab 顶部） -->
    <view v-if="activeTab === 'unused'" class="entry-card" @click="goCouponCenter">
      <!-- 线型图标占位：/static/icons/coupon-gift.svg -->
      <image class="entry-icon" src="/static/icons/coupon-gift.svg" mode="aspectFit" />
      <view class="entry-info">
        <text class="entry-title">优惠券中心</text>
        <text class="entry-desc">更多好券等你领</text>
      </view>
      <!-- 线型图标占位：/static/icons/arrow-right.svg -->
      <image class="entry-arrow" src="/static/icons/arrow-right.svg" mode="aspectFit" />
    </view>

    <!-- 加载态 -->
    <view v-if="loading" class="state-wrap">
      <view v-for="i in 2" :key="i" class="skeleton-card">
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
    <view v-else-if="!currentList.length" class="state-wrap">
      <!-- 线型图标占位：/static/icons/empty-coupon.svg -->
      <image class="state-icon" src="/static/icons/empty-coupon.svg" mode="aspectFit" />
      <text class="state-title">{{ emptyText }}</text>
      <button v-if="activeTab === 'unused'" class="btn-primary" @click="goCouponCenter">去领券中心逛逛</button>
    </view>

    <!-- 券列表 -->
    <scroll-view v-else scroll-y class="list">
      <view
        v-for="c in currentList"
        :key="c.id"
        class="coupon-card"
        :class="{ 'is-expired': activeTab !== 'unused' }"
      >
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

        <view class="coupon-body">
          <view class="coupon-title-row">
            <text class="coupon-tag">{{ c.type === 'cash' ? '满减券' : '折扣券' }}</text>
            <text class="coupon-title">{{ c.title }}</text>
          </view>
          <text class="coupon-scope">限{{ c.scope }}使用</text>
          <text class="coupon-date">{{ c.validFrom }} - {{ c.validTo }}</text>
          <text v-if="activeTab === 'unused' && c.expireSoon" class="coupon-warn">即将过期</text>
        </view>

        <!-- 右侧操作：未使用显示去使用，其他显示状态章 -->
        <view class="coupon-action">
          <button v-if="activeTab === 'unused'" class="btn-use" @click="handleUse(c)">去使用</button>
          <view v-else class="stamp" :class="activeTab">
            {{ activeTab === 'used' ? '已使用' : '已过期' }}
          </view>
        </view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'

// ==================== 类型定义 ====================
type TabKey = 'unused' | 'used' | 'expired'

interface MyCoupon {
  id: string
  type: 'cash' | 'discount'
  value: number
  threshold: number
  title: string
  scope: string
  validFrom: string
  validTo: string
  /** 未使用且 48h 内到期时置 true，用于「即将过期」提醒 */
  expireSoon?: boolean
  /** 已使用券的核销时间（used tab 展示可用） */
  usedAt?: string
}

// ==================== 状态 ====================
const activeTab = ref<TabKey>('unused')
const tabs = ref<{ key: TabKey; label: string; count: number }[]>([
  { key: 'unused', label: '未使用', count: 0 },
  { key: 'used', label: '已使用', count: 0 },
  { key: 'expired', label: '已过期', count: 0 },
])
const dataMap = ref<Record<TabKey, MyCoupon[]>>({ unused: [], used: [], expired: [] })
const loading = ref(false)
const error = ref('')

const currentList = computed(() => dataMap.value[activeTab.value])
const indicatorLeft = computed(() => {
  const idx = tabs.value.findIndex((t) => t.key === activeTab.value)
  return `calc(${idx * 33.333}% + 16.666% - 48rpx)`
})
const emptyText = computed(() => ({
  unused: '暂无未使用的优惠券',
  used: '暂无使用记录',
  expired: '暂无过期优惠券',
}[activeTab.value]))

// ==================== Mock 数据 ====================
const mockData: Record<TabKey, MyCoupon[]> = {
  unused: [
    { id: 'm1', type: 'cash', value: 20, threshold: 199, title: '新客专享立减券', scope: '全场商品', validFrom: '2025-01-01', validTo: '2025-06-30' },
    { id: 'm2', type: 'discount', value: 8.5, threshold: 0, title: '会员日折扣券', scope: '美妆类目', validFrom: '2025-01-10', validTo: '2025-01-20', expireSoon: true },
  ],
  used: [
    { id: 'm3', type: 'cash', value: 10, threshold: 99, title: '周末狂欢券', scope: '服饰类目', validFrom: '2024-12-01', validTo: '2025-01-15', usedAt: '2025-01-05 14:32' },
  ],
  expired: [
    { id: 'm4', type: 'cash', value: 50, threshold: 399, title: '双十二大额券', scope: '全场商品', validFrom: '2024-12-01', validTo: '2024-12-15' },
  ],
}

// ==================== 接口调用 ====================
// TODO: 接入真实接口 GET /api/coupons/mine?status=unused|used|expired
// 返回：{ list: MyCoupon[], counts: { unused, used, expired } }
// 建议：切换 tab 时按需加载并缓存，counts 在首次进入时随任一请求下发
async function loadList() {
  loading.value = true
  error.value = ''
  try {
    await new Promise((r) => setTimeout(r, 500))
    dataMap.value = mockData
    tabs.value.forEach((t) => (t.count = mockData[t.key].length))
  } catch (e) {
    error.value = '网络异常，请稍后重试'
  } finally {
    loading.value = false
  }
}

function switchTab(key: TabKey) {
  if (key === activeTab.value) return
  activeTab.value = key
  // TODO: 若该 tab 未加载过数据，调用 loadList(key) 单独拉取
}

// TODO: 跳转商品列表/首页，按券 scope 携带类目筛选参数
function handleUse(c: MyCoupon) {
  uni.navigateTo({ url: `/pages/goods/list?couponId=${c.id}` })
}

function goCouponCenter() {
  uni.navigateTo({ url: '/pages/coupon/center' })
}

onMounted(loadList)
</script>

<style scoped>
/* ==================== 主题变量（建议同步至 App.vue 全局） ==================== */
.page {
  --c-bg: #ffffff;
  --c-primary: #c8a45d;
  --c-primary-deep: #a8863c;
  --c-primary-bg: #faf5ea;
  --c-text: #1a1a1a;
  --c-text-sub: #999999;
  --c-border: #f0ebe0;
  --r-card: 24rpx;

  min-height: 100vh;
  background: var(--c-bg);
  padding: 0 24rpx 24rpx;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
}

/* Tab 栏 */
.tab-bar {
  position: relative;
  display: flex;
  padding: 16rpx 0 24rpx;
  background: var(--c-bg);
}
.tab-item {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  height: 72rpx;
}
.tab-text { font-size: 28rpx; color: var(--c-text-sub); transition: color 0.2s; }
.tab-item.active .tab-text { font-size: 32rpx; font-weight: 700; color: var(--c-text); }
.tab-badge {
  min-width: 36rpx;
  height: 36rpx;
  line-height: 36rpx;
  text-align: center;
  font-size: 20rpx;
  color: #ffffff;
  background: var(--c-primary);
  border-radius: 18rpx;
  padding: 0 8rpx;
}
.tab-indicator {
  position: absolute;
  bottom: 8rpx;
  width: 96rpx;
  height: 6rpx;
  border-radius: 3rpx;
  background: linear-gradient(90deg, var(--c-primary), var(--c-primary-deep));
  transition: left 0.25s ease;
}

/* 领券中心入口 */
.entry-card {
  display: flex;
  align-items: center;
  gap: 20rpx;
  background: var(--c-primary-bg);
  border-radius: var(--r-card);
  padding: 28rpx 24rpx;
  margin-bottom: 24rpx;
}
.entry-icon { width: 64rpx; height: 64rpx; }
.entry-info { flex: 1; display: flex; flex-direction: column; gap: 4rpx; }
.entry-title { font-size: 30rpx; font-weight: 600; color: var(--c-primary-deep); }
.entry-desc { font-size: 22rpx; color: var(--c-text-sub); }
.entry-arrow { width: 32rpx; height: 32rpx; }

/* 券卡片（与领券中心同款视觉） */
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
.coupon-card.is-expired { opacity: 0.5; }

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
.coupon-warn { font-size: 22rpx; color: var(--c-primary-deep); font-weight: 600; }

.coupon-action { display: flex; align-items: center; justify-content: center; padding: 0 24rpx 0 8rpx; min-width: 140rpx; }
.btn-use {
  font-size: 26rpx;
  color: #ffffff;
  background: linear-gradient(135deg, var(--c-primary), var(--c-primary-deep));
  border-radius: 999rpx;
  padding: 0 32rpx;
  height: 64rpx;
  line-height: 64rpx;
  border: none;
}

/* 状态章（已使用/已过期） */
.stamp {
  font-size: 24rpx;
  color: var(--c-text-sub);
  border: 2rpx solid var(--c-text-sub);
  border-radius: 12rpx;
  padding: 8rpx 16rpx;
  transform: rotate(-12deg);
}

/* 状态区 */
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
