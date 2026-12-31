<template>
  <view class="page">
    <!-- ===================== 加载态 ===================== -->
    <view v-if="loading" class="state">
      <view class="spinner"></view>
      <text class="state__text">正在加载售后进度…</text>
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
    <view v-else-if="!detail" class="state">
      <svg class="icon icon--large" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <path d="M14 2v6h6" />
        <path d="M9 15l2 2 4-4" />
      </svg>
      <text class="state__text">未找到该售后单</text>
      <view class="state__btn" hover-class="is-hover" @click="onBack">返回</view>
    </view>

    <!-- ===================== 主体内容 ===================== -->
    <scroll-view v-else scroll-y class="content">
      <!-- 当前状态横幅 -->
      <view class="status-banner" :class="bannerClass">
        <view class="status-banner__info">
          <text class="status-banner__status">{{ statusTextMap[detail.currentStatus] }}</text>
          <text class="status-banner__desc">{{ bannerDesc }}</text>
        </view>
        <svg class="icon icon--banner" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 3" />
        </svg>
      </view>

      <!-- 售后单信息 -->
      <view class="section">
        <view class="section__title">售后单信息</view>
        <view class="info-row">
          <text class="info-row__label">售后单号</text>
          <text class="info-row__value">{{ detail.afterSaleId }}</text>
        </view>
        <view class="info-row">
          <text class="info-row__label">售后类型</text>
          <text class="info-row__value">{{ typeTextMap[detail.type] }}</text>
        </view>
        <view class="info-row">
          <text class="info-row__label">申请时间</text>
          <text class="info-row__value">{{ detail.createdAt }}</text>
        </view>
        <view class="info-row" v-if="detail.type !== AfterSaleType.EXCHANGE">
          <text class="info-row__label">退款金额</text>
          <text class="info-row__value info-row__value--gold">¥{{ detail.refundAmount.toFixed(2) }}</text>
        </view>
        <view class="info-row">
          <text class="info-row__label">申请原因</text>
          <text class="info-row__value">{{ detail.reason }}</text>
        </view>
        <!-- 商品 -->
        <view class="goods">
          <!-- TODO: 商品图占位，替换为 <image :src="detail.goods.image" mode="aspectFill" /> -->
          <view class="goods__thumb">
            <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <circle cx="8.5" cy="8.5" r="1.5" />
              <path d="M21 15l-5-5L5 21" />
            </svg>
          </view>
          <view class="goods__info">
            <text class="goods__name">{{ detail.goods.name }}</text>
            <text class="goods__spec">{{ detail.goods.spec }} · x{{ detail.goods.quantity }}</text>
          </view>
        </view>
      </view>

      <!-- 状态时间线 -->
      <view class="section">
        <view class="section__title">处理进度</view>
        <view class="timeline">
          <view
            v-for="(node, index) in timeline"
            :key="node.status + index"
            class="timeline__item"
            :class="`is-${node.state}`"
          >
            <view class="timeline__rail">
              <view class="timeline__dot">
                <svg v-if="node.state === 'done'" class="icon icon--dot" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M5 13l4 4L19 7" />
                </svg>
                <svg v-else-if="node.state === 'terminal'" class="icon icon--dot" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
                  <path d="M18 6L6 18" />
                  <path d="M6 6l12 12" />
                </svg>
              </view>
              <view v-if="index < timeline.length - 1" class="timeline__line"></view>
            </view>
            <view class="timeline__body">
              <text class="timeline__label">{{ node.label }}</text>
              <text v-if="node.desc" class="timeline__desc">{{ node.desc }}</text>
              <text v-if="node.time" class="timeline__time">{{ node.time }}</text>
            </view>
          </view>
        </view>
      </view>

      <view class="safe-area"></view>
    </scroll-view>

    <!-- 底部操作栏 -->
    <view v-if="detail" class="footer">
      <view class="footer__btn footer__btn--ghost" hover-class="is-hover" @click="onContactService">
        <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
        </svg>
        <text>联系客服</text>
      </view>
      <view
        v-if="canCancel"
        class="footer__btn footer__btn--outline"
        hover-class="is-hover"
        @click="onCancelApply"
      >撤销申请</view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'

