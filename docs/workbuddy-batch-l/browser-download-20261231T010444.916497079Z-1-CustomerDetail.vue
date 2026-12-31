<template>
  <view class="page">
    <!-- 加载状态 -->
    <view v-if="status === 'loading'" class="state-block">
      <view class="skeleton-card">
        <view class="skeleton-line skeleton-line--title" />
        <view class="skeleton-line" />
        <view class="skeleton-line skeleton-line--short" />
      </view>
      <view class="skeleton-card">
        <view class="skeleton-line" />
        <view class="skeleton-line" />
        <view class="skeleton-line" />
        <view class="skeleton-line skeleton-line--short" />
      </view>
    </view>

    <!-- 错误状态 -->
    <view v-else-if="status === 'error'" class="state-block state-block--center">
      <svg class="state-icon" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="24" cy="24" r="18" />
        <line x1="24" y1="14" x2="24" y2="26" />
        <line x1="24" y1="32" x2="24.01" y2="32" />
      </svg>
      <text class="state-text">客户信息加载失败，请重试</text>
      <button class="btn btn--outline" @tap="loadDetail">重新加载</button>
    </view>

    <scroll-view v-else-if="customer" scroll-y class="detail-scroll">
      <!-- 基本信息 -->
      <view class="card">
        <view class="profile-head">
          <view class="avatar">{{ customer.name.charAt(0) }}</view>
          <view class="profile-main">
            <view class="profile-name-row">
              <text class="profile-name">{{ customer.name }}</text>
              <view class="level-badge" :class="'level-badge--' + customer.level">
                {{ levelText(customer.level) }}
              </view>
            </view>
            <text class="profile-phone">{{ customer.phone }}</text>
            <text class="profile-meta">注册于 {{ customer.registeredAt }} · {{ customer.source }}</text>
          </view>
        </view>

        <view class="stats-row">
          <view class="stat-item">
            <text class="stat-value">¥{{ formatAmount(customer.totalAmount) }}</text>
            <text class="stat-label">累计消费</text>
          </view>
          <view class="stat-item">
            <text class="stat-value">{{ customer.orderCount }}</text>
            <text class="stat-label">订单数</text>
          </view>
          <view class="stat-item">
            <text class="stat-value">{{ customer.lastPurchaseDays }}天前</text>
            <text class="stat-label">最近购买</text>
          </view>
        </view>
      </view>

      <!-- 标签管理 -->
      <view class="card">
        <view class="section-head">
          <text class="section-title">客户标签</text>
          <view class="section-action" @tap="tagInputVisible = !tagInputVisible">
            <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            <text>添加</text>
          </view>
        </view>

        <view v-if="customer.tags.length" class="tag-wrap">
          <view v-for="tag in customer.tags" :key="tag" class="mini-tag">
            <text>{{ tag }}</text>
            <view class="mini-tag-close" @tap="removeTag(tag)">
              <svg class="icon icon--xs" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
                <line x1="6" y1="6" x2="18" y2="18" />
                <line x1="18" y1="6" x2="6" y2="18" />
              </svg>
            </view>
          </view>
        </view>
        <view v-else class="empty-inline">暂未设置标签，添加标签便于分组运营</view>

        <view v-if="tagInputVisible" class="tag-input-row">
          <input
            v-model="newTag"
            class="tag-input"
            placeholder="输入标签名称，如：高价值"
            placeholder-class="input-placeholder"
            maxlength="10"
            @confirm="addTag"
          />
          <button class="btn btn--primary btn--sm" :disabled="tagSaving" @tap="addTag">
            {{ tagSaving ? '保存中' : '确定' }}
          </button>
        </view>
      </view>

      <!-- 意向商品 -->
      <view class="card">
        <view class="section-head">
          <text class="section-title">意向商品</text>
        </view>
        <view v-if="customer.intents.length">
          <view v-for="item in customer.intents" :key="item.id" class="intent-row">
            <view class="intent-info">
              <text class="intent-name">{{ item.name }}</text>
              <text class="intent-meta">浏览 {{ item.viewCount }} 次 · 最后浏览 {{ item.lastViewedAt }}</text>
            </view>
            <text class="intent-price">¥{{ formatAmount(item.price) }}</text>
          </view>
        </view>
        <view v-else class="empty-inline">暂无意向商品记录</view>
      </view>

      <!-- 购买记录 -->
      <view class="card">
        <view class="section-head">
          <text class="section-title">购买记录</text>
        </view>
        <view v-if="customer.orders.length">
          <view v-for="order in customer.orders" :key="order.id" class="order-row">
            <view class="order-info">
              <text class="order-no">{{ order.orderNo }}</text>
              <text class="order-meta">{{ order.createdAt }} · {{ order.itemCount }} 件商品</text>
            </view>
            <view class="order-right">
              <text class="order-amount">¥{{ formatAmount(order.amount) }}</text>
              <text class="order-status" :class="{ 'order-status--done': order.status === '已完成' }">
                {{ order.status }}
              </text>
            </view>
          </view>
        </view>
        <view v-else class="empty-inline">暂无购买记录</view>
      </view>

      <!-- 跟进记录 -->
      <view class="card">
        <view class="section-head">
          <text class="section-title">跟进记录</text>
        </view>
        <view v-if="customer.followUps.length" class="follow-timeline">
          <view v-for="item in customer.followUps" :key="item.id" class="follow-item">
            <view class="follow-dot-wrap">
              <view class="follow-dot" />
              <view class="follow-line" />
            </view>
            <view class="follow-body">
              <view class="follow-head">
                <text class="follow-type">{{ item.type }}</text>
                <text class="follow-time">{{ item.createdAt }}</text>
              </view>
              <text class="follow-content">{{ item.content }}</text>
              <text v-if="item.nextAt" class="follow-next">下次跟进：{{ item.nextAt }}</text>
            </view>
          </view>
        </view>
        <view v-else class="empty-inline">暂无跟进记录，点击下方按钮添加</view>
      </view>

      <view class="bottom-space" />
    </scroll-view>

    <!-- 底部操作 -->
    <view v-if="status === 'success' && customer" class="footer-bar">
      <button class="btn btn--primary btn--block" @tap="goFollowAdd">
        <svg class="icon icon--btn" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 20h9" />
          <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
        </svg>
        新增跟进
      </button>
    </view>
  </view>
