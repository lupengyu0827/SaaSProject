<template>
  <view class="notice-page">
    <!-- ==================== 分类切换栏 ==================== -->
    <view class="tab-bar">
      <view
        v-for="tab in tabs"
        :key="tab.key"
        class="tab-item"
        :class="{ 'tab-item--active': activeTab === tab.key }"
        hover-class="tab-item--hover"
        @tap="switchTab(tab.key)"
      >
        <view class="tab-label-wrap">
          <text class="tab-label">{{ tab.label }}</text>
          <!-- 分类未读角标 -->
          <view v-if="unreadCountOf(tab.key) > 0" class="tab-badge">
            <text class="tab-badge-text">{{ unreadCountOf(tab.key) > 99 ? '99+' : unreadCountOf(tab.key) }}</text>
          </view>
        </view>
        <view class="tab-underline" />
      </view>
      <view class="tab-extra" hover-class="tab-item--hover" @tap="markAllRead">
        <text class="tab-extra-text">全部已读</text>
      </view>
    </view>

    <!-- ==================== 加载态 ==================== -->
    <view v-if="pageState === 'loading'" class="state-container">
      <view class="spinner" />
      <text class="state-desc">消息加载中…</text>
      <!-- 演示面板：切换空/加载/错误态（上线可删除） -->
      <view class="demo-panel">
        <text class="demo-panel-title">演示切换（上线删除）</text>
        <view class="demo-panel-row">
          <text
            v-for="it in demoStateItems"
            :key="it.key"
            class="demo-panel-tag"
            :class="{ 'demo-panel-tag--active': pageState === it.key }"
            @tap="switchDemoState(it.key)"
          >{{ it.label }}</text>
        </view>
      </view>
    </view>

    <!-- ==================== 错误态 ==================== -->
    <view v-else-if="pageState === 'error'" class="state-container">
      <svg class="state-icon" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M24 6L2 42h44L24 6Z" />
        <line x1="24" y1="20" x2="24" y2="30" />
        <line x1="24" y1="36" x2="24.01" y2="36" />
      </svg>
      <text class="state-title">加载失败</text>
      <text class="state-desc">{{ errorMessage || '网络异常，请稍后重试' }}</text>
      <view class="state-btn" hover-class="state-btn--hover" @tap="loadNotices">重新加载</view>
      <!-- 演示面板：切换空/加载/错误态（上线可删除） -->
      <view class="demo-panel">
        <text class="demo-panel-title">演示切换（上线删除）</text>
        <view class="demo-panel-row">
          <text
            v-for="it in demoStateItems"
            :key="it.key"
            class="demo-panel-tag"
            :class="{ 'demo-panel-tag--active': pageState === it.key }"
            @tap="switchDemoState(it.key)"
          >{{ it.label }}</text>
        </view>
      </view>
    </view>

    <!-- ==================== 空态 ==================== -->
    <view v-else-if="pageState === 'empty'" class="state-container">
      <svg class="state-icon" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M38 16a14 14 0 1 0-28 0c0 10-4 12-4 12h36s-4-2-4-12" />
        <path d="M20 38a4 4 0 0 0 8 0" />
      </svg>
      <text class="state-title">暂无{{ activeTabLabel }}消息</text>
      <text class="state-desc">有新消息时会第一时间通知你</text>
      <!-- 演示面板：切换空/加载/错误态（上线可删除） -->
      <view class="demo-panel">
        <text class="demo-panel-title">演示切换（上线删除）</text>
        <view class="demo-panel-row">
          <text
            v-for="it in demoStateItems"
            :key="it.key"
            class="demo-panel-tag"
            :class="{ 'demo-panel-tag--active': pageState === it.key }"
            @tap="switchDemoState(it.key)"
          >{{ it.label }}</text>
        </view>
      </view>
    </view>

    <!-- ==================== 消息列表 ==================== -->
    <scroll-view v-else scroll-y class="notice-scroll" :show-scrollbar="false" :enhanced="true">
      <view v-for="group in groupedNotices" :key="group.label" class="notice-group">
        <!-- 时间分组标题 -->
        <view class="group-header">
          <text class="group-label">{{ group.label }}</text>
        </view>

        <view
          v-for="item in group.items"
          :key="item.id"
          class="notice-item"
          :class="{ 'notice-item--read': item.read }"
          hover-class="notice-item--hover"
          @tap="handleTapItem(item)"
        >
          <!-- 分类图标 -->
          <view class="notice-icon" :class="`notice-icon--${item.category}`">
            <svg v-if="item.category === 'order'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
              <path d="M6 3h12l2 5H4l2-5Z" />
              <path d="M4 8h16v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8Z" />
              <path d="M9 12h6" />
            </svg>
            <svg v-else-if="item.category === 'activity'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
              <rect x="4" y="8" width="16" height="13" rx="2" />
              <path d="M12 8v13M4 13h16" />
              <path d="M12 8c-1.5 0-4-.5-4-3 0-1.5 1.5-2.5 3-1.5S12 8 12 8Zm0 0c1.5 0 4-.5 4-3 0-1.5-1.5-2.5-3-1.5S12 8 12 8Z" />
            </svg>
            <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
              <path d="M18 9a6 6 0 1 0-12 0c0 5-2 6-2 6h16s-2-1-2-6" />
              <path d="M10 19a2 2 0 0 0 4 0" />
            </svg>
          </view>

          <!-- 消息内容 -->
          <view class="notice-body">
            <view class="notice-top-row">
              <text class="notice-title">{{ item.title }}</text>
              <text class="notice-time">{{ formatItemTime(item.time) }}</text>
            </view>
            <view class="notice-bottom-row">
              <text class="notice-content">{{ item.content }}</text>
              <!-- 单条未读点 -->
              <view v-if="!item.read" class="unread-dot" />
            </view>
          </view>
        </view>
      </view>

      <!-- 演示面板：切换空/加载/错误态（上线可删除） -->
      <view class="demo-panel">
        <text class="demo-panel-title">演示切换（上线删除）</text>
        <view class="demo-panel-row">
          <text
            v-for="it in demoStateItems"
            :key="it.key"
            class="demo-panel-tag"
            :class="{ 'demo-panel-tag--active': pageState === it.key }"
            @tap="switchDemoState(it.key)"
          >{{ it.label }}</text>
        </view>
      </view>
      <view class="list-bottom-placeholder" />
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'