/* =====================================================================
 * TODO: 接口对接说明（当前全部为 mock 数据，请勿直接上线）
 *
 * 1) 售后单详情（含状态流转日志）
 *    GET /api/v1/after-sale/{afterSaleId}
 *    响应：{
 *      afterSaleId: string
 *      type: 'RETURN_REFUND' | 'REFUND_ONLY' | 'EXCHANGE'
 *      currentStatus: AfterSaleStatus              // 见下方状态机枚举
 *      refundAmount: number                        // 换货时为 0
 *      reason: string
 *      createdAt: string
 *      goods: { name: string; spec: string; image: string; quantity: number }
 *      logs: Array<{ status: AfterSaleStatus; time: string; note: string }>  // 按时间正序
 *    }
 *
 * 2) 撤销售后申请
 *    POST /api/v1/after-sale/{afterSaleId}/cancel
 *    响应：{ success: boolean }，成功后重新拉取详情
 *
 * 3) 联系客服：跳转客服会话（占位，见 onContactService TODO）
 * ===================================================================== */

/* =====================================================================
 * 售后状态机
 * ---------------------------------------------------------------------
 * 主流程（正向流转）：
 *
 * 【退货退款 RETURN_REFUND】
 *   待审核 → 待退货 → 退货运输中 → 待收货 → 退款中 → 已完成
 *
 * 【仅退款 REFUND_ONLY】
 *   待审核 → 退款中 → 已完成
 *
 * 【换货 EXCHANGE】
 *   待审核 → 待退货 → 退货运输中 → 待收货 → 换货待发货 → 换货已发货 → 已完成
 *
 * 分支流转（任意非终态）：
 *   待审核 → 已拒绝                     （审核不通过）
 *   待审核 / 待退货 / 退货运输中 → 已撤销（用户主动撤销）
 *
 * 终态：已完成 / 已拒绝 / 已撤销（不可再流转）
 * ===================================================================== */
enum AfterSaleStatus {
  PENDING_REVIEW = 'PENDING_REVIEW', // 待审核
  PENDING_RETURN = 'PENDING_RETURN', // 待退货
  RETURN_SHIPPING = 'RETURN_SHIPPING', // 退货运输中
  PENDING_RECEIVE = 'PENDING_RECEIVE', // 待收货（商家签收）
  REFUNDING = 'REFUNDING', // 退款中
  EXCHANGE_PENDING_SHIP = 'EXCHANGE_PENDING_SHIP', // 换货待发货
  EXCHANGE_SHIPPED = 'EXCHANGE_SHIPPED', // 换货已发货
  COMPLETED = 'COMPLETED', // 已完成（终态）
  REJECTED = 'REJECTED', // 已拒绝（终态）
  CANCELLED = 'CANCELLED', // 已撤销（终态）
}

enum AfterSaleType {
  RETURN_REFUND = 'RETURN_REFUND', // 退货退款
  REFUND_ONLY = 'REFUND_ONLY', // 仅退款
  EXCHANGE = 'EXCHANGE', // 换货
}

/** 状态文案映射 */
const statusTextMap: Record<AfterSaleStatus, string> = {
  [AfterSaleStatus.PENDING_REVIEW]: '待审核',
  [AfterSaleStatus.PENDING_RETURN]: '待退货',
  [AfterSaleStatus.RETURN_SHIPPING]: '退货运输中',
  [AfterSaleStatus.PENDING_RECEIVE]: '待收货',
  [AfterSaleStatus.REFUNDING]: '退款中',
  [AfterSaleStatus.EXCHANGE_PENDING_SHIP]: '换货待发货',
  [AfterSaleStatus.EXCHANGE_SHIPPED]: '换货已发货',
  [AfterSaleStatus.COMPLETED]: '已完成',
  [AfterSaleStatus.REJECTED]: '已拒绝',
  [AfterSaleStatus.CANCELLED]: '已撤销',
}

const typeTextMap: Record<AfterSaleType, string> = {
  [AfterSaleType.RETURN_REFUND]: '退货退款',
  [AfterSaleType.REFUND_ONLY]: '仅退款',
  [AfterSaleType.EXCHANGE]: '换货',
}

/**
 * 各售后类型的正向流转链（顺序即时间线渲染顺序）。
 * 允许流转关系见文件头部状态机注释；终态分支（已拒绝/已撤销）单独追加渲染。
 */
