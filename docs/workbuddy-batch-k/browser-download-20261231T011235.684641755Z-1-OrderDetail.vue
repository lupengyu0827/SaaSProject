<template>
  <view class="order-detail">
    <!-- ==================== 加载态 ==================== -->
    <view v-if="pageState === 'loading'" class="state-container">
      <view class="spinner" />
      <text class="state-desc">订单加载中，请稍候…</text>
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
        <circle cx="24" cy="24" r="20" />
        <line x1="24" y1="14" x2="24" y2="26" />
        <line x1="24" y1="33" x2="24.01" y2="33" />
      </svg>
      <text class="state-title">加载失败</text>
      <text class="state-desc">{{ errorMessage || '网络异常，请稍后重试' }}</text>
      <view class="state-btn" hover-class="state-btn--hover" @tap="loadOrderDetail">重新加载</view>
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

    <!-- ==================== 空态（订单不存在） ==================== -->
    <view v-else-if="pageState === 'empty'" class="state-container">
      <svg class="state-icon" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M8 14h32l-3 26H11L8 14Z" />
        <path d="M17 14a7 7 0 0 1 14 0" />
        <line x1="19" y1="24" x2="29" y2="24" />
      </svg>
      <text class="state-title">订单不存在</text>
      <text class="state-desc">订单可能已删除或链接失效</text>
      <view class="state-btn" hover-class="state-btn--hover" @tap="goBack">返回上一页</view>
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

    <!-- ==================== 正常内容 ==================== -->
    <template v-else-if="order">
      <scroll-view scroll-y class="detail-scroll" :show-scrollbar="false" :enhanced="true">
        <!-- 订单状态卡片 -->
        <view class="status-card">
          <view class="status-main">
            <text class="status-label">{{ statusConfig.label }}</text>
            <text class="status-desc">{{ statusConfig.desc }}</text>
          </view>
          <svg class="status-icon" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M9 12h22v24H9z" />
            <path d="M31 18h6l4 5v13h-10" />
            <circle cx="16" cy="38" r="3" />
            <circle cx="35" cy="38" r="3" />
          </svg>
        </view>

        <!-- 收货地址 -->
        <view class="card">
          <view class="address-row">
            <svg class="address-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 21s-7-5.5-7-11a7 7 0 0 1 14 0c0 5.5-7 11-7 11Z" />
              <circle cx="12" cy="10" r="2.5" />
            </svg>
            <view class="address-info">
              <view class="address-user">
                <text class="address-name">{{ order.address.receiver }}</text>
                <text class="address-phone">{{ order.address.phone }}</text>
              </view>
              <text class="address-detail">{{ order.address.region }}{{ order.address.detail }}</text>
            </view>
          </view>
        </view>

        <!-- 商品信息 -->
        <view class="card">
          <view class="card-title">商品信息</view>
          <view v-for="item in order.goods" :key="item.id" class="goods-item" @tap="goGoodsDetail(item)">
            <image class="goods-image" :src="item.image" mode="aspectFill" lazy-load />
            <view class="goods-info">
              <text class="goods-name">{{ item.name }}</text>
              <text class="goods-spec">{{ item.spec }}</text>
              <view class="goods-price-row">
                <text class="goods-price">¥{{ fmt(item.price) }}</text>
                <text class="goods-qty">×{{ item.quantity }}</text>
              </view>
            </view>
          </view>
        </view>

        <!-- 金额明细 -->
        <view class="card">
          <view class="card-title">金额明细</view>
          <view class="amount-row">
            <text class="amount-label">商品总额</text>
            <text class="amount-value">¥{{ fmt(order.goodsTotal) }}</text>
          </view>
          <view class="amount-row">
            <text class="amount-label">运费</text>
            <text class="amount-value">{{ order.freight === 0 ? '免运费' : `¥${fmt(order.freight)}` }}</text>
          </view>
          <view class="amount-row">
            <text class="amount-label">优惠</text>
            <text class="amount-value amount-value--discount">-¥{{ fmt(order.discount) }}</text>
          </view>
          <view class="amount-row amount-row--total">
            <text class="amount-label">实付款</text>
            <text class="amount-total">¥{{ fmt(order.actualPay) }}</text>
          </view>
        </view>

        <!-- 物流时间线 -->
        <view v-if="order.logistics.length" class="card">
          <view class="card-title">物流信息</view>
          <view class="timeline">
            <view v-for="(node, index) in order.logistics" :key="node.id" class="timeline-item">
              <view class="timeline-track">
                <view class="timeline-dot" :class="{ 'timeline-dot--current': node.isCurrent }" />
                <view v-if="index < order.logistics.length - 1" class="timeline-line" />
              </view>
              <view class="timeline-content">
                <text class="timeline-title" :class="{ 'timeline-title--current': node.isCurrent }">{{ node.title }}</text>
                <text class="timeline-desc">{{ node.desc }}</text>
                <text class="timeline-time">{{ node.time }}</text>
              </view>
            </view>
          </view>
        </view>

        <!-- 订单信息 -->
        <view class="card">
          <view class="card-title">订单信息</view>
          <view class="info-row" @tap="copyOrderNo">
            <text class="info-label">订单编号</text>
            <view class="info-value-wrap">
              <text class="info-value">{{ order.orderNo }}</text>
              <text class="info-copy">复制</text>
            </view>
          </view>
          <view class="info-row">
            <text class="info-label">下单时间</text>
            <text class="info-value">{{ order.createdAt }}</text>
          </view>
          <view class="info-row">
            <text class="info-label">支付方式</text>
            <text class="info-value">{{ order.payMethod }}</text>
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
        <view class="bottom-safe-placeholder" />
      </scroll-view>

      <!-- 底部操作区 -->
      <view class="bottom-bar">
        <view class="bar-link" hover-class="bar-link--hover" @tap="contactMerchant">
          <svg class="bar-link-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
            <path d="M21 12a8 8 0 0 1-8 8H5l-2 2V12a8 8 0 0 1 8-8h2a8 8 0 0 1 8 8Z" />
          </svg>
          <text class="bar-link-text">联系商家</text>
        </view>
        <view class="bar-link" hover-class="bar-link--hover" @tap="applyAfterSale">
          <svg class="bar-link-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 3l7 3v5c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6l7-3Z" />
          </svg>
          <text class="bar-link-text">申请售后</text>
        </view>
        <view class="bar-actions">
          <view v-if="statusConfig.secondaryText" class="bar-btn bar-btn--outline" hover-class="bar-btn--hover" @tap="handleSecondaryAction">
            {{ statusConfig.secondaryText }}
          </view>
          <view v-if="statusConfig.primaryText" class="bar-btn bar-btn--primary" hover-class="bar-btn--hover" @tap="handlePrimaryAction">
            {{ statusConfig.primaryText }}
          </view>
        </view>
      </view>
    </template>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'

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
type OrderStatus = 'PENDING_PAYMENT' | 'PENDING_SHIPMENT' | 'SHIPPED' | 'COMPLETED' | 'CANCELLED'

