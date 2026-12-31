<template>
  <view class="chat-page">
    <!-- ==================== 客服状态栏 ==================== -->
    <view class="agent-bar">
      <view class="agent-avatar">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
          <path d="M4 13a8 8 0 0 1 16 0" />
          <rect x="2" y="13" width="4" height="6" rx="2" />
          <rect x="18" y="13" width="4" height="6" rx="2" />
          <path d="M20 19a4 4 0 0 1-4 3h-3" />
        </svg>
      </view>
      <view class="agent-info">
        <text class="agent-name">{{ agent.name }}</text>
        <!-- 演示提示：点击状态可循环切换 在线/忙碌/离线 -->
        <view class="agent-status" hover-class="agent-status--hover" @tap="cycleAgentStatus">
          <view class="status-dot" :class="`status-dot--${agent.status}`" />
          <text class="status-text">{{ agentStatusText }}</text>
        </view>
      </view>
    </view>

    <!-- 离线 / 忙碌提示条 -->
    <view v-if="agent.status !== 'online'" class="offline-banner">
      <svg class="offline-banner-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 8v5M12 16h.01" />
      </svg>
      <text class="offline-banner-text">
        {{ agent.status === 'offline' ? '客服当前离线，留言后将在上线后尽快回复' : '客服忙碌中，回复可能稍有延迟' }}
      </text>
    </view>

    <!-- ==================== 历史消息加载态 ==================== -->
    <view v-if="pageState === 'loading'" class="state-container">
      <view class="spinner" />
      <text class="state-desc">正在加载历史消息…</text>
    </view>

    <!-- ==================== 错误态 ==================== -->
    <view v-else-if="pageState === 'error'" class="state-container">
      <svg class="state-icon" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="24" cy="24" r="20" />
        <line x1="24" y1="14" x2="24" y2="26" />
        <line x1="24" y1="33" x2="24.01" y2="33" />
      </svg>
      <text class="state-title">加载失败</text>
      <text class="state-desc">{{ errorMessage || '网络异常，请稍后重试' }}</text>
      <view class="state-btn" hover-class="state-btn--hover" @tap="loadHistory">重新加载</view>
    </view>

    <!-- ==================== 会话内容 ==================== -->
    <template v-else>
      <scroll-view
        scroll-y
        class="chat-scroll"
        :scroll-into-view="scrollIntoId"
        :scroll-with-animation="true"
        :show-scrollbar="false"
        :enhanced="true"
      >
        <!-- 空态：暂无历史消息 -->
        <view v-if="messages.length === 0" class="chat-empty">
          <svg class="state-icon" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M42 24a16 16 0 0 1-16 16H12l-4 4V24a16 16 0 0 1 16-16h2a16 16 0 0 1 16 16Z" />
          </svg>
          <text class="state-title">暂无会话记录</text>
          <text class="state-desc">向客服描述你的问题，我们会尽快回复</text>
        </view>

        <template v-for="(msg, index) in messages" :key="msg.id">
          <!-- 时间分隔（与上一条间隔超过 5 分钟时展示） -->
          <view v-if="shouldShowTime(index)" class="time-divider">
            <text class="time-divider-text">{{ formatTimeDivider(msg.time) }}</text>
          </view>

          <!-- 系统消息 -->
          <view v-if="msg.role === 'system'" class="system-msg">
            <text class="system-msg-text">{{ msg.content }}</text>
          </view>

          <!-- 用户消息（右侧） -->
          <view v-else-if="msg.role === 'user'" :id="`msg-${msg.id}`" class="msg-row msg-row--user">
            <view class="msg-status-area">
              <!-- 发送状态 -->
              <view v-if="msg.status === 'sending'" class="msg-sending" />
              <view v-else-if="msg.status === 'failed'" class="msg-failed" hover-class="msg-failed--hover" @tap="resendMessage(msg)">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="7" x2="12" y2="13" />
                  <line x1="12" y1="17" x2="12.01" y2="17" />
                </svg>
                <text class="msg-failed-text">重发</text>
              </view>
            </view>
            <view class="bubble bubble--user">
              <text class="bubble-text bubble-text--user">{{ msg.content }}</text>
            </view>
          </view>

          <!-- 客服消息（左侧） -->
          <view v-else :id="`msg-${msg.id}`" class="msg-row msg-row--agent">
            <view class="msg-avatar">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
                <path d="M4 13a8 8 0 0 1 16 0" />
                <rect x="2" y="13" width="4" height="6" rx="2" />
                <rect x="18" y="13" width="4" height="6" rx="2" />
              </svg>
            </view>
            <view class="bubble bubble--agent">
              <text class="bubble-text">{{ msg.content }}</text>
            </view>
          </view>
        </template>

        <view class="chat-bottom-placeholder" />
      </scroll-view>

      <!-- ==================== 快捷问题 ==================== -->
      <scroll-view scroll-x class="quick-scroll" :show-scrollbar="false" :enhanced="true">
        <view class="quick-row">
          <view
            v-for="q in quickQuestions"
            :key="q"
            class="quick-tag"
            hover-class="quick-tag--hover"
            @tap="handleQuickQuestion(q)"
          >
            <text class="quick-tag-text">{{ q }}</text>
          </view>
        </view>
      </scroll-view>

      <!-- ==================== 底部发送区 ==================== -->
      <view class="input-bar">
        <input
          v-model="draft"
          class="chat-input"
          type="text"
          placeholder="请输入您的问题…"
          placeholder-class="chat-input-placeholder"
          confirm-type="send"
          :cursor-spacing="16"
          @confirm="sendDraft"
        />
        <view
          class="send-btn"
          :class="{ 'send-btn--disabled': !canSend }"
          hover-class="send-btn--hover"
          @tap="sendDraft"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M22 2 11 13" />
            <path d="M22 2 15 22l-4-9-9-4 20-7Z" />
          </svg>
          <text class="send-btn-text">发送</text>
        </view>
      </view>
    </template>
  </view>