const FLOW_MAP: Record<AfterSaleType, AfterSaleStatus[]> = {
  [AfterSaleType.RETURN_REFUND]: [
    AfterSaleStatus.PENDING_REVIEW,
    AfterSaleStatus.PENDING_RETURN,
    AfterSaleStatus.RETURN_SHIPPING,
    AfterSaleStatus.PENDING_RECEIVE,
    AfterSaleStatus.REFUNDING,
    AfterSaleStatus.COMPLETED,
  ],
  [AfterSaleType.REFUND_ONLY]: [
    AfterSaleStatus.PENDING_REVIEW,
    AfterSaleStatus.REFUNDING,
    AfterSaleStatus.COMPLETED,
  ],
  [AfterSaleType.EXCHANGE]: [
    AfterSaleStatus.PENDING_REVIEW,
    AfterSaleStatus.PENDING_RETURN,
    AfterSaleStatus.RETURN_SHIPPING,
    AfterSaleStatus.PENDING_RECEIVE,
    AfterSaleStatus.EXCHANGE_PENDING_SHIP,
    AfterSaleStatus.EXCHANGE_SHIPPED,
    AfterSaleStatus.COMPLETED,
  ],
}

/** 允许用户撤销的状态（见状态机注释：待审核 / 待退货 / 退货运输中） */
const CANCELLABLE_STATUSES: AfterSaleStatus[] = [
  AfterSaleStatus.PENDING_REVIEW,
  AfterSaleStatus.PENDING_RETURN,
  AfterSaleStatus.RETURN_SHIPPING,
]

/** 终态 */
const TERMINAL_STATUSES: AfterSaleStatus[] = [
  AfterSaleStatus.COMPLETED,
  AfterSaleStatus.REJECTED,
  AfterSaleStatus.CANCELLED,
]

/* ---------------- 类型定义 ---------------- */
interface AfterSaleLog {
  status: AfterSaleStatus
  time: string
  note: string
}

interface AfterSaleDetail {
  afterSaleId: string
  type: AfterSaleType
  currentStatus: AfterSaleStatus
  refundAmount: number
  reason: string
  createdAt: string
  goods: { name: string; spec: string; image: string; quantity: number }
  logs: AfterSaleLog[]
}

interface TimelineNode {
  status: AfterSaleStatus
  label: string
  desc: string
  time: string
  state: 'done' | 'current' | 'pending' | 'terminal'
}

/* ---------------- mock 数据 ---------------- */
const mockDetail: AfterSaleDetail = {
  afterSaleId: 'AS20260518001234',
  type: AfterSaleType.RETURN_REFUND,
  currentStatus: AfterSaleStatus.RETURN_SHIPPING,
  refundAmount: 1299.0,
  reason: '商品质量问题',
  createdAt: '2026-05-18 15:02',
  goods: { name: '轻奢真皮手提包 焦糖色', spec: '中号 / 焦糖色', image: '', quantity: 1 },
  logs: [
    { status: AfterSaleStatus.PENDING_REVIEW, time: '2026-05-18 15:02', note: '售后申请已提交，客服将在 24 小时内审核' },
    { status: AfterSaleStatus.PENDING_RETURN, time: '2026-05-18 18:40', note: '审核通过，请在 7 天内寄回商品并填写物流单号' },
    { status: AfterSaleStatus.RETURN_SHIPPING, time: '2026-05-19 10:26', note: '退货物流：顺丰 SF1234567890，运输中' },
  ],
}

function mockFetch<T>(data: T, fail = false, delay = 600): Promise<T> {
  return new Promise((resolve, reject) => {
    setTimeout(() => (fail ? reject(new Error('网络异常，请稍后重试')) : resolve(data)), delay)
  })
}

/* ---------------- 页面状态 ---------------- */
const loading = ref(true)
const errorMsg = ref('')
const detail = ref<AfterSaleDetail | null>(null)

async function fetchDetail() {
  loading.value = true
  errorMsg.value = ''
  try {
    // TODO: 替换为 GET /api/v1/after-sale/{afterSaleId}
    const res = await mockFetch(mockDetail)
    detail.value = res
  } catch (e) {
    errorMsg.value = e instanceof Error ? e.message : '加载失败'
  } finally {
    loading.value = false
  }
}

function init() {
  fetchDetail()
}