interface OrderGoods {
  id: string
  name: string
  spec: string
  image: string
  price: number
  quantity: number
}
interface AddressInfo {
  receiver: string
  phone: string
  region: string
  detail: string
}
interface LogisticsNode {
  id: string
  title: string
  desc: string
  time: string
  isCurrent: boolean
}
interface OrderDetail {
  orderId: string
  orderNo: string
  status: OrderStatus
  createdAt: string
  payMethod: string
  address: AddressInfo
  goods: OrderGoods[]
  goodsTotal: number
  freight: number
  discount: number
  actualPay: number
  logistics: LogisticsNode[]
}

/* ============================================================
 * Mock 演示开关（开发期使用，接入真实接口后可删除）
 *  - DEMO_MOCK_ERROR   = true  : 模拟接口抛错 -> 错误态
 *  - DEMO_MOCK_EMPTY   = true  : 模拟订单不存在 -> 空态
 *  也可以在页面底部“演示切换”面板手动切换
 * ============================================================ */
const DEMO_MOCK_ERROR = false
const DEMO_MOCK_EMPTY = false

/* ============================================================
 * 页面状态
 * ============================================================ */
const orderId = ref('')
const pageState = ref<PageState>('loading')
const errorMessage = ref('')
const order = ref<OrderDetail | null>(null)

