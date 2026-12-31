<template>
  <view class="page">
    <!-- 顶部客户信息条 -->
    <view class="customer-bar">
      <view class="customer-info">
        <text class="customer-name">{{ customerName || '客户' }}</text>
        <view class="customer-tags" v-if="customerTags.length">
          <text v-for="tag in customerTags" :key="tag" class="tag">{{ tag }}</text>
        </view>
      </view>
      <view class="customer-action" @tap="onToggleEnd">
        <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z" />
        </svg>
        <text class="customer-action-text">{{ ended ? '恢复会话' : '结束会话' }}</text>
      </view>
    </view>

    <!-- 加载态 -->
    <view v-if="pageState === 'loading'" class="state-wrap state-wrap--center">
      <view class="loading-ring" />
      <text class="state-desc">正在加载聊天记录…</text>
    </view>

    <!-- 错误态 -->
    <view v-else-if="pageState === 'error'" class="state-wrap state-wrap--center">
      <svg class="state-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="12" cy="12" r="9" />
        <line x1="12" y1="8" x2="12" y2="13" />
        <circle cx="12" cy="16.5" r="0.4" fill="currentColor" />
      </svg>
      <text class="state-title">聊天记录加载失败</text>
      <text class="state-desc">{{ errorMessage || '网络异常，请稍后重试' }}</text>
      <button class="state-btn" @tap="loadMessages">重新加载</button>
    </view>

    <template v-else>
      <!-- 消息区 -->
      <scroll-view
        scroll-y
        class="msg-scroll"
        :scroll-into-view="scrollIntoId"
        :scroll-with-animation="true"
        @scrolltoupper="loadHistory"
      >
        <!-- 加载更早记录 -->
        <view class="history-tip">
          <view v-if="historyLoading" class="history-loading">
            <view class="loading-ring loading-ring--small" />
            <text>加载中…</text>
          </view>
          <text v-else-if="!hasMoreHistory">没有更早的记录了</text>
          <text v-else>上拉加载更早记录</text>
        </view>

        <!-- 空态 -->
        <view v-if="messages.length === 0" class="state-wrap state-wrap--center msg-empty">
          <svg class="state-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
            <path d="M21 12a8 8 0 0 1-8 8H5l-2 2V12a8 8 0 0 1 8-8h2a8 8 0 0 1 8 8z" />
          </svg>
          <text class="state-title">暂无消息</text>
          <text class="state-desc">发送第一条消息，开始服务客户吧</text>
        </view>

        <view v-for="msg in messages" :key="msg.id" :id="'msg-' + msg.id">
          <!-- 时间分隔 -->
          <view v-if="msg.showTime" class="time-divider">{{ formatDividerTime(msg.time) }}</view>

          <!-- 系统提示 -->
          <view v-if="msg.type === 'system'" class="system-msg">{{ msg.content }}</view>

          <!-- 普通消息 -->
          <view v-else class="msg-row" :class="msg.from === 'me' ? 'msg-row--right' : 'msg-row--left'">
            <image class="msg-avatar" :src="msg.from === 'me' ? merchantAvatar : customerAvatar" mode="aspectFill" />
            <view class="msg-body">
              <!-- 文本 -->
              <view v-if="msg.type === 'text'" class="bubble" :class="msg.from === 'me' ? 'bubble--me' : 'bubble--other'">
                <text class="bubble-text">{{ msg.content }}</text>
              </view>
              <!-- 商品卡片占位 -->
              <view v-else-if="msg.type === 'product'" class="product-card" @tap="onProductTap(msg)">
                <view class="product-cover">
                  <svg class="product-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M21 8l-9-5-9 5v8l9 5 9-5V8z" />
                    <path d="M3.3 8.7L12 13.4l8.7-4.7" />
                    <path d="M12 13.4V21" />
                  </svg>
                </view>
                <view class="product-info">
                  <text class="product-title">{{ msg.product?.title || '商品名称' }}</text>
                  <text class="product-price">¥ {{ msg.product?.price ?? '--' }}</text>
                </view>
              </view>
              <text class="msg-time">{{ formatMsgTime(msg.time) }}</text>
            </view>
          </view>
        </view>
      </scroll-view>

      <!-- 快捷回复面板 -->
      <view v-if="showQuickPanel" class="quick-panel">
        <view class="quick-panel-header">
          <text class="quick-panel-title">快捷回复</text>
          <view class="quick-panel-manage" @tap="goQuickManage">
            <text>管理</text>
            <svg class="icon icon--small" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </view>
        </view>
        <scroll-view scroll-y class="quick-list">
          <view v-if="quickReplies.length === 0" class="quick-empty">暂无快捷回复，点击右上角"管理"添加</view>
          <view
            v-for="qr in quickReplies"
            :key="qr.id"
            class="quick-item"
            @tap="useQuickReply(qr)"
          >
            <text class="quick-item-title">{{ qr.title }}</text>
            <text class="quick-item-content">{{ qr.content }}</text>
          </view>
        </scroll-view>
      </view>

      <!-- 扩展面板（发送商品卡片占位） -->
      <view v-if="showMorePanel" class="more-panel">
        <view class="more-item" @tap="sendProductCard">
          <view class="more-icon-wrap">
            <svg class="more-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21 8l-9-5-9 5v8l9 5 9-5V8z" />
              <path d="M3.3 8.7L12 13.4l8.7-4.7" />
              <path d="M12 13.4V21" />
            </svg>
          </view>
          <text class="more-label">商品卡片</text>
        </view>
      </view>

      <!-- 输入栏 -->
      <view class="input-bar">
        <view class="input-tool" @tap="toggleQuickPanel">
          <svg class="icon" :class="{ 'icon--active': showQuickPanel }" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
          </svg>
        </view>
        <input
          v-model="draft"
          class="msg-input"
          type="text"
          :placeholder="ended ? '会话已结束' : '输入消息…'"
          placeholder-class="input-placeholder"
          :disabled="ended"
          confirm-type="send"
          @confirm="sendText"
          @focus="closePanels"
        />
        <view class="input-tool" @tap="toggleMorePanel">
          <svg class="icon" :class="{ 'icon--active': showMorePanel }" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
            <circle cx="12" cy="12" r="9" />
            <line x1="12" y1="8" x2="12" y2="16" />
            <line x1="8" y1="12" x2="16" y2="12" />
          </svg>
        </view>
        <button
          class="send-btn"
          :class="{ 'send-btn--disabled': !draft.trim() || ended }"
          :disabled="!draft.trim() || ended"
          @tap="sendText"
        >发送</button>
      </view>
    </template>
  </view>