</template>

<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { onLoad, onUnload } from '@dcloudio/uni-app'

/* ============================================================
 * 类型定义
 * ============================================================ */
type PageState = 'loading' | 'success' | 'error'
type AgentStatus = 'online' | 'busy' | 'offline'
type MsgStatus = 'sending' | 'sent' | 'failed'
type MsgRole = 'user' | 'agent' | 'system'

interface ChatMessage {
  id: string
  role: MsgRole
  content: string
  time: number
  /** 仅用户消息有发送状态 */
  status?: MsgStatus
}
interface AgentInfo {
  id: string
  name: string
  status: AgentStatus
}

/* ============================================================
 * Mock 演示开关（开发期使用，接入真实服务后可删除）
 *  - DEMO_MOCK_HISTORY_ERROR = true : 历史消息加载失败 -> 错误态
 *  - DEMO_MOCK_EMPTY_HISTORY = true : 无历史消息 -> 空态
 *  - DEMO_MOCK_SEND_FAIL     = true : 发送消息必定失败 -> 演示“重发”
 *  - DEMO_AGENT_STATUS            : 初始客服状态，点顶部状态可循环切换
 * ============================================================ */
const DEMO_MOCK_HISTORY_ERROR = false
const DEMO_MOCK_EMPTY_HISTORY = false
const DEMO_MOCK_SEND_FAIL = false
const DEMO_AGENT_STATUS: AgentStatus = 'online'

/* ============================================================
 * 页面状态
 * ============================================================ */
const pageState = ref<PageState>('loading')
const errorMessage = ref('')
const agent = ref<AgentInfo>({ id: 'agent-001', name: '专属客服 · 小悦', status: DEMO_AGENT_STATUS })
const messages = ref<ChatMessage[]>([])
const draft = ref('')
const scrollIntoId = ref('')
let msgSeq = 0
let mockReplyTimer: ReturnType<typeof setTimeout> | null = null

const agentStatusText = computed(() => {
  const map: Record<AgentStatus, string> = { online: '在线', busy: '忙碌', offline: '离线' }
  return map[agent.value.status]
})

const canSend = computed(() => draft.value.trim().length > 0)

/* ============================================================
 * Mock 数据（TODO：替换为真实接口返回）
 * ============================================================ */
const MINUTE = 60 * 1000