/* ============================================================
 * 演示面板配置（仅用于开发演示空/加载/错误态，上线可删除）
 * ============================================================ */
const demoStateItems: { key: PageState; label: string }[] = [
  { key: 'success', label: '正常' },
  { key: 'loading', label: '加载' },
  { key: 'error', label: '错误' },
  { key: 'empty', label: '空态' }
]

/* ============================================================
 * 类型定义
 * ============================================================ */
type PageState = 'loading' | 'success' | 'empty' | 'error'
type Category = 'order' | 'activity' | 'system'

interface NoticeItem {
  id: string
  category: Category
  title: string
  content: string
  time: number
  read: boolean
}
interface NoticeGroup {
  label: string
  items: NoticeItem[]
}

/* ============================================================
 * Mock 演示开关（开发期使用，接入真实接口后可删除）
 *  - DEMO_MOCK_ERROR = true : 模拟接口抛错 -> 错误态
 *  - DEMO_MOCK_EMPTY = true : 模拟无数据 -> 空态
 *  也可以在页面底部“演示切换”面板手动切换
 * ============================================================ */
const DEMO_MOCK_ERROR = false
const DEMO_MOCK_EMPTY = false

/* ============================================================
 * 页面状态
 * ============================================================ */
const tabs: { key: Category; label: string }[] = [
  { key: 'order', label: '订单' },
  { key: 'activity', label: '活动' },
  { key: 'system', label: '系统' }
]
const activeTab = ref<Category>('order')
const pageState = ref<PageState>('loading')
const errorMessage = ref('')
const notices = ref<NoticeItem[]>([])

const activeTabLabel = computed(() => tabs.find((t) => t.key === activeTab.value)?.label || '')

/* ============================================================
 * Mock 数据（TODO：替换为真实接口返回）
 * ============================================================ */
const HOUR = 3600 * 1000
const DAY = 24 * HOUR