/* ============================================================
 * Mock 数据（TODO：替换为真实接口返回）
 * ============================================================ */
function buildMockOrder(id: string): OrderDetail {
  const goods: OrderGoods[] = [
    {
      id: 'g1',
      name: '轻奢小牛皮单肩手提包 女士通勤百搭款',
      spec: '颜色：奶茶棕 / 尺寸：中号',
      // TODO(资源)：mock 图片地址，接入后替换为接口返回的商品图
      image: 'https://picsum.photos/seed/goods-bag/240/240',
      price: 1299,
      quantity: 1
    },
    {
      id: 'g2',
      name: '真丝斜纹方巾 90cm',
      spec: '颜色：香槟金',
      image: 'https://picsum.photos/seed/goods-scarf/240/240',
      price: 269,
      quantity: 2
    }
  ]
  const goodsTotal = goods.reduce((sum, g) => sum + g.price * g.quantity, 0)
  const freight = 0
  const discount = 120
  return {
    orderId: id,
    orderNo: '202506180931470086',
    status: 'SHIPPED',
    createdAt: '2025-06-18 09:31:47',
    payMethod: '微信支付',
    address: {
      receiver: '林小姐',
      phone: '138****6688',
      region: '广东省深圳市南山区',
      detail: '科技园南区某大厦 A 座 12 层 1203 室'
    },
    goods,
    goodsTotal,
    freight,
    discount,
    actualPay: goodsTotal + freight - discount,
    logistics: [
      { id: 'l4', title: '派送中', desc: '快递员正在为您派送，请保持电话畅通', time: '2025-06-20 09:12', isCurrent: true },
      { id: 'l3', title: '到达派送站点', desc: '快件已到达【深圳南山科技园营业点】', time: '2025-06-20 07:40', isCurrent: false },
      { id: 'l2', title: '运输中', desc: '快件已从【广州转运中心】发出', time: '2025-06-19 22:05', isCurrent: false },
      { id: 'l1', title: '已揽收', desc: '商家已发货，物流公司已揽收快件', time: '2025-06-18 16:20', isCurrent: false }
    ]
  }
}

/* ============================================================
 * 订单状态配置
 * ============================================================ */
interface StatusConfig {
  label: string
  desc: string
  primaryText?: string
  primaryAction?: () => void
  secondaryText?: string
  secondaryAction?: () => void
}

const statusConfig = computed<StatusConfig>(() => {
  const map: Record<OrderStatus, StatusConfig> = {
    PENDING_PAYMENT: {
      label: '待付款',
      desc: '请尽快完成支付，超时订单将自动关闭',
      primaryText: '去支付',
      primaryAction: goPay,
      secondaryText: '取消订单',
      secondaryAction: cancelOrder
    },
    PENDING_SHIPMENT: {
      label: '待发货',
      desc: '商家正在备货，请耐心等待',
      primaryText: '提醒发货',
      primaryAction: remindShipment
    },
    SHIPPED: {
      label: '待收货',
      desc: '包裹正在运输途中，请注意查收',
      primaryText: '确认收货',
      primaryAction: confirmReceipt
    },
    COMPLETED: {
      label: '交易完成',
      desc: '感谢购买，欢迎再次光临',
      primaryText: '再次购买',
      primaryAction: buyAgain
    },
    CANCELLED: {
      label: '已取消',
      desc: '订单已取消，如有疑问可联系商家'
    }
  }
  return order.value ? map[order.value.status] : { label: '', desc: '' }
})

/* ============================================================
 * 数据加载
 * ============================================================ */
onLoad((options) => {
  orderId.value = options?.orderId || 'mock-order-001'
  loadOrderDetail()
})

function loadOrderDetail() {
  pageState.value = 'loading'
  errorMessage.value = ''
  fetchOrderDetail(orderId.value)
    .then((data) => {
      if (!data) {
        pageState.value = 'empty'
        return
      }
      order.value = data
      pageState.value = 'success'
    })
    .catch((err: Error) => {
      // TODO(接口-异常处理)：401 -> 跳转登录；403 -> 无权查看提示；500/超时 -> 当前错误态
      errorMessage.value = err.message || '网络异常，请稍后重试'
      pageState.value = 'error'
    })
}