function buildMockHistory(): ChatMessage[] {
  const now = Date.now()
  return [
    { id: 'h0', role: 'system', content: '您已接入人工客服，本次会话由专属客服为您服务', time: now - 62 * MINUTE },
    { id: 'h1', role: 'agent', content: '您好，我是您的专属客服小悦，很高兴为您服务。请问有什么可以帮您？', time: now - 60 * MINUTE },
    { id: 'h2', role: 'user', content: '你好，我想问一下我的订单什么时候发货？', time: now - 58 * MINUTE, status: 'sent' },
    { id: 'h3', role: 'agent', content: '好的，请您提供一下订单编号，我为您查询。', time: now - 57 * MINUTE },
    { id: 'h4', role: 'user', content: '订单号是 202506180931470086', time: now - 56 * MINUTE, status: 'sent' },
    { id: 'h5', role: 'agent', content: '已为您查询到：该订单已于 6 月 18 日发货，目前在派送中，预计今天送达，请您保持电话畅通。', time: now - 55 * MINUTE },
    { id: 'h6', role: 'user', content: '好的，谢谢！', time: now - 54 * MINUTE, status: 'sent' },
    { id: 'h7', role: 'agent', content: '不客气～如物流有异常可随时联系我，祝您生活愉快！', time: now - 54 * MINUTE }
  ]
}

const MOCK_REPLIES = [
  '收到，我正在为您核实，请稍等片刻。',
  '好的，关于这个问题，建议您提供一下订单编号，方便我更快为您处理。',
  '非常抱歉给您带来不便，我会尽快为您跟进处理。',
  '您的反馈已记录，如有进展会第一时间通知您。'
]

/* ============================================================
 * 历史消息加载
 * ============================================================ */
onLoad(() => {
  loadHistory()
  // TODO(WS)：真实接入时，此处调用 connectWebSocket() 建立长连接
})

onUnload(() => {
  if (mockReplyTimer) clearTimeout(mockReplyTimer)
  // TODO(WS-清理)：页面销毁时关闭连接、停止心跳与重连定时器
  // uni.closeSocket(); stopHeartbeat(); clearReconnectTimer();
})

function loadHistory() {
  pageState.value = 'loading'
  errorMessage.value = ''
  fetchHistory()
    .then((list) => {
      messages.value = list
      pageState.value = 'success'
      scrollToBottom()
    })
    .catch((err: Error) => {
      errorMessage.value = err.message || '网络异常，请稍后重试'
      pageState.value = 'error'
    })
}

/**
 * TODO(接口-历史消息)：替换为真实请求
 *   请求：GET /api/v1/chat/history?sessionId={sessionId}&before={msgId}&pageSize=20
 *   入参：sessionId 会话ID；before 游标（向上翻页加载更早消息）；pageSize 每页条数
 *   出参：{ code: 0, data: { list: ChatMessage[], hasMore: boolean } }
 *   说明：建议配合 scroll-view 的 @scrolltoupper 事件做分页加载
 *   异常：code!==0 或网络错误时 reject(Error)；401 跳转登录
 */
function fetchHistory(): Promise<ChatMessage[]> {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      if (DEMO_MOCK_HISTORY_ERROR) return reject(new Error('模拟接口异常：历史消息拉取失败'))
      if (DEMO_MOCK_EMPTY_HISTORY) return resolve([])
      resolve(buildMockHistory())
    }, 500)
  })
}

/* ============================================================
 * 发送消息（mock 流程，真实收发见下方 WebSocket TODO）
 * ============================================================ */
function sendDraft() {
  const content = draft.value.trim()
  if (!content) return
  draft.value = ''
  appendUserMessage(content)
}

function handleQuickQuestion(q: string) {
  // 策略A（当前）：点击直接发送；如需“点击仅填充输入框”，改为：draft.value = q
  appendUserMessage(q)
}

function appendUserMessage(content: string) {
  const msg: ChatMessage = {
    id: `u-${Date.now()}-${msgSeq++}`,
    role: 'user',
    content,
    time: Date.now(),
    status: 'sending'
  }
  messages.value.push(msg)
  scrollToBottom()
  mockSend(msg)
}

/**
 * mock 发送：800ms 后置为 sent（或按开关置为 failed），成功后触发客服模拟回复。
 * TODO(WS-发送)：替换为 wsSend()，服务端 ACK 后更新 status，超时未 ACK 置为 failed。
 */
function mockSend(msg: ChatMessage) {
  setTimeout(() => {
    if (DEMO_MOCK_SEND_FAIL) {
      msg.status = 'failed'
      return
    }
    msg.status = 'sent'
    mockAgentReply()
  }, 800)
}

/** 点击失败消息重发 */
function resendMessage(msg: ChatMessage) {
  if (msg.status !== 'failed') return
  msg.status = 'sending'
  // TODO(WS-重发)：重发应复用原 msgId，服务端按 msgId 幂等去重
  mockSend(msg)
}