</template>

<script setup lang="ts">
import { nextTick, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'

/** 消息模型 */
interface Message {
  id: string
  from: 'me' | 'customer'
  type: 'text' | 'product' | 'system'
  content: string
  time: number
  showTime?: boolean
  product?: { id: string; title: string; price: string }
}

interface QuickReply {
  id: string
  title: string
  content: string
}

type PageState = 'loading' | 'error' | 'ready'

const conversationId = ref('')
const customerName = ref('')
const customerTags = ref<string[]>([])
const customerAvatar = ref('https://api.dicebear.com/7.x/initials/png?seed=C&backgroundColor=9b51e0')
const merchantAvatar = ref('https://api.dicebear.com/7.x/initials/png?seed=M&backgroundColor=4e8cff')

const pageState = ref<PageState>('loading')
const errorMessage = ref('')
const ended = ref(false)

const messages = ref<Message[]>([])
const draft = ref('')
const scrollIntoId = ref('')

const showQuickPanel = ref(false)
const showMorePanel = ref(false)
const quickReplies = ref<QuickReply[]>([])

const historyLoading = ref(false)
const hasMoreHistory = ref(true)
let msgSeq = 100
let historyLoadedCount = 0

// TODO: 对接接口 GET /api/merchant/conversations/:id/messages
const mockMessages: Message[] = [
  { id: 'm-1', from: 'customer', type: 'text', content: '你好，这款还有 M 码吗？', time: Date.now() - 30 * 60 * 1000 },
  { id: 'm-2', from: 'me', type: 'text', content: '您好，有的。M 码目前库存充足，请问需要帮您预留吗？', time: Date.now() - 28 * 60 * 1000 },
  { id: 'm-3', from: 'customer', type: 'text', content: '我身高 165，体重 52kg，穿 M 合适吗？', time: Date.now() - 26 * 60 * 1000 },
  { id: 'm-4', from: 'me', type: 'product', content: '', time: Date.now() - 25 * 60 * 1000, product: { id: 'p-100', title: '复古帆布托特包 大容量通勤款', price: '129.00' } },
  { id: 'm-5', from: 'me', type: 'text', content: '按您的身材推荐 M 码，偏宽松可选 L。这是商品卡片，您可点击查看详情。', time: Date.now() - 24 * 60 * 1000 },
  { id: 'm-6', from: 'customer', type: 'text', content: '好的，那帮我改成明天下午配送', time: Date.now() - 5 * 60 * 1000 }
]

// TODO: 对接接口 GET /api/merchant/quick-replies（与快捷回复管理页共用数据源）
const mockQuickReplies: QuickReply[] = [
  { id: 'q-1', title: '欢迎语', content: '您好，欢迎光临本店，请问有什么可以帮您？' },
  { id: 'q-2', title: '发货时效', content: '亲，本店默认 48 小时内发货，急单可联系客服加急处理。' },
  { id: 'q-3', title: '退换说明', content: '支持 7 天无理由退换（特殊商品除外），运费险已为您投保。' },
  { id: 'q-4', title: '结束语', content: '感谢您的咨询，如还有问题随时联系我们，祝您生活愉快！' }
]

/** 加载会话信息 + 消息 */
function loadMessages() {
  pageState.value = 'loading'
  errorMessage.value = ''
  // TODO: 替换为真实请求；WebSocket 接收新消息建议封装在 /services/im.ts
  setTimeout(() => {
    try {
      messages.value = markTimeDividers(mockMessages)
      quickReplies.value = mockQuickReplies
      customerTags.value = ['VIP', '高意向']
      pageState.value = 'ready'
      scrollToBottom(false)
    } catch (e) {
      errorMessage.value = '数据解析失败'
      pageState.value = 'error'
    }
  }, 600)
}

/** 上拉加载更早记录 */
function loadHistory() {
  if (pageState.value !== 'ready' || historyLoading.value || !hasMoreHistory.value) return
  historyLoading.value = true
  // TODO: 对接接口，按最早一条消息时间戳分页拉取历史消息
  setTimeout(() => {
    historyLoadedCount += 1
    if (historyLoadedCount >= 2) {
      hasMoreHistory.value = false
    } else {
      const older: Message = {
        id: 'm-0',
        from: 'system',
        type: 'system',
        content: '以下是更早的历史记录',
        time: Date.now() - 40 * 60 * 1000
      }
      messages.value = markTimeDividers([older, ...messages.value])
    }
    historyLoading.value = false
  }, 500)
}

/** 标记时间分隔（相邻消息间隔超过 5 分钟则显示时间） */
function markTimeDividers(list: Message[]): Message[] {
  return list.map((m, i) => ({
    ...m,
    showTime: i === 0 || m.time - list[i - 1].time > 5 * 60 * 1000
  }))
}

/** 发送文本消息 */
function sendText() {
  const text = draft.value.trim()
  if (!text || ended.value) return
  const msg: Message = {
    id: `m-${++msgSeq}`,
    from: 'me',
    type: 'text',
    content: text,
    time: Date.now()
  }
  messages.value = markTimeDividers([...messages.value, msg])
  draft.value = ''
  scrollToBottom(true)
  // TODO: 对接接口 POST /api/merchant/conversations/:id/messages，body: { type: 'text', content: text }
}

/** 发送商品卡片（占位实现：实际应从商品选择器返回选中商品） */
function sendProductCard() {
  showMorePanel.value = false
  // TODO: 替换为商品选择页 uni.navigateTo 选择商品后回传，此处为占位卡片
  const msg: Message = {
    id: `m-${++msgSeq}`,
    from: 'me',
    type: 'product',
    content: '',
    time: Date.now(),
    product: { id: 'p-100', title: '复古帆布托特包 大容量通勤款', price: '129.00' }
  }
  messages.value = markTimeDividers([...messages.value, msg])
  scrollToBottom(true)
  // TODO: 对接接口 POST /api/merchant/conversations/:id/messages，body: { type: 'product', productId }
}

/** 点击快捷回复：填入输入框（便于二次编辑），也可直接发送 */
function useQuickReply(qr: QuickReply) {
  draft.value = qr.content
  showQuickPanel.value = false
}

function toggleQuickPanel() {
  showQuickPanel.value = !showQuickPanel.value
  if (showQuickPanel.value) showMorePanel.value = false
}

function toggleMorePanel() {
  showMorePanel.value = !showMorePanel.value
  if (showMorePanel.value) showQuickPanel.value = false
}

function closePanels() {
  showQuickPanel.value = false
  showMorePanel.value = false
}

/** 结束 / 恢复会话 */
function onToggleEnd() {
  const action = ended.value ? '恢复' : '结束'
  uni.showModal({
    title: `${action}会话`,
    content: ended.value ? '恢复后客户可继续发送消息' : '结束后该会话将移入"已结束"列表',
    confirmText: action,
    success: (res) => {
      if (!res.confirm) return
      ended.value = !ended.value
      // TODO: 对接接口 POST /api/merchant/conversations/:id/close | /reopen
      messages.value = markTimeDividers([
        ...messages.value,
        {
          id: `m-${++msgSeq}`,
          from: 'customer',
          type: 'system',
          content: ended.value ? '会话已结束' : '会话已恢复',
          time: Date.now()
        }
      ])
      scrollToBottom(true)
    }
  })
}

/** 点击商品卡片 */
function onProductTap(msg: Message) {
  // TODO: 跳转商品详情页 /pages/goods/detail?id=msg.product.id
  uni.showToast({ title: '商品卡片占位', icon: 'none' })
}

function goQuickManage() {
  uni.navigateTo({ url: '/pages/workbench/quick-reply-manage' })
}

function scrollToBottom(withDelay: boolean) {
  const last = messages.value[messages.value.length - 1]
  if (!last) return
  const doScroll = () => {
    scrollIntoId.value = ''
    nextTick(() => {
      scrollIntoId.value = 'msg-' + last.id
    })
  }
  if (withDelay) {
    setTimeout(doScroll, 60)
  } else {
    doScroll()
  }
}

function formatMsgTime(ts: number): string {
  const d = new Date(ts)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function formatDividerTime(ts: number): string {
  const d = new Date(ts)
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  const hm = `${pad(d.getHours())}:${pad(d.getMinutes())}`
  if (d.toDateString() === now.toDateString()) return hm
  return `${d.getMonth() + 1}月${d.getDate()}日 ${hm}`
}

onLoad((options) => {
  conversationId.value = (options?.id as string) || ''
  customerName.value = decodeURIComponent((options?.name as string) || '')
  if (customerName.value) {
    uni.setNavigationBarTitle({ title: customerName.value })
  }
  // TODO: 按 conversationId 拉取会话详情与消息
  loadMessages()
})
</script>

<style>
/* CSS 变量与列表页保持一致，实际项目建议抽取到 /styles/theme.scss 全局引入 */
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
  width: 40rpx;
  height: 40rpx;
  color: var(--color-text-secondary);
}

.icon--small {
  width: 26rpx;
  height: 26rpx;
}

.icon--active {
  color: var(--color-primary);
}

/* 顶部客户条 */
.customer-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20rpx 24rpx;
  background-color: var(--color-card);
  border-bottom: 1rpx solid var(--color-border);
}