function buildMockNotices(): NoticeItem[] {
  const now = Date.now()
  return [
    { id: 'n101', category: 'order', title: '订单已发货', content: '您的订单 202506180931470086 已由顺丰揽收，正在火速赶往您身边。', time: now - 1 * HOUR, read: false },
    { id: 'n102', category: 'order', title: '订单支付成功', content: '订单 202506180931470086 支付成功，商家正在备货中。', time: now - 5 * HOUR, read: false },
    { id: 'n103', category: 'order', title: '退款到账提醒', content: '订单 202506010812330012 的退款 ¥269.00 已原路退回，请注意查收。', time: now - 1 * DAY - 2 * HOUR, read: true },
    { id: 'n104', category: 'order', title: '交易完成提醒', content: '订单 202505201930220056 已交易完成，感谢购买，欢迎对商品进行评价。', time: now - 5 * DAY, read: true },
    { id: 'n201', category: 'activity', title: '会员日专享', content: '本周五会员日，全场满 500 减 80，黄金会员额外享 95 折，点击查看详情。', time: now - 3 * HOUR, read: false },
    { id: 'n202', category: 'activity', title: '新品首发预约', content: '秋季新款丝巾系列开启预约，预约成功可领取 30 元无门槛优惠券。', time: now - 2 * DAY, read: false },
    { id: 'n203', category: 'activity', title: '618 返场活动', content: '618 返场最后 24 小时，爆款低至 5 折起，错过再等一年。', time: now - 8 * DAY, read: true },
    { id: 'n301', category: 'system', title: '账号安全提醒', content: '您的账号于新设备登录，如非本人操作，请立即修改密码并绑定手机。', time: now - 6 * HOUR, read: false },
    { id: 'n302', category: 'system', title: '服务协议更新', content: '《用户服务协议》与《隐私政策》已于 2025-06-15 更新，点击查看变更内容。', time: now - 4 * DAY, read: true },
    { id: 'n303', category: 'system', title: '系统维护公告', content: '平台将于本周日凌晨 02:00-04:00 进行系统维护，期间部分功能暂不可用。', time: now - 10 * DAY, read: true }
  ]
}

/* ============================================================
 * 数据加载
 * ============================================================ */
onLoad(() => {
  loadNotices()
})

onShow(() => {
  // TODO(接口-未读数同步)：返回本页时可重新拉取各分类未读数，保持角标与详情页已读状态一致
})

function loadNotices() {
  pageState.value = 'loading'
  errorMessage.value = ''
  fetchNotices(activeTab.value)
    .then((list) => {
      notices.value = list
      pageState.value = currentList.value.length ? 'success' : 'empty'
    })
    .catch((err: Error) => {
      // TODO(接口-异常处理)：401 -> 跳转登录；网络错误/超时 -> 当前错误态
      errorMessage.value = err.message || '网络异常，请稍后重试'
      pageState.value = 'error'
    })
}

/**
 * TODO(接口-消息列表)：替换为真实请求
 *   请求：GET /api/v1/messages?category={category}&page=1&pageSize=50
 *   入参：category: 'order' | 'activity' | 'system'；分页参数 page / pageSize
 *   出参：{ code: 0, data: { list: NoticeItem[], total: number, unreadCount: Record<Category, number> } }
 *   说明：当前为全量 mock；接入后建议按分类分页加载，下拉刷新 + 上拉加载更多
 *   异常：code!==0 或网络错误时 reject(Error)
 */
function fetchNotices(_category: Category): Promise<NoticeItem[]> {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      if (DEMO_MOCK_ERROR) return reject(new Error('模拟接口异常：服务暂不可用'))
      if (DEMO_MOCK_EMPTY) return resolve([])
      resolve(buildMockNotices())
    }, 500)
  })
}

/* ============================================================
 * 列表计算：分类过滤 + 时间分组
 * ============================================================ */
const currentList = computed(() =>
  notices.value.filter((n) => n.category === activeTab.value).sort((a, b) => b.time - a.time)
)

function groupLabelOf(ts: number): string {
  const now = new Date()
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  if (ts >= startOfToday) return '今天'
  if (ts >= startOfToday - DAY) return '昨天'
  if (ts >= startOfToday - 6 * DAY) return '近一周'
  return '更早'
}

const groupedNotices = computed<NoticeGroup[]>(() => {
  const order = ['今天', '昨天', '近一周', '更早']
  const map = new Map<string, NoticeItem[]>()
  for (const item of currentList.value) {
    const label = groupLabelOf(item.time)
    if (!map.has(label)) map.set(label, [])
    map.get(label)!.push(item)
  }
  return order.filter((label) => map.has(label)).map((label) => ({ label, items: map.get(label)! }))
})

/* ============================================================
 * 未读相关
 * ============================================================ */
function unreadCountOf(category: Category): number {
  return notices.value.filter((n) => n.category === category && !n.read).length
}

/**
 * TODO(接口-标记已读)：替换为真实请求
 *   请求：PATCH /api/v1/messages/{id}/read
 *   入参：id（路径参数）
 *   出参：{ code: 0 }
 *   说明：前端先乐观更新本地状态，接口失败时回滚并 toast 提示
 */
function markRead(item: NoticeItem) {
  if (item.read) return
  item.read = true // mock 乐观更新
}

/**
 * TODO(接口-全部已读)：
 *   请求：PATCH /api/v1/messages/read-all?category={category}
 *   出参：{ code: 0 }
 */