function mockAgentReply() {
  if (agent.value.status === 'offline') return // 离线不自动回复（留言模式）
  if (mockReplyTimer) clearTimeout(mockReplyTimer)
  mockReplyTimer = setTimeout(() => {
    const reply: ChatMessage = {
      id: `a-${Date.now()}-${msgSeq++}`,
      role: 'agent',
      content: MOCK_REPLIES[Math.floor(Math.random() * MOCK_REPLIES.length)],
      time: Date.now()
    }
    messages.value.push(reply)
    scrollToBottom()
  }, 1200)
}

/* ============================================================
 * 演示：点击顶部状态循环切换 在线 -> 忙碌 -> 离线
 * ============================================================ */
function cycleAgentStatus() {
  const order: AgentStatus[] = ['online', 'busy', 'offline']
  const idx = order.indexOf(agent.value.status)
  agent.value.status = order[(idx + 1) % order.length]
  uni.showToast({ title: `演示：客服已切换为「${agentStatusText.value}」`, icon: 'none' })
}

/* ============================================================
 * 滚动 & 时间展示
 * ============================================================ */
function scrollToBottom() {
  nextTick(() => {
    const last = messages.value[messages.value.length - 1]
    if (!last) return
    // 先置空再赋值，确保连续滚动能触发 scroll-into-view 更新
    scrollIntoId.value = ''
    nextTick(() => {
      scrollIntoId.value = `msg-${last.id}`
    })
  })
}

function shouldShowTime(index: number): boolean {
  if (index === 0) return true
  return messages.value[index].time - messages.value[index - 1].time > 5 * MINUTE
}

function pad(n: number): string {
  return String(n).padStart(2, '0')
}