/* ---------------- 时间线构建（实际使用状态机） ---------------- */
const timeline = computed<TimelineNode[]>(() => {
  if (!detail.value) return []
  const { type, currentStatus, logs } = detail.value
  const logMap = new Map<AfterSaleStatus, AfterSaleLog>(logs.map((l) => [l.status, l]))
  const flow = FLOW_MAP[type]
  const currentIndex = flow.indexOf(currentStatus)

  // 分支终态（已拒绝 / 已撤销）：正向链渲染到当前所处位置，最后追加终态节点
  if (currentStatus === AfterSaleStatus.REJECTED || currentStatus === AfterSaleStatus.CANCELLED) {
    // 已拒绝发生在待审核之后；已撤销取其发生前最后一条日志位置
    const lastLogIndex = currentStatus === AfterSaleStatus.REJECTED ? 0 : Math.max(logs.length - 1, 0)
    const nodes: TimelineNode[] = flow.slice(0, lastLogIndex + 1).map((status, i) => ({
      status,
      label: statusTextMap[status],
      desc: logMap.get(status)?.note ?? '',
      time: logMap.get(status)?.time ?? '',
      state: i < lastLogIndex ? 'done' : 'done',
    }))
    const terminalLog = logMap.get(currentStatus)
    nodes.push({
      status: currentStatus,
      label: statusTextMap[currentStatus],
      desc: terminalLog?.note ?? (currentStatus === AfterSaleStatus.REJECTED ? '审核未通过，如有疑问请联系客服' : '您已主动撤销本次售后申请'),
      time: terminalLog?.time ?? '',
      state: 'terminal',
    })
    return nodes
  }

  // 正向流转：done（已完成节点）→ current（当前高亮）→ pending（待流转）
  return flow.map((status, i) => ({
    status,
    label: statusTextMap[status],
    desc: logMap.get(status)?.note ?? (i === currentIndex ? '处理中，请耐心等待' : ''),
    time: logMap.get(status)?.time ?? '',
    state: i < currentIndex ? 'done' : i === currentIndex ? 'current' : 'pending',
  }))
})

/* ---------------- 当前状态横幅 ---------------- */
const bannerClass = computed(() => {
  if (!detail.value) return ''
  const s = detail.value.currentStatus
  if (s === AfterSaleStatus.REJECTED || s === AfterSaleStatus.CANCELLED) return 'is-muted'
  if (s === AfterSaleStatus.COMPLETED) return 'is-done'
  return 'is-active'
})

const bannerDesc = computed(() => {
  if (!detail.value) return ''
  const s = detail.value.currentStatus
  switch (s) {
    case AfterSaleStatus.PENDING_REVIEW: return '客服将在 24 小时内完成审核'
    case AfterSaleStatus.PENDING_RETURN: return '请在 7 天内寄回商品并填写物流'
    case AfterSaleStatus.RETURN_SHIPPING: return '退货包裹运输中，请留意物流'
    case AfterSaleStatus.PENDING_RECEIVE: return '商家签收后将尽快处理'
    case AfterSaleStatus.REFUNDING: return '退款将原路退回，预计 1-3 个工作日到账'
    case AfterSaleStatus.EXCHANGE_PENDING_SHIP: return '商家正在备货，即将发出换货商品'
    case AfterSaleStatus.EXCHANGE_SHIPPED: return '换货商品已发出，请注意查收'
    case AfterSaleStatus.COMPLETED: return '本次售后已处理完成'
    case AfterSaleStatus.REJECTED: return '如有疑问可联系客服进一步沟通'
    case AfterSaleStatus.CANCELLED: return '本次申请已撤销，可重新发起'
    default: return ''
  }
})

/** 是否可撤销（依据状态机 CANCELLABLE_STATUSES） */
const canCancel = computed(() => {
  if (!detail.value) return false
  return (
    CANCELLABLE_STATUSES.includes(detail.value.currentStatus) &&
    !TERMINAL_STATUSES.includes(detail.value.currentStatus)
  )
})

/* ---------------- 交互 ---------------- */
function onContactService() {
  // TODO: 占位跳转。接入客服系统会话，如 uni.navigateTo({ url: '/pages/service/chat?afterSaleId=xxx' })
  uni.showToast({ title: 'TODO：跳转客服会话', icon: 'none' })
}

