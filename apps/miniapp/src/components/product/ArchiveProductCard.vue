<!-- L'ARCHIVE 首页双列商品卡：成色角标 + 收藏 + 品牌行 + 名称 + 价格 + 加购圆钮。 -->
<script setup lang="ts">
import type { PublicProductResponse } from '@saas/contracts';
import { computed } from 'vue';

import {
  formatCurrencyCompact,
  getLowestPrice,
  getPrimaryImage,
  productBadgeText,
  productBrandLine,
} from '../../utils/product-view';

interface Props {
  product: PublicProductResponse;
}
const props = defineProps<Props>();
interface Emits {
  (event: 'open'): void;
  (event: 'favorite'): void;
  (event: 'add'): void;
}
const emit = defineEmits<Emits>();

const imageUrl = computed(() => getPrimaryImage(props.product));
const badgeText = computed(() => productBadgeText(props.product));
const brandLine = computed(() => productBrandLine(props.product));
const priceText = computed(() => priceTextOf(props.product));
const purchasable = computed(() => props.product.availableStockQty > 0);

function handleAdd(): void {
  if (!purchasable.value) {
    void uni.showToast({ title: '该藏品当前无可售库存', icon: 'none' });
    return;
  }
  emit('add');
}

/** 最低规格价；无规格时不展示价格。 */
function priceTextOf(product: PublicProductResponse): string {
  const price = getLowestPrice(product);
  return price ? formatCurrencyCompact(price) : '价格待询';
}
</script>

<template>
  <view class="card" hover-class="card--pressed" @click="emit('open')">
    <view class="card-media">
      <image v-if="imageUrl" class="card-image" :src="imageUrl" mode="aspectFill" lazy-load />
      <view v-else class="card-image card-image--empty">
        <text class="card-image-mark">L</text>
      </view>
      <text class="card-badge">{{ badgeText }}</text>
      <text v-if="!purchasable" class="card-stock-state">已售罄</text>
      <view class="card-favorite" @click.stop="emit('favorite')">
        <image
          class="card-favorite-icon"
          src="/static/archive/icons/favorite.png"
          mode="aspectFit"
        />
      </view>
    </view>
    <view class="card-body">
      <view class="card-heading">
        <text class="card-brand">{{ brandLine }}</text>
        <text class="card-name">{{ product.name }}</text>
      </view>
      <view class="card-footer">
        <text class="card-price">{{ priceText }}</text>
        <view
          class="card-add"
          :class="{ 'card-add--disabled': !purchasable }"
          @click.stop="handleAdd"
        >
          <image
            class="card-add-icon"
            src="/static/archive/icons/shopping-bag.png"
            mode="aspectFit"
          />
        </view>
      </view>
    </view>
  </view>
</template>

<style scoped lang="scss">
@use '../../styles/tokens.scss' as *;
.card {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  /* 设计稿 Tailwind 覆盖了 borderRadius.lg = 0.25rem = 4px → 8rpx */
  border-radius: 8rpx;
  background: var(--archive-surface-container-low);
}
.card--pressed {
  opacity: 0.88;
}
.card-media {
  position: relative;
  width: 100%;
  /* 1:1 方图；aspect-ratio 在小程序端支持不稳，用 padding 撑高 */
  padding-bottom: 100%;
  overflow: hidden;
  background: var(--archive-surface-container-high);
}
.card-image {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
}
.card-image--empty {
  display: flex;
  align-items: center;
  justify-content: center;
}
.card-image-mark {
  color: var(--archive-secondary);
  font-family: $font-display;
  font-size: 60rpx;
}
.card-badge {
  position: absolute;
  top: 16rpx;
  left: 16rpx;
  padding: 4rpx 12rpx;
  border-radius: 4rpx;
  color: var(--archive-primary);
  background: var(--archive-glass-strong);
  font-size: 18rpx;
  letter-spacing: 1rpx;
}
.card-stock-state {
  position: absolute;
  bottom: 16rpx;
  left: 16rpx;
  padding: 4rpx 12rpx;
  border-radius: 4rpx;
  color: var(--archive-on-surface-variant);
  background: var(--archive-glass-strong);
  font-size: 18rpx;
}
.card-favorite {
  position: absolute;
  top: 16rpx;
  right: 16rpx;
  display: flex;
  width: 56rpx;
  height: 56rpx;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: var(--archive-glass-soft);
}
.card-favorite-icon {
  width: 30rpx;
  height: 30rpx;
}
.card-body {
  display: flex;
  flex: 1;
  flex-direction: column;
  justify-content: space-between;
  gap: 8rpx;
  padding: 16rpx;
}
.card-heading {
  display: flex;
  flex-direction: column;
}
.card-brand {
  display: block;
  overflow: hidden;
  color: var(--archive-secondary);
  font-size: 20rpx;
  letter-spacing: 1rpx;
  text-overflow: ellipsis;
  text-transform: uppercase;
  white-space: nowrap;
}
.card-name {
  display: block;
  margin-top: 4rpx;
  overflow: hidden;
  color: var(--archive-on-surface);
  font-size: 26rpx;
  font-weight: 500;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 4rpx;
}
.card-price {
  color: var(--archive-primary);
  font-family: $font-display;
  font-size: 34rpx;
}
.card-add {
  display: flex;
  width: 64rpx;
  height: 64rpx;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: var(--archive-surface-container-highest);
}
.card-add-icon {
  width: 36rpx;
  height: 36rpx;
}
.card-add--disabled {
  opacity: 0.45;
}
</style>
