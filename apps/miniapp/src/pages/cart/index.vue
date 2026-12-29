<script setup lang="ts">
import { syncTab } from '../../utils/tab-bar';
import { goDetail, demoImage } from '../../utils/catalog';
import AppIcon from '../../components/AppIcon.vue';
import { usePalette } from '../../theme';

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
import { formatCurrency } from '../../utils/product-view';

const failedImages = ref<Record<string, boolean>>({});
const qrFailed = ref(false);
const cart = shallowRef<CartResponse | null>(null);
const isLoading = ref(true);
const errorMessage = ref<string | null>(null);
const isMutating = ref(false);
const contactResult = shallowRef<CreatePurchaseIntentResponse | null>(null);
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
    qrFailed.value = false;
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
  contactResult.value = null;
  cart.value = null;
  if (isLoggedIn()) await loadCart();
  else await requireLogin();
}

// tabBar 页面会被小程序缓存；每次从商品详情切回购物车都必须重新读取真实数据。
onShow(() => {
  syncTab(2);
  void bootstrap();
});

const items = computed(() => cart.value?.items || []);
function showCheckout() {
  void uni.navigateTo({ url: '/pages/checkout/index' });
}

const palette = usePalette();
</script>
<template>
  <view :style="palette" class="page">
    <text class="eyebrow">Shopping Bag</text>
    <view class="title">
      购物袋
      <text class="muted">({{ items.length }})</text>
    </view>
    <view v-if="isLoading" class="state-box">
      <view class="spinner"></view>
      <text class="state-text">加载中...</text>
    </view>

    <view v-else-if="errorMessage" class="state-box" @click="loadCart">
      {{ errorMessage }} · 点击重试
    </view>
    <view v-else-if="!items.length" class="state-box">
      <AppIcon name="shopping-bag-3-line" size="76rpx" color="var(--theme-primary)" />
      <text class="state-title">购物车还是空的</text>
      <text class="state-text">快去挑几件心仪的好物吧</text>
      <view class="state-btn" @click="goShopping">去逛逛</view>
    </view>

    <!-- 购物车列表 -->
    <view v-else class="cart-list">
      <view v-for="item in items" :key="item.id" class="cart-item">
        <view class="checkbox" :class="{ checked: item.selected }" @click="toggle(item)">
          <text v-if="item.selected"><AppIcon name="check-line" size="26rpx" /></text>
        </view>

        <view class="item-cover" @click="goDetail(item.productId)">
          <image
            v-if="!failedImages[item.id] && (item.imageUrl || demoImage(item.productId))"
            lazy-load webp
            class="item-img"
            :src="item.imageUrl || demoImage(item.productId)"
            mode="aspectFill"
            @error="failedImages[item.id] = true"
          />
          <view v-else class="img-placeholder">{{ item.productName[0] }}</view>
        </view>

        <view class="item-body">
          <view class="item-top">
            <text class="item-name font-serif-display" @click="goDetail(item.productId)">
              {{ item.productName }}
            </text>
            <text class="delete-btn" @click="remove(item)">
              <AppIcon name="delete-bin-line" size="32rpx" />
            </text>
          </view>
          <text v-if="itemSubtitle(item)" class="item-spec">{{ itemSubtitle(item) }}</text>
          <view v-if="item.availability !== 'available'" class="muted">暂不可购买</view>
          <view v-if="item.priceChanged" class="muted">价格已更新</view>
          <view class="item-bottom">
            <text class="item-price">{{ formatCurrency(item.unitPrice) }}</text>
            <text class="muted">× {{ item.quantity }}</text>
          </view>
        </view>
      </view>

      <view class="list-end">
        —
        <text @click="showCheckout">查看结算说明</text>
        —
      </view>
    </view>

    <!-- 底部结算栏（非 tab 导航） -->
    <view v-if="!errorMessage && !isLoading && items.length" class="checkout-bar">
      <view class="checkout-all" @click="toggleAll">
        <view class="checkbox" :class="{ checked: allSelected }">
          <text v-if="allSelected"><AppIcon name="check-line" size="26rpx" /></text>
        </view>
        <text class="checkout-all-text">全选</text>
      </view>
      <view class="checkout-total">
        <text class="total-label">合计：</text>
        <text class="price">{{ totalText }}</text>
      </view>
      <view class="checkout-btn" @click="checkout">
        联系购买({{ cart?.summary.selectedCount }})
      </view>
    </view>
    <view v-if="contactResult" class="contact-mask" @click="closeContact">
      <view class="contact-sheet" @click.stop>
        <text class="contact-kicker">OFFICIAL CONTACT</text>
        <text class="contact-title">店铺官方微信</text>
        <text class="risk">{{ contactResult.riskNotice }}</text>
        <image
          v-if="!qrFailed" webp class="qr"
          :src="contactResult.contact.qrImageUrl"
          mode="aspectFit"
          @error="qrFailed = true"
          @click="previewQr"
        />
        <text v-else>二维码加载失败，请复制微信号</text>
        <text class="wechat-id">{{ contactResult.contact.wechatId }}</text>
        <text class="contact-summary">{{ contactResult.consultationSummary }}</text>
        <button class="copy" @click="copyWechat">复制微信号</button>
        <button class="close" @click="closeContact">稍后联系</button>
      </view>
    </view>
  </view>
</template>

<style scoped>
.cart-item,
.checkout-all {
  display: flex;
  align-items: center;
  gap: 20rpx;
}
.cart-item {
  padding: 40rpx 0;
  border-top: 1rpx solid var(--line);
}
.checkbox {
  width: 36rpx;
  height: 36rpx;
  border: 1rpx solid var(--muted);
  display: flex;
  align-items: center;
  justify-content: center;
}
.checked {
  background: var(--theme-text);
  color: var(--theme-surface);
}
.item-cover {
  background: var(--theme-surface);
  width: 164rpx;
  height: 218rpx;
}
.item-body {
  flex: 1;
  min-width: 0;
}
.item-name {
  font-size: 32rpx;
  overflow-wrap: anywhere;
}
.item-bottom {
  margin-top: 36rpx;
  flex-wrap: wrap;
}
.list-end {
  text-align: center;
  color: var(--muted);
  font-size: 22rpx;
  padding: 48rpx;
}
.checkout-total {
  flex: 1;
  text-align: right;
}
.total-label,
.checkout-all-text {
  font-size: 24rpx;
}

.page {
  padding-bottom: 220rpx;
}

.page {
  padding-bottom: calc(420rpx + env(safe-area-inset-bottom));
}
.checkout-bar {
  bottom: calc(176rpx + env(safe-area-inset-bottom));
  padding: 20rpx;
  flex-wrap: wrap;
}
.checkout-btn {
  padding: 22rpx;
  letter-spacing: 1rpx;
}
.contact-mask {
  position: fixed;
  inset: 0;
  z-index: 20;
  background: rgba(0, 0, 0, 0.4);
  display: flex;
  align-items: center;
  justify-content: center;
}
.contact-sheet {
  width: 86%;
  background: var(--theme-background);
  display: flex;
  flex-direction: column;
  gap: 18rpx;
  padding: 32rpx;
  text-align: center;
  max-height: 68vh;
  overflow: auto;
}
.contact-kicker,
.risk {
  font-size: 24rpx;
  color: var(--muted);
}
.qr {
  background: var(--theme-surface);
  width: 280rpx;
  height: 280rpx;
  flex-shrink: 0;
  margin: auto;
}
.copy,
.close {
  width: 100%;
  font-size: 26rpx;
}
.copy {
  background: var(--theme-text);
  color: var(--theme-surface);
}
</style>