.customer-info {
  display: flex;
  align-items: center;
  gap: 16rpx;
  min-width: 0;
}

.customer-name {
  font-size: 30rpx;
  font-weight: 600;
  color: var(--color-text);
}

.customer-tags {
  display: flex;
  gap: 8rpx;
}

.tag {
  padding: 2rpx 12rpx;
  border-radius: 8rpx;
  font-size: 20rpx;
  color: var(--color-primary);
  background-color: var(--color-primary-light);
}

.customer-action {
  display: flex;
  align-items: center;
  gap: 8rpx;
  padding: 8rpx 20rpx;
  border: 1rpx solid var(--color-border);
  border-radius: 28rpx;
}

.customer-action .icon {
  width: 28rpx;
  height: 28rpx;
}

.customer-action-text {
  font-size: 24rpx;
  color: var(--color-text-secondary);
}

/* 消息区 */
.msg-scroll {
  flex: 1;
  overflow: hidden;
  padding: 0 24rpx;
}

.history-tip {
  padding: 24rpx 0 8rpx;
  text-align: center;
  font-size: 22rpx;
  color: var(--color-text-placeholder);
}

.history-loading {
  display: inline-flex;
  align-items: center;
  gap: 12rpx;
}

.time-divider {
  margin: 24rpx 0;
  text-align: center;
  font-size: 22rpx;
  color: var(--color-text-placeholder);
}