function markAllRead() {
  const hasUnread = currentList.value.some((n) => !n.read)
  if (!hasUnread) {
    uni.showToast({ title: '当前分类没有未读消息', icon: 'none' })
    return
  }
  currentList.value.forEach((n) => (n.read = true))
  uni.showToast({ title: '已全部标记为已读', icon: 'none' })
}

/* ============================================================
 * 交互
 * ============================================================ */
function switchTab(key: Category) {
  if (activeTab.value === key) return
  activeTab.value = key
  // TODO(接口-分类加载)：接入分页后，切换分类时若该分类无缓存数据则触发 loadNotices()
  if (pageState.value !== 'error') {
    pageState.value = currentList.value.length ? 'success' : 'empty'
  }
}

/**
 * TODO(跳转-消息详情)：按消息类型跳转
 *   订单消息：/pages/order/detail?orderId=xxx
 *   活动消息：/pages/activity/detail?id=xxx 或打开 H5
 *   系统消息：/pages/notice/detail?id=xxx
 */
function handleTapItem(item: NoticeItem) {
  markRead(item)
  uni.showToast({ title: `mock：打开「${item.title}」详情`, icon: 'none' })
}

function switchDemoState(state: string) {
  if (state === 'success') {
    loadNotices()
    return
  }
  if (state === 'loading') {
    pageState.value = 'loading'
    return
  }
  if (state === 'error') {
    errorMessage.value = '演示：模拟接口请求失败'
    pageState.value = 'error'
    return
  }
  pageState.value = 'empty'
}

/* ============================================================
 * 时间格式化
 * ============================================================ */
function pad(n: number): string {
  return String(n).padStart(2, '0')
}

function formatItemTime(ts: number): string {
  const d = new Date(ts)
  const label = groupLabelOf(ts)
  if (label === '今天') return `${pad(d.getHours())}:${pad(d.getMinutes())}`
  if (label === '昨天') return `昨天 ${pad(d.getHours())}:${pad(d.getMinutes())}`
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}
</script>

<style scoped>
/* ============================================================
 * 设计令牌（CSS 变量统一管理的颜色 / 间距 / 圆角 / 字号 / 阴影）
 * ============================================================ */
.notice-page {
  --color-primary: #c8a45d;
  --color-primary-deep: #a8833f;
  --color-primary-light: rgba(200, 164, 93, 0.12);
  --color-text-primary: #1f2329;
  --color-text-secondary: #6b7280;
  --color-text-tertiary: #9ca3af;
  --color-danger: #e5484d;
  --color-border: #eef0f2;
  --color-bg-page: #ffffff;
  --color-bg-soft: #fafafa;
  --color-unread-bg: #fffdf8;
  --spacing-xs: 8rpx;
  --spacing-sm: 16rpx;
  --spacing-md: 24rpx;
  --spacing-lg: 32rpx;
  --spacing-xl: 48rpx;
  --radius-sm: 12rpx;
  --radius-md: 20rpx;
  --radius-full: 999rpx;
  --font-xs: 22rpx;
  --font-sm: 24rpx;
  --font-md: 28rpx;
  --font-lg: 32rpx;
  --shadow-card: 0 4rpx 24rpx rgba(31, 35, 41, 0.04);

  height: 100vh;
  background: var(--color-bg-page);
  display: flex;
  flex-direction: column;
}

/* ==================== 分类切换栏 ==================== */
.tab-bar {
  display: flex;
  align-items: center;
  padding: 0 var(--spacing-md);
  border-bottom: 1rpx solid var(--color-border);
  background: var(--color-bg-page);
  flex-shrink: 0;
}
.tab-item {
  padding: var(--spacing-md) var(--spacing-sm);
  display: flex;
  flex-direction: column;
  align-items: center;
  min-height: 88rpx;
  justify-content: center;
}
.tab-item--hover {
  opacity: 0.7;
}
.tab-label-wrap {
  position: relative;
  display: flex;
  align-items: center;
}
.tab-label {
  font-size: var(--font-md);
  color: var(--color-text-secondary);
}
.tab-item--active .tab-label {
  color: var(--color-text-primary);
  font-weight: 600;
}
.tab-underline {
  margin-top: var(--spacing-xs);
  width: 40rpx;
  height: 6rpx;
  border-radius: var(--radius-full);
  background: transparent;
}
.tab-item--active .tab-underline {
  background: var(--color-primary);
}
.tab-badge {
  position: absolute;
  top: -12rpx;
  right: -48rpx;
  min-width: 32rpx;
  height: 32rpx;
  padding: 0 8rpx;
  border-radius: var(--radius-full);
  background: var(--color-danger);
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
}
.tab-badge-text {
  font-size: 18rpx;
  color: #ffffff;
  line-height: 1;
}
.tab-extra {
  margin-left: auto;
  padding: var(--spacing-sm);
  min-height: 64rpx;
  display: flex;
  align-items: center;
}
.tab-extra-text {
  font-size: var(--font-xs);
  color: var(--color-primary-deep);
}

