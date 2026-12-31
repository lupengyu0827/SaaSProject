<template>
  <view class="page">
    <!-- 搜索栏 -->
    <view class="search-bar">
      <view class="search-input-wrap">
        <svg class="icon icon-search" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round">
          <circle cx="11" cy="11" r="7" />
          <line x1="16.5" y1="16.5" x2="21" y2="21" />
        </svg>
        <input
          v-model="keyword"
          class="search-input"
          placeholder="搜索客户姓名 / 手机号"
          placeholder-class="search-placeholder"
          confirm-type="search"
          @confirm="onSearch"
          @input="onKeywordInput"
        />
        <view v-if="keyword" class="search-clear" @tap="clearKeyword">
          <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round">
            <line x1="6" y1="6" x2="18" y2="18" />
            <line x1="18" y1="6" x2="6" y2="18" />
          </svg>
        </view>
      </view>
    </view>

    <!-- 标签筛选 -->
    <scroll-view scroll-x class="tag-scroll" :show-scrollbar="false">
      <view class="tag-row">
        <view
          v-for="tag in tagOptions"
          :key="tag"
          class="tag-chip"
          :class="{ 'tag-chip--active': activeTag === tag }"
          @tap="toggleTag(tag)"
        >
          {{ tag }}
        </view>
      </view>
    </scroll-view>

    <!-- 加载状态 -->
    <view v-if="status === 'loading'" class="state-block">
      <view v-for="i in 4" :key="i" class="skeleton-card">
        <view class="skeleton-line skeleton-line--title" />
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
      <text class="state-text">客户数据加载失败，请检查网络后重试</text>
      <button class="btn btn--outline" @tap="loadList">重新加载</button>
    </view>

    <!-- 空状态 -->
    <view v-else-if="filteredList.length === 0" class="state-block state-block--center">
      <svg class="state-icon" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="21" cy="21" r="12" />
        <line x1="30" y1="30" x2="40" y2="40" />
        <line x1="16" y1="21" x2="26" y2="21" />
      </svg>
      <text class="state-text">{{ keyword || activeTag !== '全部' ? '没有符合条件的客户' : '暂无客户数据' }}</text>
      <button v-if="keyword || activeTag !== '全部'" class="btn btn--outline" @tap="resetFilter">清除筛选条件</button>
    </view>

    <!-- 客户列表 -->
    <scroll-view v-else scroll-y class="list-scroll">
      <view
        v-for="customer in filteredList"
        :key="customer.id"
        class="customer-card"
        @tap="goDetail(customer.id)"
      >
        <view class="card-head">
          <view class="customer-main">
            <text class="customer-name">{{ customer.name }}</text>
            <text class="customer-phone">{{ customer.phone }}</text>
          </view>
          <view class="level-badge" :class="'level-badge--' + customer.level">
            {{ levelText(customer.level) }}
          </view>
        </view>

        <view v-if="customer.tags.length" class="card-tags">
          <text v-for="tag in customer.tags" :key="tag" class="mini-tag">{{ tag }}</text>
        </view>

        <view class="card-stats">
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

        <view class="card-foot">
          <text class="follow-hint" :class="{ 'follow-hint--warn': customer.followDays >= 7 }">
            {{ customer.followDays >= 7 ? '已 ' + customer.followDays + ' 天未跟进' : customer.followDays + ' 天前跟进' }}
          </text>
          <svg class="icon icon-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="9 6 15 12 9 18" />
          </svg>
        </view>
      </view>
      <view class="list-bottom">共 {{ filteredList.length }} 位客户</view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

interface Customer {
  id: string
  name: string
  phone: string
  level: 'gold' | 'silver' | 'normal'
  tags: string[]
  totalAmount: number
  orderCount: number
  lastPurchaseDays: number
  followDays: number
}

type LoadStatus = 'loading' | 'success' | 'error'

const keyword = ref('')
const activeTag = ref('全部')
const status = ref<LoadStatus>('loading')
const list = ref<Customer[]>([])

// TODO: 真实接口对接后，标签列表应从客户标签统计接口获取 GET /api/merchant/customer/tags
const tagOptions = ['全部', '高价值', '回头客', '新客户', '意向客户', '待激活', '批发意向']

// TODO: mock 数据 —— 替换为 GET /api/merchant/customers?keyword=&tag=&page=&pageSize=
const mockCustomers: Customer[] = [
  { id: 'c001', name: '陈女士', phone: '138****2041', level: 'gold', tags: ['高价值', '回头客'], totalAmount: 12860, orderCount: 32, lastPurchaseDays: 3, followDays: 2 },
  { id: 'c002', name: '王先生', phone: '156****8830', level: 'gold', tags: ['高价值', '批发意向'], totalAmount: 24300, orderCount: 18, lastPurchaseDays: 12, followDays: 9 },
  { id: 'c003', name: '李女士', phone: '139****5566', level: 'silver', tags: ['回头客'], totalAmount: 5620, orderCount: 14, lastPurchaseDays: 6, followDays: 4 },
  { id: 'c004', name: '赵先生', phone: '188****1029', level: 'normal', tags: ['新客户'], totalAmount: 380, orderCount: 1, lastPurchaseDays: 2, followDays: 1 },
  { id: 'c005', name: '刘女士', phone: '137****7745', level: 'silver', tags: ['意向客户'], totalAmount: 1980, orderCount: 5, lastPurchaseDays: 21, followDays: 12 },
  { id: 'c006', name: '孙先生', phone: '150****3312', level: 'normal', tags: ['待激活'], totalAmount: 120, orderCount: 1, lastPurchaseDays: 68, followDays: 30 },
  { id: 'c007', name: '周女士', phone: '186****9027', level: 'silver', tags: ['回头客', '意向客户'], totalAmount: 4360, orderCount: 9, lastPurchaseDays: 8, followDays: 5 },
  { id: 'c008', name: '吴先生', phone: '133****6688', level: 'normal', tags: ['新客户', '意向客户'], totalAmount: 660, orderCount: 2, lastPurchaseDays: 5, followDays: 3 }
]