function onCancelApply() {
  uni.showModal({
    title: '撤销申请',
    content: '撤销后本次售后流程将终止，是否确认撤销？',
    confirmText: '确认撤销',
    cancelText: '再想想',
    success: async (res) => {
      if (!res.confirm || !detail.value) return
      uni.showLoading({ title: '处理中…', mask: true })
      try {
        // TODO: 替换为 POST /api/v1/after-sale/{afterSaleId}/cancel
        await mockFetch({ success: true })
        uni.hideLoading()
        uni.showToast({ title: '已撤销（占位）', icon: 'none' })
        fetchDetail()
      } catch {
        uni.hideLoading()
        uni.showToast({ title: '撤销失败，请重试', icon: 'none' })
      }
    },
  })
}

function onBack() {
  uni.navigateBack({ fail: () => console.log('TODO: 返回上一页') })
}

init()
</script>

<style scoped>
/* ===================== CSS 变量统一管理 ===================== */
.page {
  --color-bg: #ffffff;
  --color-card: #ffffff;
  --color-gold: #c9a35c;
  --color-gold-light: #f7efe0;
  --color-text: #1f1f1f;
  --color-text-secondary: #8c8c8c;
  --color-text-placeholder: #bfbfbf;
  --color-border: #f0ebe1;
  --color-bg-subtle: #faf9f7;
  --spacing-xs: 8rpx;
  --spacing-sm: 16rpx;
  --spacing-md: 24rpx;
  --spacing-lg: 32rpx;
  --spacing-xl: 48rpx;
  --radius-sm: 8rpx;
  --radius-md: 16rpx;
  --radius-lg: 24rpx;
  --font-size-xs: 22rpx;
  --font-size-sm: 24rpx;
  --font-size-md: 28rpx;
  --font-size-lg: 32rpx;
  --font-size-xl: 44rpx;

  min-height: 100vh;
  background: var(--color-bg);
  display: flex;
  flex-direction: column;
}

.icon { width: 32rpx; height: 32rpx; flex-shrink: 0; }
.icon--large { width: 96rpx; height: 96rpx; color: var(--color-text-placeholder); margin-bottom: var(--spacing-md); }
.icon--banner { width: 72rpx; height: 72rpx; color: var(--color-gold); opacity: 0.5; }
.icon--dot { width: 20rpx; height: 20rpx; color: #ffffff; }

.content { flex: 1; padding: var(--spacing-md); box-sizing: border-box; }
.safe-area { height: 160rpx; }

/* ===================== 状态横幅 ===================== */
.status-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: linear-gradient(135deg, #fffdf8 0%, var(--color-gold-light) 100%);
  border: 1rpx solid var(--color-border);
  border-radius: var(--radius-lg);
  padding: var(--spacing-lg);
  margin-bottom: var(--spacing-md);
}
.status-banner.is-muted { background: var(--color-bg-subtle); }
.status-banner.is-muted .status-banner__status,
.status-banner.is-muted .icon--banner { color: var(--color-text-secondary); }
.status-banner__info { display: flex; flex-direction: column; gap: var(--spacing-xs); }
.status-banner__status { font-size: var(--font-size-xl); font-weight: 600; color: var(--color-gold); }
.status-banner__desc { font-size: var(--font-size-sm); color: var(--color-text-secondary); }

/* ===================== 信息卡片 ===================== */
.section {
  background: var(--color-card);
  border: 1rpx solid var(--color-border);
  border-radius: var(--radius-lg);
  padding: var(--spacing-lg);
  margin-bottom: var(--spacing-md);
}
.section__title {
  font-size: var(--font-size-lg);
  font-weight: 600;
  color: var(--color-text);
  margin-bottom: var(--spacing-md);
}
.info-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: var(--spacing-xs) 0;
}
.info-row__label { font-size: var(--font-size-sm); color: var(--color-text-secondary); flex-shrink: 0; }
.info-row__value { font-size: var(--font-size-sm); color: var(--color-text); text-align: right; }
.info-row__value--gold { color: var(--color-gold); font-weight: 600; }