function formatTimeDivider(ts: number): string {
  const d = new Date(ts)
  const now = new Date()
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const hm = `${pad(d.getHours())}:${pad(d.getMinutes())}`
  if (ts >= startOfToday) return hm
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${hm}`
}

/* ============================================================
 * ==================== WebSocket 对接 TODO ====================
 * 当前页面所有消息收发均为本地 mock，接入实时会话时请按以下
 * 点位实现，并移除 mockSend / mockAgentReply。
 * ============================================================
 *
 * TODO(WS-1 连接建立)：
 *   function connectWebSocket() {
 *     uni.connectSocket({
 *       url: 'wss://api.example.com/ws/customer-service', // 占位：替换为真实 ws 地址
 *       header: { Authorization: `Bearer ${token}` },      // 见 WS-2 鉴权
 *       complete: () => {}
 *     })
 *     uni.onSocketOpen(() => { resetReconnect(); startHeartbeat() })
 *     uni.onSocketMessage((res) => handleWsMessage(JSON.parse(res.data as string)))
 *     uni.onSocketClose(() => { stopHeartbeat(); scheduleReconnect(); showOfflineTip() })
 *     uni.onSocketError(() => { stopHeartbeat(); scheduleReconnect() })
 *   }
 *
 * TODO(WS-2 鉴权)：
 *   方式A：连接时通过 Header / query 携带 token（推荐 Header）
 *   方式B：连接成功后首帧发送 { type: 'auth', payload: { token } }，
 *          服务端返回 auth_ack 前禁止发送业务消息，超时未 ack 主动断开重连。
 *   token 过期（服务端下发 4001/4003 关闭码）时：刷新 token 后再重连，不要死循环。
 *
 * TODO(WS-3 心跳)：
 *   每 25~30s 发送 { type: 'ping', payload: { ts: Date.now() } }；
 *   连续 2 次未收到 pong 视为假死，主动 close 并触发重连。
 *   页面 onHide 可降频，onShow 恢复；onUnload 必须 clearInterval。
 *
 * TODO(WS-4 重连)：
 *   指数退避：1s -> 2s -> 4s -> 8s -> 16s（封顶 30s），加随机抖动避免雪崩；
 *   最多重试 N 次后停止并展示“连接已断开”常驻提示条 + 手动重连按钮；
 *   uni.onNetworkStatusChange 监听网络恢复时立即尝试重连。
 *
 * TODO(WS-5 消息收发协议)（占位，与服务端对齐后落定）：
 *   上行：{ type: 'chat', msgId, sessionId, from: 'user', content: { kind: 'text'|'image', text?, url? }, ts }
 *   下行：{ type: 'chat', msgId, from: 'agent', content: {...}, ts }      // 客服消息
 *         { type: 'ack', msgId, status: 'ok' | 'reject' }                  // 发送回执
 *         { type: 'agent_status', status: 'online'|'busy'|'offline' }      // 客服状态变更
 *         { type: 'system', text }                                         // 系统提示
 *   约定：msgId 由客户端生成（uuid），用于 ACK 匹配、重发幂等与本地状态更新；
 *         收到 ack 前消息保持 sending，超过 10s 未 ack 置为 failed。
 *
 * TODO(WS-6 断线提示与降级)：
 *   - 断线时在会话区顶部展示“连接已断开，正在重连…”常驻条（点击可手动重连）；
 *   - 断线期间允许继续输入，消息本地排队，重连成功后按序补发；
 *   - 重连多次失败时降级为 HTTP 轮询：GET /api/v1/chat/poll?after={lastMsgId}，每 5s 一次；
 *   - 轮询同样失败时提示“当前网络异常，可拨打客服热线 400-xxx-xxxx”。
 * ============================================================ */
</script>

<style scoped>
/* ============================================================
 * 设计令牌（CSS 变量统一管理的颜色 / 间距 / 圆角 / 字号 / 阴影）
 * ============================================================ */
.chat-page {
  --color-primary: #c8a45d;
  --color-primary-deep: #a8833f;
  --color-primary-light: rgba(200, 164, 93, 0.12);
  --color-text-primary: #1f2329;
  --color-text-secondary: #6b7280;
  --color-text-tertiary: #9ca3af;
  --color-danger: #e5484d;
  --color-success: #3aa76d;
  --color-warning: #d97706;
  --color-border: #eef0f2;
  --color-bg-page: #ffffff;
  --color-bg-soft: #fafafa;
  --spacing-xs: 8rpx;
  --spacing-sm: 16rpx;
  --spacing-md: 24rpx;
  --spacing-lg: 32rpx;
  --radius-sm: 12rpx;
  --radius-md: 20rpx;
  --radius-bubble: 24rpx;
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

/* ==================== 客服状态栏 ==================== */
.agent-bar {
  display: flex;
  align-items: center;
  padding: var(--spacing-md);
  border-bottom: 1rpx solid var(--color-border);
  flex-shrink: 0;
}
.agent-avatar {
  width: 80rpx;
  height: 80rpx;
  border-radius: 50%;
  background: var(--color-primary-light);
  color: var(--color-primary-deep);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.agent-avatar svg {
  width: 44rpx;
  height: 44rpx;
}
.agent-info {
  margin-left: var(--spacing-md);
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.agent-name {
  font-size: var(--font-md);
  font-weight: 600;
  color: var(--color-text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.agent-status {
  display: flex;
  align-items: center;
  margin-top: var(--spacing-xs);
  min-height: 48rpx;
}
.agent-status--hover {
  opacity: 0.6;
}
.status-dot {
  width: 14rpx;
  height: 14rpx;
  border-radius: 50%;
  margin-right: var(--spacing-xs);
}
.status-dot--online {
  background: var(--color-success);
}
.status-dot--busy {
  background: var(--color-warning);
}
.status-dot--offline {
  background: var(--color-text-tertiary);
}
.status-text {
  font-size: var(--font-xs);
  color: var(--color-text-secondary);
}

/* ==================== 离线/忙碌提示条 ==================== */
.offline-banner {
  display: flex;
  align-items: center;
  padding: var(--spacing-sm) var(--spacing-md);
  background: var(--color-primary-light);
  flex-shrink: 0;
}
.offline-banner-icon {
  width: 28rpx;
  height: 28rpx;
  color: var(--color-primary-deep);
  margin-right: var(--spacing-xs);
  flex-shrink: 0;
}
.offline-banner-text {
  font-size: var(--font-xs);
  color: var(--color-primary-deep);
  line-height: 1.4;
}

/* ==================== 通用状态块 ==================== */
.state-container {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: var(--spacing-lg);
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

/* ==================== 会话滚动区 ==================== */
.chat-scroll {
  flex: 1;
  height: 0;
  box-sizing: border-box;
}
.chat-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 120rpx var(--spacing-lg) 0;
}
.chat-bottom-placeholder {
  height: var(--spacing-md);
}
.time-divider {
  display: flex;
  justify-content: center;
  padding: var(--spacing-md) 0 var(--spacing-sm);
}
.time-divider-text {
  font-size: var(--font-xs);
  color: var(--color-text-tertiary);
}
.system-msg {
  display: flex;
  justify-content: center;
  padding: var(--spacing-sm) var(--spacing-lg);
}
.system-msg-text {
  font-size: var(--font-xs);
  color: var(--color-text-tertiary);
  background: var(--color-bg-soft);
  border-radius: var(--radius-full);
  padding: 6rpx 24rpx;
  text-align: center;
  line-height: 1.5;
}

/* ==================== 消息气泡 ==================== */
.msg-row {
  display: flex;
  align-items: flex-end;
  padding: var(--spacing-sm) var(--spacing-md);
}
.msg-row--user {
  justify-content: flex-end;
}
.msg-row--agent {
  justify-content: flex-start;
}
.msg-avatar {
  width: 64rpx;
  height: 64rpx;
  border-radius: 50%;
  background: var(--color-primary-light);
  color: var(--color-primary-deep);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin-right: var(--spacing-sm);
}
.msg-avatar svg {
  width: 36rpx;
  height: 36rpx;
}
.bubble {
  max-width: 66%;
  padding: var(--spacing-sm) var(--spacing-md);
  border-radius: var(--radius-bubble);
  box-shadow: var(--shadow-card);
  box-sizing: border-box;
}
.bubble--agent {
  background: var(--color-bg-page);
  border: 1rpx solid var(--color-border);
  border-bottom-left-radius: 6rpx;
}
.bubble--user {
  background: var(--color-primary);
  border-bottom-right-radius: 6rpx;
}
.bubble-text {
  font-size: var(--font-md);
  color: var(--color-text-primary);
  line-height: 1.6;
  word-break: break-all;
}
.bubble-text--user {
  color: #ffffff;
}

/* ==================== 发送状态 ==================== */
.msg-status-area {
  display: flex;
  align-items: center;
  margin-right: var(--spacing-sm);
  flex-shrink: 0;
}
.msg-sending {
  width: 28rpx;
  height: 28rpx;
  border: 3rpx solid var(--color-border);
  border-top-color: var(--color-primary);
  border-radius: 50%;
  animation: spin 0.9s linear infinite;
}
.msg-failed {
  display: flex;
  align-items: center;
  color: var(--color-danger);
  min-height: 56rpx;
}
.msg-failed--hover {
  opacity: 0.6;
}
.msg-failed svg {
  width: 32rpx;
  height: 32rpx;
}
.msg-failed-text {
  font-size: var(--font-xs);
  margin-left: 4rpx;
}

/* ==================== 快捷问题 ==================== */
.quick-scroll {
  flex-shrink: 0;
  border-top: 1rpx solid var(--color-border);
  white-space: nowrap;
}
.quick-row {
  display: inline-flex;
  padding: var(--spacing-sm) var(--spacing-md);
  gap: var(--spacing-sm);
}
.quick-tag {
  display: inline-flex;
  align-items: center;
  height: 60rpx;
  padding: 0 var(--spacing-md);
  border-radius: var(--radius-full);
  border: 1rpx solid var(--color-primary);
  background: var(--color-bg-page);
  min-height: 60rpx;
}
.quick-tag--hover {
  background: var(--color-primary-light);
}
.quick-tag-text {
  font-size: var(--font-sm);
  color: var(--color-primary-deep);
  white-space: nowrap;
}

/* ==================== 底部发送区 ==================== */
.input-bar {
  display: flex;
  align-items: center;
  padding: var(--spacing-sm) var(--spacing-md);
  padding-bottom: calc(var(--spacing-sm) + env(safe-area-inset-bottom));
  border-top: 1rpx solid var(--color-border);
  background: var(--color-bg-page);
  flex-shrink: 0;
}
.chat-input {
  flex: 1;
  min-width: 0;
  height: 72rpx;
  padding: 0 var(--spacing-md);
  background: var(--color-bg-soft);
  border-radius: var(--radius-full);
  font-size: var(--font-md);
  color: var(--color-text-primary);
  box-sizing: border-box;
}
.chat-input-placeholder {
  color: var(--color-text-tertiary);
  font-size: var(--font-md);
}
.send-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 72rpx;
  min-width: 144rpx;
  padding: 0 var(--spacing-md);
  margin-left: var(--spacing-sm);
  border-radius: var(--radius-full);
  background: var(--color-primary);
  color: #ffffff;
  box-sizing: border-box;
}
.send-btn svg {
  width: 30rpx;
  height: 30rpx;
  margin-right: 6rpx;
}
.send-btn-text {
  font-size: var(--font-md);
  color: #ffffff;
}
.send-btn--disabled {
  opacity: 0.4;
}
.send-btn--hover {
  opacity: 0.85;
}
.send-btn--disabled.send-btn--hover {
  opacity: 0.4;
}
</style>
