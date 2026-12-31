<template>
  <view class="page">
    <!-- 搜索栏 -->
    <view class="search-bar">
      <view class="search-box">
        <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="11" cy="11" r="7" />
          <line x1="21" y1="21" x2="16.5" y2="16.5" />
        </svg>
        <input
          v-model="keyword"
          class="search-input"
          type="text"
          placeholder="搜索客户昵称 / 标签"
          placeholder-class="search-placeholder"
          confirm-type="search"
        />
        <view v-if="keyword" class="search-clear" @tap="keyword = ''">
          <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
            <line x1="6" y1="6" x2="18" y2="18" />
            <line x1="18" y1="6" x2="6" y2="18" />
          </svg>
        </view>
      </view>
    </view>

    <!-- 筛选 Tab -->
    <view class="tabs">
      <view
        v-for="tab in tabs"
        :key="tab.key"
        class="tab-item"
        :class="{ 'tab-item--active': activeTab === tab.key }"
        @tap="activeTab = tab.key"
      >
        <text>{{ tab.label }}</text>
        <text v-if="tab.key === 'unread' && totalUnread > 0" class="tab-badge">{{ totalUnread > 99 ? '99+' : totalUnread }}</text>
      </view>
    </view>

    <!-- 加载态 -->
    <view v-if="pageState === 'loading'" class="state-wrap">
      <view class="skeleton" v-for="i in 6" :key="i">
        <view class="skeleton-avatar" />
        <view class="skeleton-body">
          <view class="skeleton-line skeleton-line--w60" />
          <view class="skeleton-line skeleton-line--w90" />
        </view>
      </view>
    </view>

    <!-- 错误态 -->
    <view v-else-if="pageState === 'error'" class="state-wrap state-wrap--center">
      <svg class="state-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="12" cy="12" r="9" />
        <line x1="12" y1="8" x2="12" y2="13" />
        <circle cx="12" cy="16.5" r="0.4" fill="currentColor" />
      </svg>
      <text class="state-title">加载失败</text>
      <text class="state-desc">{{ errorMessage || '网络异常，请稍后重试' }}</text>
      <button class="state-btn" @tap="loadList">重新加载</button>
    </view>

    <!-- 空态 -->
    <view v-else-if="pageState === 'empty'" class="state-wrap state-wrap--center">
      <svg class="state-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M21 12a8 8 0 0 1-8 8H5l-2 2V12a8 8 0 0 1 8-8h2a8 8 0 0 1 8 8z" />
      </svg>
      <text class="state-title">暂无会话</text>
      <text class="state-desc">{{ keyword || activeTab !== 'all' ? '没有符合条件的会话' : '客户发起咨询后将在此展示' }}</text>
    </view>

    <!-- 会话列表 -->
    <scroll-view v-else scroll-y class="list" :refresher-enabled="true" :refresher-triggered="refreshing" @refresherrefresh="onRefresh">
      <view
        v-for="item in filteredList"
        :key="item.id"
        class="conv-item"
        @tap="openDetail(item)"
      >
        <view class="avatar-wrap">
          <image class="avatar" :src="item.avatar" mode="aspectFill" />
          <view v-if="item.online" class="online-dot" />
        </view>

        <view class="conv-main">
          <view class="conv-top">
            <text class="conv-name" :class="{ 'conv-name--unread': item.unread > 0 }">{{ item.customerName }}</text>
            <text class="conv-time">{{ formatTime(item.lastTime) }}</text>
          </view>

          <view class="conv-tags" v-if="item.tags.length">
            <text
              v-for="tag in item.tags"
              :key="tag"
              class="tag"
              :class="tagClass(tag)"
            >{{ tag }}</text>
          </view>

          <view class="conv-bottom">
            <text class="conv-last">{{ item.lastMessage }}</text>
            <view v-if="item.unread > 0" class="unread-badge">{{ item.unread > 99 ? '99+' : item.unread }}</view>
          </view>
        </view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'

/** 会话数据模型 */
interface Conversation {
  id: string
  customerName: string
  avatar: string
  tags: string[]
  lastMessage: string
  lastTime: number
  unread: number
  online: boolean
}

type TabKey = 'all' | 'unread' | 'closed'
type PageState = 'loading' | 'error' | 'empty' | 'ready'

const tabs: { key: TabKey; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'unread', label: '未读' },
  { key: 'closed', label: '已结束' }
]

const keyword = ref('')
const activeTab = ref<TabKey>('all')
const pageState = ref<PageState>('loading')
const errorMessage = ref('')
const refreshing = ref(false)
const list = ref<Conversation[]>([])
/** 已结束会话 id 集合（mock 演示用） */
const closedIds = ref<string[]>(['c-005'])