</template>

<script setup lang="ts">
import { onLoad } from '@dcloudio/uni-app'
import { ref } from 'vue'

interface IntentItem {
  id: string
  name: string
  price: number
  viewCount: number
  lastViewedAt: string
}

interface OrderItem {
  id: string
  orderNo: string
  amount: number
  itemCount: number
  status: string
  createdAt: string
}

interface FollowUpItem {
  id: string
  type: string
  content: string
  createdAt: string
  nextAt?: string
}

interface CustomerDetail {
  id: string
  name: string
  phone: string
  level: 'gold' | 'silver' | 'normal'
  registeredAt: string
  source: string
  tags: string[]
  totalAmount: number
  orderCount: number
  lastPurchaseDays: number
  intents: IntentItem[]
  orders: OrderItem[]
  followUps: FollowUpItem[]
}

type LoadStatus = 'loading' | 'success' | 'error'

const customerId = ref('')
const status = ref<LoadStatus>('loading')
const customer = ref<CustomerDetail | null>(null)
const tagInputVisible = ref(false)
const newTag = ref('')
const tagSaving = ref(false)

// TODO: mock 数据 —— 替换为 GET /api/merchant/customers/:id
const mockDetail: CustomerDetail = {
  id: 'c001',
  name: '陈女士',
  phone: '138****2041',
  level: 'gold',
  registeredAt: '2024-03-12',
  source: '小程序',
  tags: ['高价值', '回头客'],
  totalAmount: 12860,
  orderCount: 32,
  lastPurchaseDays: 3,
  intents: [
    { id: 'i001', name: '有机山茶油 500ml 礼盒装', price: 268, viewCount: 7, lastViewedAt: '2025-01-18' },
    { id: 'i002', name: '野生蜂蜜 250g', price: 158, viewCount: 3, lastViewedAt: '2025-01-15' }
  ],
  orders: [
    { id: 'o001', orderNo: 'SO202501160012', amount: 536, itemCount: 2, status: '已完成', createdAt: '2025-01-16' },
    { id: 'o002', orderNo: 'SO202412280087', amount: 1280, itemCount: 4, status: '已完成', createdAt: '2024-12-28' },
    { id: 'o003', orderNo: 'SO202412100045', amount: 396, itemCount: 1, status: '售后中', createdAt: '2024-12-10' }
  ],
  followUps: [
    { id: 'f001', type: '电话', content: '确认春节礼盒需求，客户计划采购 20 份，待报价', createdAt: '2025-01-17 14:30', nextAt: '2025-01-22 10:00' },
    { id: 'f002', type: '微信', content: '发送新品目录，客户对山茶油系列兴趣较高', createdAt: '2025-01-10 09:15' }
  ]
}