const filteredList = computed(() => {
  return list.value.filter((c) => {
    const kw = keyword.value.trim()
    const matchKeyword = !kw || c.name.includes(kw) || c.phone.includes(kw)
    const matchTag = activeTag.value === '全部' || c.tags.includes(activeTag.value)
    return matchKeyword && matchTag
  })
})

function loadList() {
  status.value = 'loading'
  // TODO: 真实接口对接 —— uni.request({ url: '/api/merchant/customers', data: { keyword, tag } })
  // 此处用定时器模拟网络请求耗时
  setTimeout(() => {
    list.value = mockCustomers
    status.value = 'success'
  }, 600)
}

let searchTimer: ReturnType<typeof setTimeout> | null = null
function onKeywordInput() {
  // 输入防抖，避免频繁过滤
  if (searchTimer) clearTimeout(searchTimer)
  searchTimer = setTimeout(() => { /* 仅触发 computed 重新计算 */ }, 200)
}

function onSearch() {
  // TODO: 服务端搜索场景下，在此触发接口请求
}

function clearKeyword() {
  keyword.value = ''
}

function toggleTag(tag: string) {
  activeTag.value = tag
  // TODO: 服务端筛选场景下，在此触发接口请求
}

function resetFilter() {
  keyword.value = ''
  activeTag.value = '全部'
}

function levelText(level: Customer['level']): string {
  const map: Record<Customer['level'], string> = { gold: '金卡', silver: '银卡', normal: '普通' }
  return map[level]
}

function formatAmount(amount: number): string {
  return amount.toLocaleString('zh-CN')
}

function goDetail(id: string) {
  uni.navigateTo({ url: `/pages/customer/detail?id=${id}` })
}

onMounted(loadList)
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

/* ===== 搜索栏 ===== */
.search-bar {
  padding: 20rpx 24rpx 12rpx;
}
.search-input-wrap {
  display: flex;
  align-items: center;
  gap: 16rpx;
  background: #ffffff;
  border: 1rpx solid var(--color-border);
  border-radius: var(--radius-chip);
  padding: 16rpx 28rpx;
}
.icon-search {
  color: var(--color-ink-40);
}
.search-input {
  flex: 1;
  font-size: 28rpx;
  color: var(--color-ink);
}
.search-placeholder {
  color: var(--color-ink-40);
}
.search-clear {
  display: flex;
  padding: 8rpx;
  color: var(--color-ink-40);
}

/* ===== 标签筛选 ===== */
.tag-scroll {
  white-space: nowrap;
  padding: 8rpx 0 16rpx;
}
.tag-row {
  display: inline-flex;
  gap: 16rpx;
  padding: 0 24rpx;
}
.tag-chip {
  padding: 10rpx 28rpx;
  font-size: 24rpx;
  color: var(--color-ink-60);
  background: #ffffff;
  border: 1rpx solid var(--color-border);
  border-radius: var(--radius-chip);
}
.tag-chip--active {
  color: var(--color-ink);
  font-weight: 600;
  background: var(--color-gold-bg);
  border-color: var(--color-gold);
}

/* ===== 列表 ===== */
.list-scroll {
  flex: 1;
  padding: 8rpx 24rpx 0;
  box-sizing: border-box;
}
.customer-card {
  background: #ffffff;
  border: 1rpx solid var(--color-border);
  border-radius: var(--radius-card);
  padding: 24rpx;
  margin-bottom: 20rpx;
}
.card-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
}
.customer-main {
  display: flex;
  align-items: baseline;
  gap: 16rpx;
}
.customer-name {
  font-size: 32rpx;
  font-weight: 600;
}
.customer-phone {
  font-size: 24rpx;
  color: var(--color-ink-40);
}
.level-badge {
  font-size: 20rpx;
  padding: 4rpx 16rpx;
  border-radius: var(--radius-chip);
  flex-shrink: 0;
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
  background: transparent;
  border: 1rpx solid var(--color-border);
}

.card-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
  margin-top: 16rpx;
}
.mini-tag {
  font-size: 20rpx;
  color: var(--color-gold);
  background: var(--color-gold-bg);
  padding: 4rpx 14rpx;
  border-radius: 8rpx;
}

.card-stats {
  display: flex;
  margin-top: 24rpx;
  padding: 20rpx 0;
  border-top: 1rpx solid var(--color-border);
  border-bottom: 1rpx solid var(--color-border);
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

.card-foot {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 16rpx;
}
.follow-hint {
  font-size: 22rpx;
  color: var(--color-ink-40);
}
.follow-hint--warn {
  color: var(--color-danger);
}
.icon-arrow {
  width: 28rpx;
  height: 28rpx;
  color: var(--color-ink-40);
}
.list-bottom {
  text-align: center;
  font-size: 22rpx;
  color: var(--color-ink-40);
  padding: 16rpx 0 40rpx;
}

/* ===== 状态块（加载 / 错误 / 空） ===== */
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
  text-align: center;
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
