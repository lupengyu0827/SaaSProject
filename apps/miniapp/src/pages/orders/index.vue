<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';

/* ================= 类型定义（与后端接口字段对齐） ================= */

type OrderStatus = 'pending_payment' | 'pending_shipment' | 'pending_receipt' | 'completed';

interface OrderItem {
  name: string;
  imageUrl: string;
  spec: string;
  price: number; // 单价，单位：分
  quantity: number;
}

interface Order {
  id: string;
  storeName: string;
  status: OrderStatus;
  totalAmount: number; // 实付金额，单位：分
  items: OrderItem[];
  createdAt: string; // ISO 8601 时间字符串
}

type TabKey = 'all' | OrderStatus;

interface StatusTab {
  key: TabKey;
  label: string;
}

/* ================= 常量 ================= */

const TABS: StatusTab[] = [
  { key: 'all', label: '全部' },
  { key: 'pending_payment', label: '待付款' },
  { key: 'pending_shipment', label: '待发货' },
  { key: 'pending_receipt', label: '待收货' },
  { key: 'completed', label: '已完成' },
];

const STATUS_TEXT: Record<OrderStatus, string> = {
  pending_payment: '待付款',
  pending_shipment: '待发货',
  pending_receipt: '待收货',
  completed: '已完成',
};