onLoad((options) => {
  customerId.value = (options?.id as string) || ''
  loadDetail()
})

function loadDetail() {
  status.value = 'loading'
  // TODO: 真实接口对接 —— uni.request({ url: `/api/merchant/customers/${customerId.value}` })
  setTimeout(() => {
    customer.value = JSON.parse(JSON.stringify(mockDetail))
    status.value = 'success'
  }, 500)
}

function addTag() {
  const tag = newTag.value.trim()
  if (!tag) {
    uni.showToast({ title: '请输入标签名称', icon: 'none' })
    return
  }
  if (!customer.value) return
  if (customer.value.tags.includes(tag)) {
    uni.showToast({ title: '标签已存在', icon: 'none' })
    return
  }
  tagSaving.value = true
  // TODO: 真实接口对接 —— POST /api/merchant/customers/:id/tags { tag }
  setTimeout(() => {
    customer.value?.tags.push(tag)
    newTag.value = ''
    tagInputVisible.value = false
    tagSaving.value = false
    uni.showToast({ title: '标签已添加', icon: 'none' })
  }, 400)
}

function removeTag(tag: string) {
  if (!customer.value) return
  uni.showModal({
    title: '移除标签',
    content: `确定移除标签「${tag}」吗？`,
    confirmColor: '#b8860b',
    success: (res) => {
      if (!res.confirm || !customer.value) return
      // TODO: 真实接口对接 —— DELETE /api/merchant/customers/:id/tags/:tag
      customer.value.tags = customer.value.tags.filter((t) => t !== tag)
      uni.showToast({ title: '标签已移除', icon: 'none' })
    }
  })
}

function levelText(level: CustomerDetail['level']): string {
  const map: Record<CustomerDetail['level'], string> = { gold: '金卡', silver: '银卡', normal: '普通' }
  return map[level]
}

function formatAmount(amount: number): string {
  return amount.toLocaleString('zh-CN')
}

function goFollowAdd() {
  uni.navigateTo({
    url: `/pages/customer/follow-add?customerId=${customerId.value}&customerName=${encodeURIComponent(customer.value?.name || '')}`
  })
}
</script>

<style scoped>
/* ===== 商家端主题变量（奶油白 / 墨色 / 金色） ===== */
.page {
  --color-cream: #faf6ee;
  --color-cream-deep: #f3ecdd;
  --color-ink: #2b2620;
  --color-ink-60: rgba(43, 38, 32, 0.6);
  --color-ink-40: rgba(43, 38, 32, 0.4);
  --color-gold: #b8860b;
  --color-gold-soft: #e8d9b8;
  --color-gold-bg: #f7efdd;
  --color-danger: #b23c2e;
  --color-success: #3f7a4e;
  --color-border: rgba(43, 38, 32, 0.1);
  --radius-card: 16rpx;
  --radius-chip: 999rpx;

  min-height: 100vh;
  background-color: var(--color-cream);
  display: flex;
  flex-direction: column;
  color: var(--color-ink);
}

