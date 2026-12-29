<!-- L'ARCHIVE 购物车：保留品牌配色，以常规购物车结构承载真实购物车 API。 -->
<script setup lang="ts">
import { onShow } from '@dcloudio/uni-app';
import type { CartItemResponse, CartResponse, CreatePurchaseIntentResponse } from '@saas/contracts';
import { computed, ref, shallowRef } from 'vue';
import {
  getCart,
  recalculateCart,
  removeCartItem,
  updateCartItem,
  updateCartSelection,
} from '../../api/modules/cart.api';
import { createPurchaseIntent } from '../../api/modules/purchase-intent.api';
import { isLoggedIn, requireLogin } from '../../composables/use-auth';
import { useAppTheme } from '../../composables/use-app-theme';
import { useSafeArea } from '../../composables/use-safe-area';
import { formatCurrency } from '../../utils/product-view';

const { themeClass } = useAppTheme();
const { statusBarHeight, capsuleWidth, capsuleRightGap } = useSafeArea();
const cart = shallowRef<CartResponse | null>(null);
const isLoading = ref(true);
const errorMessage = ref<string | null>(null);
const isMutating = ref(false);
const contactResult = shallowRef<CreatePurchaseIntentResponse | null>(null);
const rightInset = computed(() => capsuleWidth + capsuleRightGap + 8);
const allSelected = computed(() => cart.value?.summary.allSelected ?? false);
const totalText = computed(() =>
  cart.value ? formatCurrency(cart.value.summary.selectedTotal) : '¥0.00',
);

async function loadCart(): Promise<void> {
  isLoading.value = true;
  errorMessage.value = null;
  try {
    cart.value = await getCart();
  } catch (error: unknown) {
    errorMessage.value = error instanceof Error ? error.message : '加载购物车失败';
  } finally {
    isLoading.value = false;
  }
}

async function mutate(action: () => Promise<CartResponse>): Promise<void> {
  if (isMutating.value) return;
  isMutating.value = true;
  try {
    cart.value = await action();
  } catch (error: unknown) {
    void uni.showToast({
      title: error instanceof Error ? error.message : '操作失败，请重试',
      icon: 'none',
    });
  } finally {
    isMutating.value = false;
  }
}

function toggle(item: CartItemResponse): void {
  void mutate(() => updateCartItem(item.id, { selected: !item.selected }));
}

function toggleAll(): void {
  if (!cart.value) return;
  const selectedItemIds = allSelected.value ? [] : cart.value.items.map((item) => item.id);
  void mutate(() => updateCartSelection({ selectedItemIds }));
}

async function remove(item: CartItemResponse): Promise<void> {
  if (isMutating.value) return;
  isMutating.value = true;
  try {
    await removeCartItem(item.id);
    cart.value = await getCart();
  } catch (error: unknown) {
    void uni.showToast({
      title: error instanceof Error ? error.message : '删除失败，请重试',
      icon: 'none',
    });
  } finally {
    isMutating.value = false;
  }
}