.system-msg {
  margin: 16rpx auto;
  width: fit-content;
  max-width: 80%;
  padding: 8rpx 24rpx;
  border-radius: 20rpx;
  background-color: var(--color-border);
  font-size: 22rpx;
  color: var(--color-text-secondary);
  text-align: center;
}

.msg-row {
  display: flex;
  gap: 16rpx;
  margin-bottom: 28rpx;
}

.msg-row--right {
  flex-direction: row-reverse;
}

.msg-avatar {
  width: 72rpx;
  height: 72rpx;
  border-radius: 50%;
  flex-shrink: 0;
  background-color: var(--color-border);
}

.msg-body {
  display: flex;
  flex-direction: column;
  max-width: 70%;
}

.msg-row--right .msg-body {
  align-items: flex-end;
}

.bubble {
  padding: 20rpx 24rpx;
  border-radius: 8rpx 24rpx 24rpx 24rpx;
}

.bubble--other {
  background-color: var(--color-card);
  border-radius: 8rpx 24rpx 24rpx 24rpx;
}

.bubble--me {
  background-color: var(--color-primary);
  border-radius: 24rpx 8rpx 24rpx 24rpx;
}

.bubble-text {
  font-size: 28rpx;
  line-height: 1.5;
  color: var(--color-text);
  word-break: break-all;
}