// TODO: 对接接口 GET /api/merchant/conversations，替换 mockConversations
const mockConversations: Conversation[] = [
  {
    id: 'c-001',
    customerName: '林晓雨',
    avatar: 'https://api.dicebear.com/7.x/initials/png?seed=LX&backgroundColor=4e8cff',
    tags: ['VIP', '高意向'],
    lastMessage: '这款还有 M 码吗？想再确认下尺码表',
    lastTime: Date.now() - 2 * 60 * 1000,
    unread: 3,
    online: true
  },
  {
    id: 'c-002',
    customerName: '陈先生',
    avatar: 'https://api.dicebear.com/7.x/initials/png?seed=CXS&backgroundColor=f2994a',
    tags: ['待跟进'],
    lastMessage: '好的，那帮我改成明天下午配送',
    lastTime: Date.now() - 18 * 60 * 1000,
    unread: 1,
    online: true
  },
  {
    id: 'c-003',
    customerName: '周周',
    avatar: 'https://api.dicebear.com/7.x/initials/png?seed=ZZ&backgroundColor=9b51e0',
    tags: ['新客户'],
    lastMessage: '[商品卡片] 复古帆布托特包',
    lastTime: Date.now() - 62 * 60 * 1000,
    unread: 0,
    online: false
  },
  {
    id: 'c-004',
    customerName: '吴女士',
    avatar: 'https://api.dicebear.com/7.x/initials/png?seed=WN&backgroundColor=27ae60',
    tags: ['售后', 'VIP'],
    lastMessage: '退款已经收到了，谢谢',
    lastTime: Date.now() - 3 * 60 * 60 * 1000,
    unread: 0,
    online: false
  },
  {
    id: 'c-005',
    customerName: '郑一帆',
    avatar: 'https://api.dicebear.com/7.x/initials/png?seed=ZYF&backgroundColor=eb5757',
    tags: [],
    lastMessage: '好的，了解了',
    lastTime: Date.now() - 26 * 60 * 60 * 1000,
    unread: 0,
    online: false
  }
]

const totalUnread = computed(() => list.value.reduce((sum, c) => sum + c.unread, 0))

const filteredList = computed<Conversation[]>(() => {
  let result = list.value
  if (activeTab.value === 'unread') {
    result = result.filter((c) => c.unread > 0)
  } else if (activeTab.value === 'closed') {
    result = result.filter((c) => closedIds.value.includes(c.id))
  } else {
    result = result.filter((c) => !closedIds.value.includes(c.id))
  }
  const kw = keyword.value.trim().toLowerCase()
  if (kw) {
    result = result.filter(
      (c) =>
        c.customerName.toLowerCase().includes(kw) ||
        c.tags.some((t) => t.toLowerCase().includes(kw))
    )
  }
  return result.slice().sort((a, b) => b.lastTime - a.lastTime)
})

/** 加载会话列表 */
function loadList() {
  pageState.value = 'loading'
  errorMessage.value = ''
  // TODO: 替换为真实请求 uni.request({ url: '/api/merchant/conversations', ... })
  setTimeout(() => {
    try {
      list.value = mockConversations
      pageState.value = list.value.length ? 'ready' : 'empty'
    } catch (e) {
      errorMessage.value = '数据解析失败'
      pageState.value = 'error'
    }
    refreshing.value = false
  }, 600)
}

function onRefresh() {
  refreshing.value = true
  loadList()
}

/** 进入会话详情 */
function openDetail(item: Conversation) {
  // 进入详情后本地清除未读（实际应由已读回执驱动）
  // TODO: 对接接口 POST /api/merchant/conversations/:id/read
  item.unread = 0
  uni.navigateTo({
    url: `/pages/workbench/conversation-detail?id=${item.id}&name=${encodeURIComponent(item.customerName)}`
  })
}

/** 时间格式化：今天显示时分，昨天显示"昨天"，其余显示月-日 */
function formatTime(ts: number): string {
  const d = new Date(ts)
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  const isToday = d.toDateString() === now.toDateString()
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  const isYesterday = d.toDateString() === yesterday.toDateString()
  if (isToday) return `${pad(d.getHours())}:${pad(d.getMinutes())}`
  if (isYesterday) return '昨天'
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** 标签配色映射 */
function tagClass(tag: string): string {
  if (tag === 'VIP') return 'tag--gold'
  if (tag === '售后') return 'tag--red'
  if (tag === '高意向') return 'tag--green'
  if (tag === '待跟进') return 'tag--orange'
  return 'tag--blue'
}

onLoad(() => {
  loadList()
})

onShow(() => {
  // TODO: 从详情页返回后可按需增量刷新未读数
})
</script>

<style>
/* CSS 变量：主题色、文字、背景、圆角等统一在此维护 */
page {
  --color-primary: #4e8cff;
  --color-primary-light: rgba(78, 140, 255, 0.1);
  --color-danger: #eb5757;
  --color-text: #1f2430;
  --color-text-secondary: #8a91a0;
  --color-text-placeholder: #b6bcc9;
  --color-bg: #f5f6f8;
  --color-card: #ffffff;
  --color-border: #eceef2;
  --radius-card: 24rpx;
  background-color: var(--color-bg);
}
</style>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  height: 100vh;
  background-color: var(--color-bg);
}

.icon {
  width: 32rpx;
  height: 32rpx;
  color: var(--color-text-placeholder);
  flex-shrink: 0;
}