async function checkout(): Promise<void> {
  if (!cart.value?.summary.selectedCount) {
    void uni.showToast({ title: '请先选择商品', icon: 'none' });
    return;
  }
  if (isMutating.value) return;
  isMutating.value = true;
  try {
    const result = await recalculateCart();
    cart.value = result;
    if (!result.canProceed) {
      void uni.showToast({ title: '部分商品状态已变化', icon: 'none' });
      return;
    }
    const consent = await uni.showModal({
      title: '确认联系商家',
      content:
        '平台不代收款，交易价格、付款、交付与售后条件请由双方自行确认。是否继续获取店铺官方微信？',
      confirmText: '确认联系',
    });
    if (!consent.confirm) return;
    contactResult.value = await createPurchaseIntent(
      `cart-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    );
  } catch (error: unknown) {
    void uni.showToast({
      title: error instanceof Error ? error.message : '重算失败，请重试',
      icon: 'none',
    });
  } finally {
    isMutating.value = false;
  }
}

function itemSubtitle(item: CartItemResponse): string {
  return [item.seriesLabel, item.specsText].filter(Boolean).join(' · ');
}

function closeContact(): void {
  contactResult.value = null;
}

function copyWechat(): void {
  if (!contactResult.value) return;
  void uni.setClipboardData({ data: contactResult.value.contact.wechatId });
}

function previewQr(): void {
  if (!contactResult.value) return;
  void uni.previewImage({
    current: contactResult.value.contact.qrImageUrl,
    urls: [contactResult.value.contact.qrImageUrl],
  });
}

function goShopping(): void {
  void uni.switchTab({ url: '/pages/category/index' });
}

async function bootstrap(): Promise<void> {
  if (isLoggedIn()) await loadCart();
  else await requireLogin();
}

// tabBar 页面会被小程序缓存；每次从商品详情切回购物车都必须重新读取真实数据。
onShow(() => {
  void bootstrap();
});
</script>

<template>
  <view class="page" :class="themeClass">
    <view class="status" :style="{ height: `${statusBarHeight}px` }" />
    <view class="header" :style="{ paddingRight: `${rightInset}px` }">
      <text class="header-title">购物车</text>
      <text v-if="cart?.items.length" class="header-count">{{ cart.items.length }} 件</text>
    </view>

    <view v-if="isLoading || errorMessage || !cart?.items.length" class="state">
      <text>{{ isLoading ? '正在读取购物车…' : (errorMessage ?? '购物车还是空的') }}</text>
      <text class="state-action" @click="errorMessage ? loadCart() : goShopping()">
        {{ errorMessage ? '重新加载' : '去逛逛' }}
      </text>
    </view>

    <template v-else>
      <view class="list" aria-label="购物车商品清单">
        <view
          v-for="item in cart.items"
          :key="item.id"
          class="item"
          :class="{ 'item--invalid': item.availability !== 'available' }"
        >
          <view
            class="check-hit"
            role="checkbox"
            :aria-label="item.selected ? `取消选择${item.productName}` : `选择${item.productName}`"
            :aria-checked="item.selected"
            @click="toggle(item)"
          >
            <view class="check" :class="{ checked: item.selected }">
              <text v-if="item.selected">✓</text>
            </view>
          </view>

          <image v-if="item.imageUrl" class="photo" :src="item.imageUrl" mode="aspectFill" />
          <view v-else class="photo empty">L</view>

          <view class="info">
            <text class="name">{{ item.productName }}</text>
            <text v-if="itemSubtitle(item)" class="specs">{{ itemSubtitle(item) }}</text>
            <text v-if="item.availability !== 'available'" class="invalid-copy">
              商品状态已变化，请移除后继续
            </text>
            <view class="price-row">
              <text class="price">{{ formatCurrency(item.unitPrice) }}</text>
              <text class="qty">× {{ item.quantity }}</text>
            </view>
            <view class="item-actions">
              <text v-if="item.priceChanged" class="changed">价格已更新</text>
              <text
                class="remove"
                role="button"
                :aria-label="`移除${item.productName}`"
                @click.stop="remove(item)"
              >
                删除
              </text>
            </view>
          </view>
        </view>
      </view>

      <view class="checkout">
        <view
          class="select-all"
          role="checkbox"
          aria-label="全选购物车商品"
          :aria-checked="allSelected"
          @click="toggleAll"
        >
          <view class="check" :class="{ checked: allSelected }">
            <text v-if="allSelected">✓</text>
          </view>
          <text>全选</text>
        </view>
        <view class="total-box">
          <text class="total-label">合计</text>
          <text class="total">{{ totalText }}</text>
        </view>
        <button class="pay" :loading="isMutating" :disabled="isMutating" @click="checkout">
          联系购买 ({{ cart.summary.selectedCount }})
        </button>
      </view>
    </template>

    <view v-if="contactResult" class="contact-mask" @click="closeContact">
      <view class="contact-sheet" @click.stop>
        <text class="contact-kicker">OFFICIAL CONTACT</text>
        <text class="contact-title">店铺官方微信</text>
        <text class="risk">{{ contactResult.riskNotice }}</text>
        <image
          class="qr"
          :src="contactResult.contact.qrImageUrl"
          mode="aspectFit"
          @click="previewQr"
        />
        <text class="wechat-id">{{ contactResult.contact.wechatId }}</text>
        <text class="contact-summary">{{ contactResult.consultationSummary }}</text>
        <button class="copy" @click="copyWechat">复制微信号</button>
        <button class="close" @click="closeContact">稍后联系</button>
      </view>
    </view>
  </view>
</template>

<style scoped lang="scss">
@use '../../styles/tokens.scss' as *;

.page {
  min-height: 100vh;
  padding-bottom: calc(236rpx + env(safe-area-inset-bottom));
  color: var(--archive-on-surface);
  background: var(--archive-surface);
  box-sizing: border-box;
}

.status {
  width: 100%;
}

.header {
  display: flex;
  height: 96rpx;
  align-items: center;
  justify-content: space-between;
  padding-left: 36rpx;
  border-bottom: 1rpx solid var(--archive-outline-variant);
  box-sizing: border-box;
}

.header-title {
  font-family: $font-display;
  font-size: 36rpx;
  font-weight: 600;
  letter-spacing: 2rpx;
}

.header-count {
  color: var(--archive-on-surface-variant);
  font-size: 22rpx;
}

.list {
  padding: 8rpx 36rpx 32rpx;
}

.item {
  display: flex;
  min-height: 184rpx;
  align-items: center;
  padding: 28rpx 0;
  border-bottom: 1rpx solid var(--archive-outline-variant);
}

.item--invalid {
  opacity: 0.62;
}

.check-hit {
  display: flex;
  width: 88rpx;
  height: 88rpx;
  flex: none;
  align-items: center;
  justify-content: flex-start;
}

.check {
  display: flex;
  width: 38rpx;
  height: 38rpx;
  flex: none;
  align-items: center;
  justify-content: center;
  border: 1rpx solid var(--archive-on-surface-variant);
  border-radius: 50%;
  color: var(--archive-on-primary);
  font-size: 22rpx;
  box-sizing: border-box;
}

.check.checked {
  border-color: var(--archive-primary);
  background: var(--archive-primary);
}

.photo {
  width: 168rpx;
  height: 168rpx;
  flex: none;
  border-radius: 8rpx;
  background: var(--archive-surface-container-high);
}

.empty {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--archive-secondary);
  font-family: $font-display;
  font-size: 52rpx;
}

.info {
  display: flex;
  min-width: 0;
  align-self: stretch;
  flex: 1;
  flex-direction: column;
  margin-left: 20rpx;
}

.name {
  display: -webkit-box;
  overflow: hidden;
  font-size: 27rpx;
  font-weight: 600;
  line-height: 1.4;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.specs {
  overflow: hidden;
  margin-top: 8rpx;
  color: var(--archive-on-surface-variant);
  font-size: 21rpx;
  line-height: 1.45;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.invalid-copy {
  margin-top: 8rpx;
  color: var(--archive-error);
  font-size: 20rpx;
}

.price-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-top: auto;
  padding-top: 12rpx;
}

.price {
  font-family: $font-mono;
  font-size: 30rpx;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.qty {
  color: var(--archive-on-surface-variant);
  font-size: 21rpx;
}

.item-actions {
  display: flex;
  min-height: 88rpx;
  align-items: flex-end;
  justify-content: flex-end;
  gap: 20rpx;
  font-size: 20rpx;
}

.changed {
  color: var(--archive-secondary);
}

.remove {
  display: flex;
  min-width: 88rpx;
  min-height: 88rpx;
  align-items: center;
  justify-content: flex-end;
  color: var(--archive-on-surface-variant);
}

.checkout {
  position: fixed;
  z-index: 20;
  right: 0;
  bottom: calc(100rpx + env(safe-area-inset-bottom));
  left: 0;
  display: flex;
  min-height: 112rpx;
  align-items: center;
  gap: 16rpx;
  padding: 16rpx 24rpx;
  border-top: 1rpx solid var(--archive-outline-variant);
  background: var(--archive-surface-container-lowest);
  box-sizing: border-box;
}

.select-all {
  display: flex;
  min-width: 116rpx;
  min-height: 88rpx;
  align-items: center;
  gap: 12rpx;
  font-size: 22rpx;
}

.total-box {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  align-items: flex-end;
}

.total-label {
  color: var(--archive-on-surface-variant);
  font-size: 19rpx;
}

.total {
  margin-top: 2rpx;
  font-family: $font-mono;
  font-size: 30rpx;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.pay {
  height: 88rpx;
  margin: 0;
  padding: 0 24rpx;
  border-radius: 8rpx;
  color: var(--archive-on-primary);
  background: var(--archive-primary);
  font-size: 22rpx;
  line-height: 88rpx;
  white-space: nowrap;
}

.pay::after,
.copy::after,
.close::after {
  border: 0;
}

.pay[disabled] {
  opacity: 0.48;
}

.state {
  display: flex;
  min-height: 560rpx;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 24rpx;
  color: var(--archive-on-surface-variant);
  font-size: 24rpx;
}

.state-action {
  display: flex;
  min-width: 160rpx;
  min-height: 88rpx;
  align-items: center;
  justify-content: center;
  color: var(--archive-secondary);
}

.contact-mask {
  position: fixed;
  z-index: 80;
  inset: 0;
  display: flex;
  align-items: flex-end;
  background: var(--theme-overlay);
}

.contact-sheet {
  display: flex;
  width: 100%;
  flex-direction: column;
  align-items: center;
  padding: 52rpx 44rpx calc(36rpx + env(safe-area-inset-bottom));
  border-radius: 28rpx 28rpx 0 0;
  background: var(--archive-surface-container-lowest);
  box-sizing: border-box;
}

.contact-kicker {
  color: var(--archive-secondary);
  font-size: 18rpx;
  letter-spacing: 4rpx;
}

.contact-title {
  margin-top: 10rpx;
  font-family: $font-display;
  font-size: 42rpx;
}

.risk {
  margin: 22rpx 0;
  color: var(--archive-on-surface-variant);
  font-size: 21rpx;
  line-height: 1.7;
  text-align: center;
}

.qr {
  width: 280rpx;
  height: 280rpx;
  background: var(--archive-surface-container-high);
}

.wechat-id {
  margin-top: 18rpx;
  font-size: 30rpx;
  font-weight: 600;
  letter-spacing: 2rpx;
}

.contact-summary {
  width: 100%;
  max-height: 110rpx;
  overflow: auto;
  margin-top: 16rpx;
  color: var(--archive-on-surface-variant);
  font-size: 19rpx;
  line-height: 1.6;
  text-align: center;
  white-space: pre-line;
}

.copy,
.close {
  width: 100%;
  height: 88rpx;
  margin-top: 24rpx;
  border-radius: 8rpx;
  font-size: 22rpx;
  line-height: 88rpx;
}

.copy {
  color: var(--archive-on-primary);
  background: var(--archive-primary);
}

.close {
  margin-top: 8rpx;
  color: var(--archive-on-surface);
  background: transparent;
}
</style>