/** 生成内联占位图；生产环境建议替换为 CDN 图或 /static/images/img-fallback.png */
function buildPlaceholder(text: string): string {
  const svg =
    `<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240'>` +
    `<rect width='100%' height='100%' fill='%23f5f0e8'/>` +
    `<text x='50%' y='52%' font-size='22' fill='%23b8935e' text-anchor='middle' font-family='sans-serif'>${text}</text>` +
    `</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const FALLBACK_IMAGE: string = buildPlaceholder('暂无图片');

/* ================= 本地 Mock（字段结构与真实接口一致） ================= */

const mockOrders: Order[] = [
  {
    id: 'NO202405200001',
    storeName: '拾光生活馆',
    status: 'pending_payment',
    totalAmount: 26800,
    createdAt: '2024-05-20T10:24:00+08:00',
    items: [
      {
        name: '北欧原木托盘三件套',
        imageUrl: buildPlaceholder('托盘'),
        spec: '原木色 / 三件套',
        price: 16800,
        quantity: 1,
      },
      {
        name: '手工粗陶咖啡杯',
        imageUrl: buildPlaceholder('咖啡杯'),
        spec: '米白 / 300ml',
        price: 5000,
        quantity: 2,
      },
    ],
  },
  {
    id: 'NO202405180007',
    storeName: '山与织物',
    status: 'pending_receipt',
    totalAmount: 32900,
    createdAt: '2024-05-18T16:02:00+08:00',
    items: [
      {
        name: '亚麻刺绣抱枕套',
        imageUrl: buildPlaceholder('抱枕'),
        spec: '燕麦色 / 45×45cm',
        price: 32900,
        quantity: 1,
      },
    ],
  },
  {
    id: 'NO202405100013',
    storeName: '拾光生活馆',
    status: 'pending_shipment',
    totalAmount: 8900,
    createdAt: '2024-05-10T09:12:00+08:00',
    items: [
      {
        name: '黄铜书签礼盒',
        imageUrl: buildPlaceholder('书签'),
        spec: '银杏叶款 / 单支',
        price: 8900,
        quantity: 1,
      },
    ],
  },
  {
    id: 'NO202404280021',
    storeName: '半山香氛',
    status: 'completed',
    totalAmount: 19900,
    createdAt: '2024-04-28T20:45:00+08:00',
    items: [
      {
        name: '冷杉与雪松香薰蜡烛',
        imageUrl: buildPlaceholder('香薰'),
        spec: '200g / 约燃 45h',
        price: 19900,
        quantity: 1,
      },
    ],
  },
];

/* ================= 页面状态 ================= */

const activeTab = ref<TabKey>('all');
const loading = ref<boolean>(false);
const orders = ref<Order[]>([]);

/**
 * TODO(接口对接点)：
 * 1. 将本函数替换为真实请求，例如 GET /api/orders?status=${activeTab.value}&page=1&pageSize=20；
 * 2. 返回结构建议：{ list: Order[]; total: number }，注意金额单位为「分」；
 * 3. 需要分页时，在 scroll-view 的 @scrolltolower 回调中递增 page 并 concat 结果；
 * 4. 确认收货 / 取消订单等操作成功后，重新调用本函数刷新列表。
 */
async function loadOrders(): Promise<void> {
  loading.value = true;
  try {
    // const res = await request<{ list: Order[] }>({
    //   url: '/api/orders',
    //   method: 'GET',
    //   data: { status: activeTab.value === 'all' ? '' : activeTab.value, page: 1, pageSize: 20 },
    // });
    // orders.value = res.list;
    await new Promise<void>((resolve) => setTimeout(resolve, 200));
    orders.value = mockOrders;
  } finally {
    loading.value = false;
  }
}

const filteredOrders = computed<Order[]>(() => {
  if (activeTab.value === 'all') return orders.value;
  return orders.value.filter((order) => order.status === activeTab.value);
});

const isEmpty = computed<boolean>(() => !loading.value && filteredOrders.value.length === 0);

/* ================= 工具函数 ================= */

function formatFen(fen: number): string {
  return (fen / 100).toFixed(2);
}

function orderGoodsCount(order: Order): number {
  return order.items.reduce((sum, item) => sum + item.quantity, 0);
}

function handleImageError(item: OrderItem): void {
  item.imageUrl = FALLBACK_IMAGE;
}

/* ================= 交互 ================= */

function switchTab(key: TabKey): void {
  if (activeTab.value === key) return;
  activeTab.value = key;
  // 当前为前端全量过滤；若改为服务端分页筛选，取消下一行注释：
  // loadOrders();
}

/** 去支付：对接微信支付统一下单 + 调起支付 */
function goPay(order: Order): void {
  // TODO: 调用后端创建支付单 -> uni.requestPayment
  uni.showToast({ title: `去支付 ¥${formatFen(order.totalAmount)}`, icon: 'none' });
}

/** 查看物流 */
function viewLogistics(order: Order): void {
  // TODO: uni.navigateTo({ url: `/pages/logistics/index?orderId=${order.id}` });
  void order;
  uni.showToast({ title: '物流详情开发中', icon: 'none' });
}

/** 确认收货 */
function confirmReceipt(order: Order): void {
  uni.showModal({
    title: '确认收货',
    content: '请确认您已收到该订单的商品',
    success: (res) => {
      if (!res.confirm) return;
      // TODO: 调用确认收货接口，成功后刷新列表：await loadOrders();
      order.status = 'completed';
      uni.showToast({ title: '已确认收货', icon: 'success' });
    },
  });
}

/** 再次购买 */
function buyAgain(order: Order): void {
  // TODO: 调用加购接口后跳转购物车 / 确认订单页
  void order;
  uni.showToast({ title: '已为您再次加购', icon: 'none' });
}

/** 空状态去逛逛 */
function goShopping(): void {
  uni.switchTab({ url: '/pages/index/index' });
}

onMounted(() => {
  loadOrders();
});
</script>

<template>
  <view class="orders-page">
    <!-- 状态 Tab -->
    <scroll-view class="tabs" scroll-x enhanced show-scrollbar="false">
      <view class="tabs__inner">
        <view
          v-for="tab in TABS"
          :key="tab.key"
          class="tabs__item"
          :class="{ 'tabs__item--active': activeTab === tab.key }"
          @tap="switchTab(tab.key)"
        >
          <text class="tabs__label">{{ tab.label }}</text>
          <view v-if="activeTab === tab.key" class="tabs__indicator"></view>
        </view>
      </view>
    </scroll-view>

    <!-- 订单列表 -->
    <scroll-view class="orders-scroll" scroll-y enhanced show-scrollbar="false">
      <view class="orders-list">
        <view v-for="order in filteredOrders" :key="order.id" class="order-card">
          <!-- 店铺行 -->
          <view class="order-card__head">
            <view class="order-card__store">
              <view class="order-card__store-dot"></view>
              <text class="order-card__store-name">{{ order.storeName }}</text>
            </view>
            <text
              class="order-card__status"
              :class="{ 'order-card__status--accent': order.status !== 'completed' }"
            >
              {{ STATUS_TEXT[order.status] }}
            </text>
          </view>

          <!-- 商品行 -->
          <view v-for="(item, index) in order.items" :key="index" class="goods-row">
            <image
              class="goods-row__image"
              :src="item.imageUrl"
              mode="aspectFill"
              lazy-load
              @error="handleImageError(item)"
            />
            <view class="goods-row__info">
              <text class="goods-row__name">{{ item.name }}</text>
              <text class="goods-row__spec">{{ item.spec }}</text>
            </view>
            <view class="goods-row__price-box">
              <text class="goods-row__price">¥{{ formatFen(item.price) }}</text>
              <text class="goods-row__qty">×{{ item.quantity }}</text>
            </view>
          </view>

          <!-- 合计行 -->
          <view class="order-card__summary">
            <text class="order-card__count">共{{ orderGoodsCount(order) }}件</text>
            <view class="order-card__total">
              <text class="order-card__total-label">合计</text>
              <text class="order-card__total-currency">¥</text>
              <text class="order-card__total-amount">{{ formatFen(order.totalAmount) }}</text>
            </view>
          </view>

          <!-- 操作按钮 -->
          <view class="order-card__actions">
            <template v-if="order.status === 'pending_payment'">
              <button class="btn btn--primary" @tap="goPay(order)">去支付</button>
            </template>
            <template v-else-if="order.status === 'pending_shipment'">
              <button class="btn btn--ghost" @tap="buyAgain(order)">再次购买</button>
            </template>
            <template v-else-if="order.status === 'pending_receipt'">
              <button class="btn btn--ghost" @tap="viewLogistics(order)">查看物流</button>
              <button class="btn btn--primary" @tap="confirmReceipt(order)">确认收货</button>
            </template>
            <template v-else>
              <button class="btn btn--ghost" @tap="buyAgain(order)">再次购买</button>
            </template>
          </view>
        </view>

        <!-- 空状态 -->
        <view v-if="isEmpty" class="empty">
          <view class="empty__illustration">
            <view class="empty__box">
              <view class="empty__box-lid"></view>
            </view>
            <view class="empty__circle"></view>
          </view>
          <text class="empty__title">暂无相关订单</text>
          <text class="empty__desc">去挑选一些心仪的好物吧</text>
          <button class="btn btn--primary empty__btn" @tap="goShopping">去逛逛</button>
        </view>
      </view>
    </scroll-view>
  </view>
</template>

<style scoped>
page {
  --theme-accent: #b8935e;
  --theme-accent-soft: rgba(184, 147, 94, 0.12);
  --theme-text: #1a1614;
  --theme-text-secondary: #6e6459;
  --theme-text-muted: #a79b8e;
  --theme-line: rgba(26, 22, 20, 0.08);
  background: #fff;
}

.orders-page {
  display: flex;
  flex-direction: column;
  height: 100vh;
  background: #fff;
}

/* ---- 状态 Tab ---- */
.tabs {
  flex-shrink: 0;
  white-space: nowrap;
  border-bottom: 1rpx solid var(--theme-line);
}

.tabs__inner {
  display: flex;
  padding: 0 16rpx;
}

.tabs__item {
  position: relative;
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  padding: 24rpx 28rpx 20rpx;
}

.tabs__label {
  font-size: 28rpx;
  color: var(--theme-text-secondary);
}

.tabs__item--active .tabs__label {
  font-weight: 600;
  color: var(--theme-text);
}

.tabs__indicator {
  position: absolute;
  bottom: 8rpx;
  width: 40rpx;
  height: 6rpx;
  border-radius: 3rpx;
  background: var(--theme-accent);
}

/* ---- 订单列表 ---- */
.orders-scroll {
  flex: 1;
  overflow: hidden;
}

.orders-list {
  padding: 24rpx 24rpx 220rpx;
}

.order-card {
  margin-bottom: 24rpx;
  padding: 28rpx;
  border: 1rpx solid var(--theme-line);
  border-radius: 24rpx;
  background: #fff;
}

.order-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20rpx;
}

.order-card__store {
  display: flex;
  align-items: center;
}

.order-card__store-dot {
  width: 12rpx;
  height: 12rpx;
  margin-right: 12rpx;
  border-radius: 50%;
  background: var(--theme-accent);
}

.order-card__store-name {
  font-size: 28rpx;
  font-weight: 600;
  color: var(--theme-text);
}

.order-card__status {
  font-size: 24rpx;
  color: var(--theme-text-muted);
}

.order-card__status--accent {
  color: var(--theme-accent);
}

.goods-row {
  display: flex;
  align-items: center;
  padding: 16rpx 0;
}

.goods-row__image {
  width: 144rpx;
  height: 144rpx;
  flex-shrink: 0;
  border-radius: 16rpx;
  background: var(--theme-accent-soft);
}

.goods-row__info {
  flex: 1;
  display: flex;
  flex-direction: column;
  margin-left: 20rpx;
  overflow: hidden;
}

.goods-row__name {
  font-size: 28rpx;
  color: var(--theme-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.goods-row__spec {
  margin-top: 8rpx;
  font-size: 24rpx;
  color: var(--theme-text-muted);
}

.goods-row__price-box {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  margin-left: 20rpx;
}

.goods-row__price {
  font-size: 26rpx;
  font-weight: 500;
  color: var(--theme-text);
}

.goods-row__qty {
  margin-top: 8rpx;
  font-size: 22rpx;
  color: var(--theme-text-muted);
}

.order-card__summary {
  display: flex;
  align-items: baseline;
  justify-content: flex-end;
  margin-top: 12rpx;
  padding-top: 20rpx;
  border-top: 1rpx solid var(--theme-line);
}

.order-card__count {
  margin-right: 16rpx;
  font-size: 24rpx;
  color: var(--theme-text-muted);
}

.order-card__total {
  display: flex;
  align-items: baseline;
}

.order-card__total-label {
  margin-right: 8rpx;
  font-size: 24rpx;
  color: var(--theme-text-secondary);
}

.order-card__total-currency {
  font-size: 24rpx;
  font-weight: 600;
  color: var(--theme-text);
}

.order-card__total-amount {
  font-size: 36rpx;
  font-weight: 600;
  color: var(--theme-text);
}

.order-card__actions {
  display: flex;
  justify-content: flex-end;
  gap: 20rpx;
  margin-top: 24rpx;
}

/* ---- 按钮 ---- */
.btn {
  margin: 0;
  padding: 0 36rpx;
  height: 64rpx;
  line-height: 64rpx;
  border-radius: 32rpx;
  font-size: 26rpx;
}

.btn::after {
  border: none;
}

.btn--primary {
  color: #fff;
  background: var(--theme-accent);
}

.btn--ghost {
  color: var(--theme-text-secondary);
  background: #fff;
  border: 1rpx solid var(--theme-line);
}

/* ---- 空状态 ---- */
.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 120rpx 0 40rpx;
}

.empty__illustration {
  position: relative;
  width: 200rpx;
  height: 180rpx;
  margin-bottom: 40rpx;
}

.empty__box {
  position: absolute;
  left: 30rpx;
  bottom: 0;
  width: 140rpx;
  height: 120rpx;
  border: 4rpx solid var(--theme-accent);
  border-radius: 16rpx;
  background: var(--theme-accent-soft);
}

.empty__box-lid {
  position: absolute;
  top: 32rpx;
  left: 20rpx;
  right: 20rpx;
  height: 4rpx;
  border-radius: 2rpx;
  background: var(--theme-accent);
}

.empty__circle {
  position: absolute;
  top: 0;
  right: 8rpx;
  width: 36rpx;
  height: 36rpx;
  border-radius: 50%;
  border: 4rpx solid var(--theme-accent);
  background: #fff;
}

.empty__title {
  font-size: 30rpx;
  font-weight: 600;
  color: var(--theme-text);
}

.empty__desc {
  margin-top: 12rpx;
  font-size: 24rpx;
  color: var(--theme-text-muted);
}

.empty__btn {
  margin-top: 40rpx;
}
</style>
