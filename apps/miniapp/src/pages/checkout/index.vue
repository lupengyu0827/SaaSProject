<script setup lang="ts">
import { computed, ref } from 'vue';

/* ================= 类型定义 ================= */

interface AddressInfo {
  id: string;
  name: string;
  phone: string;
  region: string[];
  detail: string;
}

interface CheckoutItem {
  id: string;
  name: string;
  imageUrl: string;
  spec: string;
  price: number; // 单价，单位：分
  quantity: number;
}

/* ================= 常量 ================= */

/** 运费规则：订单商品金额满 ¥99 包邮，否则收 ¥8 */
const FREE_FREIGHT_THRESHOLD = 9900;
const FREIGHT_FEN = 800;
/** 当前生效的优惠券抵扣金额（分） */
const COUPON_FEN = 2000;

/** 生成内联占位图；生产环境替换为 CDN 图 */
function buildPlaceholder(text: string): string {
  const svg =
    `<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240'>` +
    `<rect width='100%' height='100%' fill='%23f5f0e8'/>` +
    `<text x='50%' y='52%' font-size='22' fill='%23b8935e' text-anchor='middle' font-family='sans-serif'>${text}</text>` +
    `</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const FALLBACK_IMAGE: string = buildPlaceholder('暂无图片');

/* ================= 页面状态 ================= */

/**
 * TODO(接口对接点)：
 * - 地址：进入页面时请求 GET /api/address/default；
 *   从地址列表页选择返回时，通过事件通道 / 全局状态回填。
 */
const address = ref<AddressInfo | null>({
  id: 'addr_001',
  name: '林小满',
  phone: '13812345678',
  region: ['浙江省', '杭州市', '西湖区'],
  detail: '文三路 100 号 拾光公寓 3 幢 502 室',
});

/**
 * TODO(接口对接点)：结算商品来源于购物车勾选 / 立即购买，
 * 通过页面参数或全局状态传入，字段与下单接口对齐。
 */
const items = ref<CheckoutItem[]>([
  {
    id: 'sku_1001',
    name: '北欧原木托盘三件套',
    imageUrl: buildPlaceholder('托盘'),
    spec: '原木色 / 三件套',
    price: 16800,
    quantity: 1,
  },
  {
    id: 'sku_1002',
    name: '手工粗陶咖啡杯',
    imageUrl: buildPlaceholder('咖啡杯'),
    spec: '米白 / 300ml',
    price: 5000,
    quantity: 2,
  },
]);

const remark = ref<string>('');
const submitting = ref<boolean>(false);

/* ================= 金额计算 ================= */

/** 商品总金额（分） */
const goodsTotal = computed<number>(() =>
  items.value.reduce((sum, item) => sum + item.price * item.quantity, 0),
);

/** 运费（分）：满额包邮 */
const freight = computed<number>(() =>
  goodsTotal.value >= FREE_FREIGHT_THRESHOLD ? 0 : FREIGHT_FEN,
);

/** 优惠（分）：不超过商品金额 */
const discount = computed<number>(() => Math.min(COUPON_FEN, goodsTotal.value));

/** 应付合计（分）：商品 + 运费 - 优惠，不为负 */
const totalAmount = computed<number>(() =>
  Math.max(goodsTotal.value + freight.value - discount.value, 0),
);

/** 商品总件数 */
const totalCount = computed<number>(() =>
  items.value.reduce((sum, item) => sum + item.quantity, 0),
);

/* ================= 工具与交互 ================= */

function formatFen(fen: number): string {
  return (fen / 100).toFixed(2);
}

function handleImageError(item: CheckoutItem): void {
  item.imageUrl = FALLBACK_IMAGE;
}

/** 选择 / 更换收货地址 */
function chooseAddress(): void {
  uni.navigateTo({ url: '/pages/address/index?from=checkout' });
}

/**
 * TODO(接口对接点)：
 * POST /api/orders
 * body: {
 *   addressId: address.value.id,
 *   items: items.value.map(i => ({ skuId: i.id, quantity: i.quantity })),
 *   remark: remark.value,
 *   couponId: 'xxx'
 * }
 * 成功后将服务端计算的金额与前端比对，再调起支付 / 跳转订单页。
 */
async function submitOrder(): Promise<void> {
  if (!address.value) {
    uni.showToast({ title: '请先选择收货地址', icon: 'none' });
    return;
  }
  if (items.value.length === 0) {
    uni.showToast({ title: '暂无结算商品', icon: 'none' });
    return;
  }
  if (submitting.value) return;

  submitting.value = true;
  try {
    await new Promise<void>((resolve) => setTimeout(resolve, 600));
    uni.showToast({ title: '下单成功', icon: 'success' });
    setTimeout(() => {
      uni.redirectTo({ url: '/pages/orders/index' });
    }, 800);
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <view class="checkout-page">
    <scroll-view class="checkout-scroll" scroll-y enhanced show-scrollbar="false">
      <view class="checkout-body">
        <!-- 收货地址 -->
        <view class="card addr-card" @tap="chooseAddress">
          <view class="addr-card__pin"></view>
          <view v-if="address" class="addr-card__info">
            <view class="addr-card__top">
              <text class="addr-card__name">{{ address.name }}</text>
              <text class="addr-card__phone">{{ address.phone }}</text>
            </view>
            <text class="addr-card__detail">
              {{ address.region.join(' ') }} {{ address.detail }}
            </text>
          </view>
          <view v-else class="addr-card__info">
            <text class="addr-card__empty">请选择收货地址</text>
          </view>
          <text class="addr-card__arrow">›</text>
        </view>

        <!-- 商品清单 -->
        <view class="card">
          <text class="card__title">商品清单</text>
          <view v-for="item in items" :key="item.id" class="goods-row">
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
        </view>

        <!-- 费用明细 -->
        <view class="card">
          <view class="fee-row">
            <text class="fee-row__label">商品金额</text>
            <text class="fee-row__value">¥{{ formatFen(goodsTotal) }}</text>
          </view>
          <view class="fee-row">
            <text class="fee-row__label">运费</text>
            <text class="fee-row__value" :class="{ 'fee-row__value--free': freight === 0 }">
              {{ freight === 0 ? '免运费' : `¥${formatFen(freight)}` }}
            </text>
          </view>
          <view class="fee-row">
            <text class="fee-row__label">优惠</text>
            <text class="fee-row__value fee-row__value--discount">-¥{{ formatFen(discount) }}</text>
          </view>
          <view class="fee-row fee-row--total">
            <text class="fee-row__label">合计</text>
            <view class="fee-row__total-box">
              <text class="fee-row__currency">¥</text>
              <text class="fee-row__amount">{{ formatFen(totalAmount) }}</text>
            </view>
          </view>
        </view>

        <!-- 订单备注 -->
        <view class="card">
          <text class="card__title">订单备注</text>
          <textarea
            v-model="remark"
            class="remark-input"
            maxlength="100"
            placeholder="选填，给商家留言（100 字以内）"
            placeholder-class="remark-input__placeholder"
            auto-height
          />
        </view>
      </view>
    </scroll-view>

    <!-- 底部提交栏（含安全区） -->
    <view class="submit-bar">
      <view class="submit-bar__summary">
        <text class="submit-bar__count">共{{ totalCount }}件</text>
        <view class="submit-bar__total">
          <text class="submit-bar__label">合计</text>
          <text class="submit-bar__currency">¥</text>
          <text class="submit-bar__amount">{{ formatFen(totalAmount) }}</text>
        </view>
      </view>
      <button class="submit-bar__btn" :disabled="submitting" @tap="submitOrder">
        {{ submitting ? '提交中…' : '提交订单' }}
      </button>
    </view>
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

.checkout-page {
  display: flex;
  flex-direction: column;
  height: 100vh;
  background: #fff;
}

.checkout-scroll {
  flex: 1;
  overflow: hidden;
}

.checkout-body {
  padding: 24rpx 24rpx 220rpx;
}

/* ---- 通用卡片 ---- */
.card {
  margin-bottom: 24rpx;
  padding: 28rpx;
  border: 1rpx solid var(--theme-line);
  border-radius: 24rpx;
  background: #fff;
}

.card__title {
  display: block;
  margin-bottom: 16rpx;
  font-size: 28rpx;
  font-weight: 600;
  color: var(--theme-text);
}

/* ---- 地址卡 ---- */
.addr-card {
  display: flex;
  align-items: center;
}

.addr-card__pin {
  flex-shrink: 0;
  width: 40rpx;
  height: 40rpx;
  margin-right: 24rpx;
  border-radius: 50% 50% 50% 0;
  transform: rotate(-45deg);
  border: 4rpx solid var(--theme-accent);
  background: var(--theme-accent-soft);
}

.addr-card__info {
  flex: 1;
  overflow: hidden;
}

.addr-card__top {
  display: flex;
  align-items: center;
}

.addr-card__name {
  font-size: 30rpx;
  font-weight: 600;
  color: var(--theme-text);
}

.addr-card__phone {
  margin-left: 20rpx;
  font-size: 26rpx;
  color: var(--theme-text-secondary);
}

.addr-card__detail {
  display: block;
  margin-top: 10rpx;
  font-size: 26rpx;
  line-height: 1.5;
  color: var(--theme-text-secondary);
}

.addr-card__empty {
  font-size: 28rpx;
  color: var(--theme-text-muted);
}

.addr-card__arrow {
  margin-left: 16rpx;
  font-size: 40rpx;
  line-height: 1;
  color: var(--theme-text-muted);
}

/* ---- 商品行 ---- */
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

/* ---- 费用明细 ---- */
.fee-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14rpx 0;
}

.fee-row__label {
  font-size: 26rpx;
  color: var(--theme-text-secondary);
}

.fee-row__value {
  font-size: 26rpx;
  color: var(--theme-text);
}

.fee-row__value--free {
  color: var(--theme-accent);
}

.fee-row__value--discount {
  color: var(--theme-accent);
}

.fee-row--total {
  margin-top: 12rpx;
  padding-top: 24rpx;
  border-top: 1rpx solid var(--theme-line);
}

.fee-row__total-box {
  display: flex;
  align-items: baseline;
}

.fee-row__currency {
  font-size: 26rpx;
  font-weight: 600;
  color: var(--theme-text);
}

.fee-row__amount {
  font-size: 40rpx;
  font-weight: 600;
  color: var(--theme-text);
}

/* ---- 备注 ---- */
.remark-input {
  width: 100%;
  min-height: 120rpx;
  padding: 20rpx;
  border-radius: 16rpx;
  font-size: 26rpx;
  color: var(--theme-text);
  background: var(--theme-accent-soft);
  box-sizing: border-box;
}

.remark-input__placeholder {
  color: var(--theme-text-muted);
}

/* ---- 底部提交栏 ---- */
.submit-bar {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16rpx 24rpx calc(16rpx + env(safe-area-inset-bottom));
  border-top: 1rpx solid var(--theme-line);
  background: #fff;
}

.submit-bar__summary {
  display: flex;
  flex-direction: column;
}

.submit-bar__count {
  font-size: 22rpx;
  color: var(--theme-text-muted);
}

.submit-bar__total {
  display: flex;
  align-items: baseline;
  margin-top: 4rpx;
}

.submit-bar__label {
  margin-right: 8rpx;
  font-size: 24rpx;
  color: var(--theme-text-secondary);
}

.submit-bar__currency {
  font-size: 26rpx;
  font-weight: 600;
  color: var(--theme-text);
}

.submit-bar__amount {
  font-size: 40rpx;
  font-weight: 600;
  color: var(--theme-text);
}

.submit-bar__btn {
  margin: 0;
  padding: 0 64rpx;
  height: 88rpx;
  line-height: 88rpx;
  border-radius: 44rpx;
  font-size: 30rpx;
  color: #fff;
  background: var(--theme-accent);
}

.submit-bar__btn::after {
  border: none;
}

.submit-bar__btn[disabled] {
  opacity: 0.6;
}
</style>