.icon {
  width: 32rpx;
  height: 32rpx;
  flex-shrink: 0;
}
.icon--xs {
  width: 22rpx;
  height: 22rpx;
}
.icon--btn {
  width: 30rpx;
  height: 30rpx;
}

.detail-scroll {
  flex: 1;
  padding: 24rpx;
  box-sizing: border-box;
}

.card {
  background: #ffffff;
  border: 1rpx solid var(--color-border);
  border-radius: var(--radius-card);
  padding: 24rpx;
  margin-bottom: 20rpx;
}

/* ===== 基本信息 ===== */
.profile-head {
  display: flex;
  gap: 24rpx;
}
.avatar {
  width: 96rpx;
  height: 96rpx;
  border-radius: 50%;
  background: var(--color-gold-bg);
  border: 1rpx solid var(--color-gold-soft);
  color: var(--color-gold);
  font-size: 40rpx;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.profile-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}
.profile-name-row {
  display: flex;
  align-items: center;
  gap: 16rpx;
}
.profile-name {
  font-size: 34rpx;
  font-weight: 600;
}
.profile-phone {
  font-size: 26rpx;
  color: var(--color-ink-60);
}
.profile-meta {
  font-size: 22rpx;
  color: var(--color-ink-40);
}
.level-badge {
  font-size: 20rpx;
  padding: 4rpx 16rpx;
  border-radius: var(--radius-chip);
}
.level-badge--gold {
  color: var(--color-gold);
  background: var(--color-gold-bg);
  border: 1rpx solid var(--color-gold-soft);
}
.level-badge--silver {
  color: var(--color-ink-60);
  background: var(--color-cream-deep);
  border: 1rpx solid var(--color-border);
}
.level-badge--normal {
  color: var(--color-ink-40);
  border: 1rpx solid var(--color-border);
}

.stats-row {
  display: flex;
  margin-top: 24rpx;
  padding-top: 20rpx;
  border-top: 1rpx solid var(--color-border);
}
.stat-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6rpx;
}
.stat-item + .stat-item {
  border-left: 1rpx solid var(--color-border);
}
.stat-value {
  font-size: 30rpx;
  font-weight: 600;
}
.stat-label {
  font-size: 22rpx;
  color: var(--color-ink-40);
}

/* ===== 区块标题 ===== */
.section-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20rpx;
}
.section-title {
  font-size: 28rpx;
  font-weight: 600;
}
.section-action {
  display: flex;
  align-items: center;
  gap: 6rpx;
  font-size: 24rpx;
  color: var(--color-gold);
}

/* ===== 标签 ===== */
.tag-wrap {
  display: flex;
  flex-wrap: wrap;
  gap: 16rpx;
}
.mini-tag {
  display: flex;
  align-items: center;
  gap: 8rpx;
  font-size: 22rpx;
  color: var(--color-gold);
  background: var(--color-gold-bg);
  padding: 8rpx 16rpx 8rpx 20rpx;
  border-radius: 8rpx;
}
.mini-tag-close {
  display: flex;
  color: var(--color-gold);
  opacity: 0.6;
}
.tag-input-row {
  display: flex;
  gap: 16rpx;
  margin-top: 20rpx;
}
.tag-input {
  flex: 1;
  height: 72rpx;
  background: var(--color-cream);
  border: 1rpx solid var(--color-border);
  border-radius: 12rpx;
  padding: 0 24rpx;
  font-size: 26rpx;
}
.input-placeholder {
  color: var(--color-ink-40);
}

/* ===== 意向商品 ===== */
.intent-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20rpx 0;
  border-bottom: 1rpx solid var(--color-border);
}
.intent-row:last-child {
  border-bottom: none;
  padding-bottom: 0;
}
.intent-info {
  display: flex;
  flex-direction: column;
  gap: 6rpx;
  flex: 1;
  padding-right: 24rpx;
}
.intent-name {
  font-size: 26rpx;
}
.intent-meta {
  font-size: 22rpx;
  color: var(--color-ink-40);
}
.intent-price {
  font-size: 28rpx;
  font-weight: 600;
  color: var(--color-gold);
  flex-shrink: 0;
}