.goods {
  display: flex;
  align-items: center;
  gap: var(--spacing-md);
  background: var(--color-bg-subtle);
  border-radius: var(--radius-md);
  padding: var(--spacing-md);
  margin-top: var(--spacing-md);
}
.goods__thumb {
  width: 88rpx;
  height: 88rpx;
  border-radius: var(--radius-sm);
  background: var(--color-card);
  border: 1rpx solid var(--color-border);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--color-text-placeholder);
  flex-shrink: 0;
}
.goods__info { flex: 1; min-width: 0; }
.goods__name {
  font-size: var(--font-size-md);
  color: var(--color-text);
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.goods__spec { font-size: var(--font-size-xs); color: var(--color-text-secondary); display: block; margin-top: var(--spacing-xs); }

/* ===================== 时间线 ===================== */
.timeline { padding-left: var(--spacing-xs); }
.timeline__item { display: flex; gap: var(--spacing-md); }
.timeline__rail { display: flex; flex-direction: column; align-items: center; }
.timeline__dot {
  width: 36rpx;
  height: 36rpx;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  background: var(--color-bg-subtle);
  border: 2rpx solid var(--color-border);
}
/* done：已完成节点（金色实心 + 勾） */
.timeline__item.is-done .timeline__dot { background: var(--color-gold); border-color: var(--color-gold); }
/* current：当前节点（金色描边 + 呼吸光晕高亮） */
.timeline__item.is-current .timeline__dot {
  background: var(--color-card);
  border-color: var(--color-gold);
  border-width: 4rpx;
  box-shadow: 0 0 0 8rpx var(--color-gold-light);
}
.timeline__item.is-current .timeline__dot::after {
  content: '';
  width: 12rpx;
  height: 12rpx;
  border-radius: 50%;
  background: var(--color-gold);
}
/* terminal：终态分支（已拒绝 / 已撤销） */
.timeline__item.is-terminal .timeline__dot { background: var(--color-text-placeholder); border-color: var(--color-text-placeholder); }
.timeline__line { width: 2rpx; flex: 1; min-height: 48rpx; background: var(--color-border); }
.timeline__item.is-done .timeline__line { background: var(--color-gold); opacity: 0.4; }

.timeline__body { flex: 1; min-width: 0; padding-bottom: var(--spacing-lg); }
.timeline__label { font-size: var(--font-size-md); color: var(--color-text-placeholder); display: block; }
.timeline__item.is-done .timeline__label,
.timeline__item.is-terminal .timeline__label { color: var(--color-text); }
.timeline__item.is-current .timeline__label { color: var(--color-gold); font-weight: 600; }
.timeline__desc { font-size: var(--font-size-xs); color: var(--color-text-secondary); display: block; margin-top: var(--spacing-xs); }
.timeline__time { font-size: var(--font-size-xs); color: var(--color-text-placeholder); display: block; margin-top: var(--spacing-xs); font-variant-numeric: tabular-nums; }

/* ===================== 底部操作栏 ===================== */
.footer {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  background: var(--color-bg);
  border-top: 1rpx solid var(--color-border);
  padding: var(--spacing-md) var(--spacing-md) calc(var(--spacing-md) + env(safe-area-inset-bottom));
  display: flex;
  gap: var(--spacing-md);
}
.footer__btn {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--spacing-xs);
  padding: var(--spacing-sm) 0;
  font-size: var(--font-size-md);
  border-radius: 999rpx;
}
.footer__btn--ghost { color: var(--color-gold); border: 1rpx solid var(--color-gold); }
.footer__btn--ghost .icon { color: var(--color-gold); }
.footer__btn--outline { color: var(--color-text-secondary); border: 1rpx solid var(--color-border); }

/* ===================== 状态（加载/错误/空） ===================== */
.state {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: var(--spacing-xl);
}
.state__text { font-size: var(--font-size-sm); color: var(--color-text-secondary); }
.state__btn {
  margin-top: var(--spacing-lg);
  padding: var(--spacing-sm) var(--spacing-xl);
  font-size: var(--font-size-sm);
  color: var(--color-gold);
  border: 1rpx solid var(--color-gold);
  border-radius: 999rpx;
}
.spinner {
  width: 48rpx;
  height: 48rpx;
  border: 3rpx solid var(--color-border);
  border-top-color: var(--color-gold);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
  margin-bottom: var(--spacing-md);
}
@keyframes spin { to { transform: rotate(360deg); } }

.is-hover { opacity: 0.6; }
</style>