/**
 * TODO(接口-订单详情)：替换为真实请求
 *   请求：GET /api/v1/orders/{orderId}
 *   入参：orderId（路径参数，订单ID）
 *   出参：{ code: 0, data: OrderDetail }；code=404 时按“空态”处理
 *   异常：网络错误 / code!==0 时 reject(Error)，由 loadOrderDetail 统一兜底
 *   鉴权：Header 携带 Authorization: Bearer <token>
 */
function fetchOrderDetail(id: string): Promise<OrderDetail | null> {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      if (DEMO_MOCK_ERROR) return reject(new Error('模拟接口异常：服务暂不可用'))
      if (DEMO_MOCK_EMPTY) return resolve(null)
      resolve(buildMockOrder(id))
    }, 600)
  })
}

/* ============================================================
 * 演示态切换
 * ============================================================ */
function switchDemoState(state: string) {
  if (state === 'success') {
    loadOrderDetail()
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
 * 交互动作（均为 mock，TODO 对接真实能力）
 * ============================================================ */
function fmt(n: number): string {
  return n.toFixed(2)
}

function copyOrderNo() {
  if (!order.value) return
  uni.setClipboardData({
    data: order.value.orderNo,
    success: () => uni.showToast({ title: '订单号已复制', icon: 'none' })
  })
}

function goBack() {
  uni.navigateBack({ delta: 1 })
}

/** TODO(跳转-商品详情)：uni.navigateTo({ url: `/pages/goods/detail?id=${item.id}` }) */
function goGoodsDetail(item: OrderGoods) {
  uni.showToast({ title: `mock：查看商品 ${item.name.slice(0, 8)}…`, icon: 'none' })
}

/**
 * TODO(能力-联系商家)：
 *   方案A：uni.navigateTo 跳转客服会话页 /pages/chat/customer-service?orderId=xxx&shopId=xxx
 *   方案B：接入平台客服能力（微信小程序 wx.openCustomerServiceChat / 公众号客服会话）
 */
function contactMerchant() {
  uni.showToast({ title: 'mock：跳转联系商家', icon: 'none' })
}

/**
 * TODO(跳转-申请售后)：
 *   uni.navigateTo({ url: `/pages/aftersale/apply?orderId=${orderId.value}` })
 *   需服务端校验订单是否满足售后条件（时效内、未售后中）
 */
function applyAfterSale() {
  uni.showToast({ title: 'mock：跳转申请售后', icon: 'none' })
}

/** TODO(接口-支付)：POST /api/v1/orders/{orderId}/pay，返回支付参数后调起 uni.requestPayment */
function goPay() {
  uni.showToast({ title: 'mock：调起支付', icon: 'none' })
}

/** TODO(接口-取消订单)：POST /api/v1/orders/{orderId}/cancel，需二次确认弹窗 */
function cancelOrder() {
  uni.showModal({
    title: '取消订单',
    content: '确认取消该订单吗？（mock）',
    success: (res) => {
      if (res.confirm) uni.showToast({ title: 'mock：已取消', icon: 'none' })
    }
  })
}

/** TODO(接口-提醒发货)：POST /api/v1/orders/{orderId}/remind，需做频率限制提示 */
function remindShipment() {
  uni.showToast({ title: 'mock：已提醒商家发货', icon: 'none' })
}

/** TODO(接口-确认收货)：POST /api/v1/orders/{orderId}/confirm，成功后刷新状态为 COMPLETED */
function confirmReceipt() {
  uni.showModal({
    title: '确认收货',
    content: '请确认已收到商品（mock）',
    success: (res) => {
      if (res.confirm) uni.showToast({ title: 'mock：已确认收货', icon: 'none' })
    }
  })
}

/** TODO(跳转-再次购买)：POST /api/v1/cart/batch-add 后跳转购物车/确认订单页 */
function buyAgain() {
  uni.showToast({ title: 'mock：再次购买', icon: 'none' })
}

function handlePrimaryAction() {
  statusConfig.value.primaryAction?.()
}
function handleSecondaryAction() {
  statusConfig.value.secondaryAction?.()
}
</script>

<style scoped>
/* ============================================================
 * 设计令牌（CSS 变量统一管理的颜色 / 间距 / 圆角 / 字号 / 阴影）
 * ============================================================ */
.order-detail {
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
  --font-xl: 40rpx;
  --shadow-card: 0 4rpx 24rpx rgba(31, 35, 41, 0.04);

  min-height: 100vh;
  background: var(--color-bg-page);
  display: flex;
  flex-direction: column;
}

/* ==================== 通用状态块（加载/错误/空） ==================== */
.state-container {
  flex: 1;
  min-height: 100vh;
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

/* ==================== 滚动内容区 ==================== */
.detail-scroll {
  flex: 1;
  height: 0;
  padding: 0 var(--spacing-md);
  box-sizing: border-box;
}

/* ==================== 状态卡片 ==================== */
.status-card {
  margin-top: var(--spacing-md);
  padding: var(--spacing-lg);
  border-radius: var(--radius-md);
  background: linear-gradient(135deg, var(--color-primary) 0%, var(--color-primary-deep) 100%);
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.status-main {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
}
.status-label {
  font-size: var(--font-xl);
  font-weight: 700;
  color: #ffffff;
  margin-bottom: var(--spacing-xs);
}
.status-desc {
  font-size: var(--font-sm);
  color: rgba(255, 255, 255, 0.85);
  line-height: 1.5;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
.status-icon {
  width: 88rpx;
  height: 88rpx;
  color: rgba(255, 255, 255, 0.9);
  flex-shrink: 0;
  margin-left: var(--spacing-md);
}

/* ==================== 通用卡片 ==================== */
.card {
  margin-top: var(--spacing-md);
  padding: var(--spacing-lg);
  border-radius: var(--radius-md);
  background: var(--color-bg-page);
  border: 1rpx solid var(--color-border);
  box-shadow: var(--shadow-card);
}
.card-title {
  font-size: var(--font-md);
  font-weight: 600;
  color: var(--color-text-primary);
  margin-bottom: var(--spacing-md);
}

/* ==================== 收货地址 ==================== */
.address-row {
  display: flex;
  align-items: flex-start;
}
.address-icon {
  width: 40rpx;
  height: 40rpx;
  color: var(--color-primary);
  flex-shrink: 0;
  margin-top: 4rpx;
  margin-right: var(--spacing-sm);
}
.address-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.address-user {
  display: flex;
  align-items: baseline;
  margin-bottom: var(--spacing-xs);
}
.address-name {
  font-size: var(--font-md);
  font-weight: 600;
  color: var(--color-text-primary);
  margin-right: var(--spacing-sm);
}
.address-phone {
  font-size: var(--font-sm);
  color: var(--color-text-secondary);
}
.address-detail {
  font-size: var(--font-sm);
  color: var(--color-text-secondary);
  line-height: 1.6;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

/* ==================== 商品信息 ==================== */
.goods-item {
  display: flex;
  padding: var(--spacing-sm) 0;
}
.goods-item + .goods-item {
  border-top: 1rpx solid var(--color-border);
}
.goods-image {
  width: 144rpx;
  height: 144rpx;
  border-radius: var(--radius-sm);
  background: var(--color-bg-soft);
  flex-shrink: 0;
}
.goods-info {
  flex: 1;
  min-width: 0;
  margin-left: var(--spacing-md);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}
.goods-name {
  font-size: var(--font-md);
  color: var(--color-text-primary);
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
.goods-spec {
  font-size: var(--font-xs);
  color: var(--color-text-tertiary);
  margin-top: var(--spacing-xs);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.goods-price-row {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-top: var(--spacing-xs);
}
.goods-price {
  font-size: var(--font-md);
  font-weight: 600;
  color: var(--color-primary-deep);
}
.goods-qty {
  font-size: var(--font-sm);
  color: var(--color-text-tertiary);
}

/* ==================== 金额明细 ==================== */
.amount-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: var(--spacing-sm) 0;
}
.amount-label {
  font-size: var(--font-sm);
  color: var(--color-text-secondary);
}
.amount-value {
  font-size: var(--font-sm);
  color: var(--color-text-primary);
}
.amount-value--discount {
  color: var(--color-primary-deep);
}
.amount-row--total {
  border-top: 1rpx solid var(--color-border);
  margin-top: var(--spacing-xs);
  padding-top: var(--spacing-md);
}
.amount-total {
  font-size: var(--font-lg);
  font-weight: 700;
  color: var(--color-primary-deep);
}

/* ==================== 物流时间线 ==================== */
.timeline-item {
  display: flex;
}
.timeline-track {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 32rpx;
  flex-shrink: 0;
}
.timeline-dot {
  width: 16rpx;
  height: 16rpx;
  border-radius: 50%;
  background: var(--color-border);
  margin-top: 8rpx;
  flex-shrink: 0;
}
.timeline-dot--current {
  width: 20rpx;
  height: 20rpx;
  background: var(--color-primary);
  box-shadow: 0 0 0 8rpx var(--color-primary-light);
}
.timeline-line {
  flex: 1;
  width: 2rpx;
  background: var(--color-border);
  margin: 4rpx 0;
}
.timeline-content {
  flex: 1;
  min-width: 0;
  margin-left: var(--spacing-md);
  padding-bottom: var(--spacing-lg);
  display: flex;
  flex-direction: column;
}
.timeline-title {
  font-size: var(--font-md);
  color: var(--color-text-secondary);
  font-weight: 500;
}
.timeline-title--current {
  color: var(--color-primary-deep);
  font-weight: 600;
}
.timeline-desc {
  font-size: var(--font-sm);
  color: var(--color-text-tertiary);
  line-height: 1.5;
  margin-top: 4rpx;
}
.timeline-time {
  font-size: var(--font-xs);
  color: var(--color-text-tertiary);
  margin-top: 4rpx;
}

/* ==================== 订单信息 ==================== */
.info-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: var(--spacing-sm) 0;
  min-height: 56rpx;
}
.info-label {
  font-size: var(--font-sm);
  color: var(--color-text-secondary);
  flex-shrink: 0;
}
.info-value-wrap {
  display: flex;
  align-items: center;
  min-width: 0;
}
.info-value {
  font-size: var(--font-sm);
  color: var(--color-text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.info-copy {
  font-size: var(--font-xs);
  color: var(--color-primary-deep);
  border: 1rpx solid var(--color-primary);
  border-radius: var(--radius-full);
  padding: 4rpx 16rpx;
  margin-left: var(--spacing-sm);
  flex-shrink: 0;
}

/* ==================== 演示面板 ==================== */
.demo-panel {
  margin-top: var(--spacing-lg);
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

/* ==================== 底部操作区 ==================== */
.bottom-safe-placeholder {
  height: 40rpx;
}
.bottom-bar {
  display: flex;
  align-items: center;
  padding: var(--spacing-sm) var(--spacing-md);
  padding-bottom: calc(var(--spacing-sm) + env(safe-area-inset-bottom));
  border-top: 1rpx solid var(--color-border);
  background: var(--color-bg-page);
}
.bar-link {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-width: 96rpx;
  min-height: 88rpx;
}
.bar-link--hover {
  opacity: 0.6;
}
.bar-link-icon {
  width: 40rpx;
  height: 40rpx;
  color: var(--color-text-secondary);
}
.bar-link-text {
  font-size: var(--font-xs);
  color: var(--color-text-secondary);
  margin-top: 4rpx;
}
.bar-actions {
  flex: 1;
  display: flex;
  justify-content: flex-end;
  gap: var(--spacing-sm);
}
.bar-btn {
  height: 72rpx;
  line-height: 72rpx;
  padding: 0 36rpx;
  border-radius: var(--radius-full);
  font-size: var(--font-md);
  text-align: center;
  min-width: 160rpx;
  box-sizing: border-box;
}
.bar-btn--outline {
  border: 1rpx solid var(--color-border);
  color: var(--color-text-secondary);
}
.bar-btn--primary {
  background: var(--color-primary);
  color: #ffffff;
}
.bar-btn--hover {
  opacity: 0.85;
}
</style>