.bubble--me .bubble-text {
  color: #fff;
}

.msg-time {
  margin-top: 8rpx;
  font-size: 20rpx;
  color: var(--color-text-placeholder);
}

/* 商品卡片 */
.product-card {
  display: flex;
  gap: 16rpx;
  width: 440rpx;
  padding: 16rpx;
  background-color: var(--color-card);
  border-radius: 16rpx;
  border: 1rpx solid var(--color-border);
}

.product-cover {
  width: 120rpx;
  height: 120rpx;
  border-radius: 12rpx;
  background-color: var(--color-primary-light);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.product-icon {
  width: 48rpx;
  height: 48rpx;
  color: var(--color-primary);
}

.product-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 4rpx 0;
}

.product-title {
  font-size: 26rpx;
  color: var(--color-text);
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.product-price {
  font-size: 28rpx;
  font-weight: 600;
  color: var(--color-danger);
}

/* 快捷回复面板 */
.quick-panel {
  background-color: var(--color-card);
  border-top: 1rpx solid var(--color-border);
}

.quick-panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20rpx 24rpx 12rpx;
}

.quick-panel-title {
  font-size: 26rpx;
  font-weight: 600;
  color: var(--color-text);
}

.quick-panel-manage {
  display: flex;
  align-items: center;
  gap: 4rpx;
  font-size: 24rpx;
  color: var(--color-primary);
}

.quick-list {
  max-height: 420rpx;
  padding: 0 24rpx 24rpx;
}

.quick-empty {
  padding: 48rpx 0;
  text-align: center;
  font-size: 24rpx;
  color: var(--color-text-placeholder);
}

.quick-item {
  padding: 20rpx 0;
  border-bottom: 1rpx solid var(--color-border);
}

.quick-item:last-child {
  border-bottom: none;
}

.quick-item-title {
  display: block;
  font-size: 26rpx;
  font-weight: 600;
  color: var(--color-primary);
  margin-bottom: 8rpx;
}

.quick-item-content {
  display: block;
  font-size: 26rpx;
  color: var(--color-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 扩展面板 */
.more-panel {
  display: flex;
  gap: 32rpx;
  padding: 32rpx;
  background-color: var(--color-card);
  border-top: 1rpx solid var(--color-border);
}

.more-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12rpx;
}

.more-icon-wrap {
  width: 104rpx;
  height: 104rpx;
  border-radius: 24rpx;
  background-color: var(--color-bg);
  display: flex;
  align-items: center;
  justify-content: center;
}

.more-icon {
  width: 48rpx;
  height: 48rpx;
  color: var(--color-primary);
}

.more-label {
  font-size: 22rpx;
  color: var(--color-text-secondary);
}

/* 输入栏 */
.input-bar {
  display: flex;
  align-items: center;
  gap: 16rpx;
  padding: 16rpx 24rpx;
  padding-bottom: calc(16rpx + env(safe-area-inset-bottom));
  background-color: var(--color-card);
  border-top: 1rpx solid var(--color-border);
}

.input-tool {
  display: flex;
  flex-shrink: 0;
}

.msg-input {
  flex: 1;
  height: 72rpx;
  padding: 0 24rpx;
  background-color: var(--color-bg);
  border-radius: 36rpx;
  font-size: 28rpx;
  color: var(--color-text);
}

.input-placeholder {
  color: var(--color-text-placeholder);
  font-size: 26rpx;
}

.send-btn {
  flex-shrink: 0;
  margin: 0;
  padding: 0 32rpx;
  height: 64rpx;
  line-height: 64rpx;
  border-radius: 32rpx;
  background-color: var(--color-primary);
  color: #fff;
  font-size: 26rpx;
}

.send-btn::after {
  border: none;
}

.send-btn--disabled {
  opacity: 0.4;
}

/* 状态 */
.state-wrap {
  flex: 1;
}

.state-wrap--center {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16rpx;
}

.msg-empty {
  padding: 120rpx 0;
}

.state-icon {
  width: 120rpx;
  height: 120rpx;
  color: var(--color-text-placeholder);
}

.state-title {
  font-size: 30rpx;
  font-weight: 600;
  color: var(--color-text);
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

/* 加载环 */
.loading-ring {
  width: 56rpx;
  height: 56rpx;
  border: 4rpx solid var(--color-border);
  border-top-color: var(--color-primary);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

.loading-ring--small {
  width: 28rpx;
  height: 28rpx;
  border-width: 3rpx;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}
</style>