/* 搜索栏 */
.search-bar {
  padding: 20rpx 24rpx 12rpx;
  background-color: var(--color-card);
}

.search-box {
  display: flex;
  align-items: center;
  gap: 16rpx;
  height: 72rpx;
  padding: 0 24rpx;
  background-color: var(--color-bg);
  border-radius: 36rpx;
}

.search-input {
  flex: 1;
  font-size: 26rpx;
  color: var(--color-text);
}

.search-placeholder {
  color: var(--color-text-placeholder);
  font-size: 26rpx;
}

.search-clear {
  display: flex;
}

/* Tab */
.tabs {
  display: flex;
  gap: 48rpx;
  padding: 8rpx 32rpx 0;
  background-color: var(--color-card);
  border-bottom: 1rpx solid var(--color-border);
}

.tab-item {
  position: relative;
  display: flex;
  align-items: center;
  padding: 16rpx 0 20rpx;
  font-size: 28rpx;
  color: var(--color-text-secondary);
}

.tab-item--active {
  color: var(--color-primary);
  font-weight: 600;
}

.tab-item--active::after {
  content: '';
  position: absolute;
  left: 50%;
  bottom: 0;
  transform: translateX(-50%);
  width: 40rpx;
  height: 6rpx;
  border-radius: 3rpx;
  background-color: var(--color-primary);
}

.tab-badge {
  margin-left: 8rpx;
  min-width: 32rpx;
  height: 32rpx;
  padding: 0 8rpx;
  border-radius: 16rpx;
  background-color: var(--color-danger);
  color: #fff;
  font-size: 20rpx;
  line-height: 32rpx;
  text-align: center;
}

/* 列表 */
.list {
  flex: 1;
  overflow: hidden;
}

.conv-item {
  display: flex;
  gap: 20rpx;
  padding: 28rpx 24rpx;
  background-color: var(--color-card);
  border-bottom: 1rpx solid var(--color-border);
}

.avatar-wrap {
  position: relative;
  flex-shrink: 0;
}

.avatar {
  width: 96rpx;
  height: 96rpx;
  border-radius: 50%;
  background-color: var(--color-border);
}

.online-dot {
  position: absolute;
  right: 2rpx;
  bottom: 2rpx;
  width: 20rpx;
  height: 20rpx;
  border-radius: 50%;
  background-color: #27ae60;
  border: 4rpx solid var(--color-card);
}

.conv-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}

.conv-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.conv-name {
  font-size: 30rpx;
  color: var(--color-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.conv-name--unread {
  font-weight: 600;
}

.conv-time {
  flex-shrink: 0;
  font-size: 22rpx;
  color: var(--color-text-placeholder);
}

.conv-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8rpx;
}

.tag {
  padding: 2rpx 12rpx;
  border-radius: 8rpx;
  font-size: 20rpx;
  line-height: 32rpx;
}

.tag--gold { color: #b8860b; background-color: rgba(242, 201, 76, 0.18); }
.tag--red { color: var(--color-danger); background-color: rgba(235, 87, 87, 0.1); }
.tag--green { color: #219653; background-color: rgba(39, 174, 96, 0.12); }
.tag--orange { color: #d9730d; background-color: rgba(242, 153, 74, 0.15); }
.tag--blue { color: var(--color-primary); background-color: var(--color-primary-light); }

.conv-bottom {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16rpx;
}

.conv-last {
  flex: 1;
  min-width: 0;
  font-size: 26rpx;
  color: var(--color-text-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.unread-badge {
  flex-shrink: 0;
  min-width: 36rpx;
  height: 36rpx;
  padding: 0 10rpx;
  border-radius: 18rpx;
  background-color: var(--color-danger);
  color: #fff;
  font-size: 22rpx;
  line-height: 36rpx;
  text-align: center;
}

/* 状态（加载 / 错误 / 空） */
.state-wrap {
  flex: 1;
  padding: 24rpx;
}

.state-wrap--center {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16rpx;
}

.state-icon {
  width: 120rpx;
  height: 120rpx;
  color: var(--color-text-placeholder);
}

.state-title {
  font-size: 30rpx;
  color: var(--color-text);
  font-weight: 600;
}

.state-desc {
  font-size: 26rpx;
  color: var(--color-text-secondary);
}

.state-btn {
  margin-top: 24rpx;
  padding: 0 64rpx;
  height: 72rpx;
  line-height: 72rpx;
  border-radius: 36rpx;
  background-color: var(--color-primary);
  color: #fff;
  font-size: 28rpx;
}

/* 骨架屏 */
.skeleton {
  display: flex;
  gap: 20rpx;
  padding: 28rpx 24rpx;
  background-color: var(--color-card);
  border-bottom: 1rpx solid var(--color-border);
}

.skeleton-avatar {
  width: 96rpx;
  height: 96rpx;
  border-radius: 50%;
  background-color: var(--color-border);
}

.skeleton-body {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 16rpx;
}

.skeleton-line {
  height: 24rpx;
  border-radius: 12rpx;
  background-color: var(--color-border);
}

.skeleton-line--w60 { width: 60%; }
.skeleton-line--w90 { width: 90%; }
</style>