/* ===== 购买记录 ===== */
.order-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20rpx 0;
  border-bottom: 1rpx solid var(--color-border);
}
.order-row:last-child {
  border-bottom: none;
  padding-bottom: 0;
}
.order-info {
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}
.order-no {
  font-size: 26rpx;
}
.order-meta {
  font-size: 22rpx;
  color: var(--color-ink-40);
}
.order-right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 6rpx;
}
.order-amount {
  font-size: 28rpx;
  font-weight: 600;
}
.order-status {
  font-size: 20rpx;
  color: var(--color-danger);
}
.order-status--done {
  color: var(--color-success);
}

/* ===== 跟进时间线 ===== */
.follow-item {
  display: flex;
  gap: 20rpx;
}
.follow-dot-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 10rpx;
}
.follow-dot {
  width: 14rpx;
  height: 14rpx;
  border-radius: 50%;
  background: var(--color-gold);
  flex-shrink: 0;
}
.follow-line {
  width: 1rpx;
  flex: 1;
  background: var(--color-border);
  margin-top: 8rpx;
}
.follow-item:last-child .follow-line {
  display: none;
}
.follow-body {
  flex: 1;
  padding-bottom: 28rpx;
}
.follow-head {
  display: flex;
  align-items: center;
  gap: 16rpx;
}
.follow-type {
  font-size: 22rpx;
  color: var(--color-gold);
  background: var(--color-gold-bg);
  padding: 2rpx 14rpx;
  border-radius: 8rpx;
}
.follow-time {
  font-size: 22rpx;
  color: var(--color-ink-40);
}
.follow-content {
  display: block;
  font-size: 26rpx;
  margin-top: 10rpx;
  line-height: 1.6;
}
.follow-next {
  display: block;
  font-size: 22rpx;
  color: var(--color-danger);
  margin-top: 8rpx;
}

/* ===== 空态（区块内） ===== */
.empty-inline {
  font-size: 24rpx;
  color: var(--color-ink-40);
  padding: 24rpx 0;
  text-align: center;
}

/* ===== 状态块 ===== */
.state-block {
  padding: 24rpx;
}
.state-block--center {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 24rpx;
  padding: 120rpx 48rpx;
}
.state-icon {
  width: 96rpx;
  height: 96rpx;
  color: var(--color-ink-40);
}
.state-text {
  font-size: 26rpx;
  color: var(--color-ink-60);
}
.btn {
  font-size: 26rpx;
  padding: 16rpx 56rpx;
  border-radius: var(--radius-chip);
}
.btn--outline {
  color: var(--color-gold);
  background: transparent;
  border: 1rpx solid var(--color-gold);
}
.btn--primary {
  color: var(--color-cream);
  background: var(--color-gold);
}
.btn--sm {
  padding: 0 36rpx;
  height: 72rpx;
  line-height: 72rpx;
  font-size: 26rpx;
}
.btn--block {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12rpx;
  width: 100%;
  height: 88rpx;
  line-height: 88rpx;
  font-size: 30rpx;
  font-weight: 600;
}

/* ===== 底部操作 ===== */
.bottom-space {
  height: 40rpx;
}
.footer-bar {
  padding: 16rpx 24rpx calc(16rpx + env(safe-area-inset-bottom));
  background: #ffffff;
  border-top: 1rpx solid var(--color-border);
}

/* ===== 骨架屏 ===== */
.skeleton-card {
  background: #ffffff;
  border: 1rpx solid var(--color-border);
  border-radius: var(--radius-card);
  padding: 24rpx;
  margin-bottom: 20rpx;
}
.skeleton-line {
  height: 28rpx;
  border-radius: 8rpx;
  background: var(--color-cream-deep);
  margin-bottom: 16rpx;
}
.skeleton-line--title {
  width: 50%;
  height: 34rpx;
}
.skeleton-line--short {
  width: 30%;
  margin-bottom: 0;
}
</style>