/* ==================== 通用状态块 ==================== */
.state-container {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: var(--spacing-xl);
  box-sizing: border-box;
}
.spinner {
  width: 56rpx;
  height: 56rpx;
  border: 4rpx solid var(--color-border);
  border-top-color: var(--color-primary);
  border-radius: 50%;
  animation: spin 0.9s linear infinite;
  margin-bottom: var(--spacing-md);
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
.state-icon {
  width: 96rpx;
  height: 96rpx;
  color: var(--color-text-tertiary);
  margin-bottom: var(--spacing-md);
}
.state-title {
  font-size: var(--font-lg);
  font-weight: 600;
  color: var(--color-text-primary);
  margin-bottom: var(--spacing-xs);
}
.state-desc {
  font-size: var(--font-sm);
  color: var(--color-text-secondary);
  text-align: center;
  line-height: 1.6;
}
.state-btn {
  margin-top: var(--spacing-lg);
  padding: 0 56rpx;
  height: 80rpx;
  line-height: 80rpx;
  border-radius: var(--radius-full);
  background: var(--color-primary);
  color: #ffffff;
  font-size: var(--font-md);
  min-width: 220rpx;
  text-align: center;
}
.state-btn--hover {
  opacity: 0.85;
}

/* ==================== 列表区 ==================== */
.notice-scroll {
  flex: 1;
  height: 0;
}
.group-header {
  padding: var(--spacing-md) var(--spacing-md) var(--spacing-xs);
}
.group-label {
  font-size: var(--font-xs);
  color: var(--color-text-tertiary);
}

/* ==================== 消息条目 ==================== */
.notice-item {
  display: flex;
  align-items: flex-start;
  padding: var(--spacing-md);
  background: var(--color-unread-bg);
  border-bottom: 1rpx solid var(--color-border);
  min-height: 88rpx;
}
.notice-item--read {
  background: var(--color-bg-page);
}
.notice-item--hover {
  background: var(--color-bg-soft);
}
.notice-icon {
  width: 72rpx;
  height: 72rpx;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin-right: var(--spacing-md);
  background: var(--color-primary-light);
  color: var(--color-primary-deep);
}
.notice-icon svg {
  width: 36rpx;
  height: 36rpx;
}
.notice-item--read .notice-icon {
  background: var(--color-bg-soft);
  color: var(--color-text-tertiary);
}
.notice-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.notice-top-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
}
.notice-title {
  font-size: var(--font-md);
  font-weight: 600;
  color: var(--color-text-primary);
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  margin-right: var(--spacing-sm);
}
.notice-item--read .notice-title {
  font-weight: 400;
  color: var(--color-text-secondary);
}
.notice-time {
  font-size: var(--font-xs);
  color: var(--color-text-tertiary);
  flex-shrink: 0;
}
.notice-bottom-row {
  display: flex;
  align-items: center;
  margin-top: var(--spacing-xs);
}
.notice-content {
  flex: 1;
  min-width: 0;
  font-size: var(--font-sm);
  color: var(--color-text-secondary);
  line-height: 1.5;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
.notice-item--read .notice-content {
  color: var(--color-text-tertiary);
}
.unread-dot {
  width: 16rpx;
  height: 16rpx;
  border-radius: 50%;
  background: var(--color-danger);
  flex-shrink: 0;
  margin-left: var(--spacing-sm);
}

/* ==================== 演示面板 ==================== */
.demo-panel {
  margin: var(--spacing-lg) var(--spacing-md);
  padding: var(--spacing-md);
  border: 1rpx dashed var(--color-border);
  border-radius: var(--radius-sm);
}
.demo-panel-title {
  font-size: var(--font-xs);
  color: var(--color-text-tertiary);
  display: block;
  margin-bottom: var(--spacing-sm);
}
.demo-panel-row {
  display: flex;
  flex-wrap: wrap;
  gap: var(--spacing-sm);
}
.demo-panel-tag {
  font-size: var(--font-xs);
  color: var(--color-text-secondary);
  border: 1rpx solid var(--color-border);
  border-radius: var(--radius-full);
  padding: 8rpx 24rpx;
}
.demo-panel-tag--active {
  color: var(--color-primary-deep);
  border-color: var(--color-primary);
  background: var(--color-primary-light);
}

.list-bottom-placeholder {
  height: calc(40rpx + env(safe-area-inset-bottom));
}
</style>
