<!-- L'ARCHIVE「今日重器推荐」大卡：方图 + 成色/年份角标 + 档案信息 + 双按钮操作区。 -->
<script setup lang="ts">
import type { PublicProductResponse } from '@saas/contracts';
import { computed } from 'vue';

import {
  formatCurrencyCompact,
  getLowestPrice,
  getPrimaryImage,
  hasAuthenticityRecord,
  officialGuidePriceText,
  productBrandLine,
  productConditionLabel,
  productYearChip,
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
const conditionChip = computed(() => productConditionLabel(props.product));
const yearChip = computed(() => productYearChip(props.product));
const brandLine = computed(() => productBrandLine(props.product));
const showAuthenticity = computed(() => hasAuthenticityRecord(props.product));
const guidePriceText = computed(() => officialGuidePriceText(props.product));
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
  <view class="featured" hover-class="featured--pressed" @click="emit('open')">
    <view class="featured-media">
      <image v-if="imageUrl" class="featured-image" :src="imageUrl" mode="aspectFill" lazy-load />
      <view v-else class="featured-image featured-image--empty">
        <text class="featured-image-mark">L</text>
      </view>
      <view class="featured-chips">
        <text class="chip chip--primary">{{ conditionChip }}</text>
        <text v-if="yearChip" class="chip chip--muted">{{ yearChip }}</text>
      </view>
      <view class="featured-favorite" @click.stop="emit('favorite')">
        <image
          class="featured-favorite-icon"
          src="/static/archive/icons/favorite.png"
          mode="aspectFit"
        />
      </view>
    </view>

    <view class="featured-body">
      <view class="featured-heading">
        <view class="featured-meta">
          <text class="featured-brand">{{ brandLine }}</text>
          <text v-if="showAuthenticity" class="featured-authenticity">一物一码认证</text>
        </view>
        <text class="featured-name">{{ product.name }}</text>
        <text v-if="product.description" class="featured-desc">{{ product.description }}</text>
      </view>

      <view class="featured-price-row">
        <text class="featured-price">{{ priceText }}</text>
        <text v-if="guidePriceText" class="featured-guide-price">{{ guidePriceText }}</text>
      </view>

      <view class="featured-actions">
        <view
          class="featured-buy"
          :class="{ 'featured-buy--disabled': !purchasable }"
          @click.stop="emit('open')"
        >
          <image
            class="featured-buy-icon"
            src="/static/archive/icons/verified.png"
            mode="aspectFit"
          />
          <text class="featured-buy-text">
            {{ purchasable ? '立即购买 · 孤品拍下立发' : '当前已售罄 · 查看藏品档案' }}
          </text>
        </view>
        <view
          class="featured-cart"
          :class="{ 'featured-cart--disabled': !purchasable }"
          @click.stop="handleAdd"
        >
          <image
            class="featured-cart-icon"
            src="/static/archive/icons/keyboard-double-arrow-left.png"
            mode="aspectFit"
          />
        </view>
      </view>
    </view>
  </view>
</template>

<style scoped lang="scss">
@use '../../styles/tokens.scss' as *;
.featured {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: 8rpx; /* 设计令牌 rounded-lg = 4px */
  background: var(--archive-surface-container-low);
  box-shadow: 0 2rpx 6rpx rgba(17, 17, 17, 0.04);
}
.featured--pressed {
  opacity: 0.92;
}
.featured-media {
  position: relative;
  width: 100%;
  /* 1:1 方图 */
  padding-bottom: 100%;
  overflow: hidden;
  background: var(--archive-surface-container-high);
}
.featured-image {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
}
.featured-image--empty {
  display: flex;
  align-items: center;
  justify-content: center;
}
.featured-image-mark {
  color: var(--archive-secondary);
  font-family: $font-display;
  font-size: 96rpx;
}
.featured-chips {
  position: absolute;
  top: 24rpx;
  left: 24rpx;
  display: flex;
  flex-wrap: wrap;
  gap: 8rpx;
}
.chip {
  padding: 4rpx 16rpx;
  border-radius: 4rpx;
  background: var(--archive-glass-strong);
  font-size: 20rpx;
}
.chip--primary {
  color: var(--archive-primary);
}
.chip--muted {
  color: var(--archive-on-surface-variant);
}
.featured-favorite {
  position: absolute;
  top: 24rpx;
  right: 24rpx;
  display: flex;
  width: 64rpx;
  height: 64rpx;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: var(--archive-glass);
}
.featured-favorite-icon {
  width: 36rpx;
  height: 36rpx;
}
.featured-body {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
  padding: 32rpx;
}
.featured-heading {
  display: flex;
  flex-direction: column;
}
.featured-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.featured-brand {
  overflow: hidden;
  color: var(--archive-secondary);
  font-size: 22rpx;
  letter-spacing: 2rpx;
  text-overflow: ellipsis;
  text-transform: uppercase;
  white-space: nowrap;
}
.featured-authenticity {
  flex: 0 0 auto;
  margin-left: 16rpx;
  color: var(--archive-on-surface-variant);
  font-size: 20rpx;
}
.featured-name {
  display: block;
  margin-top: 4rpx;
  color: var(--archive-on-surface);
  font-family: $font-display;
  font-size: 34rpx;
  font-weight: 500;
}
.featured-desc {
  display: block;
  margin-top: 8rpx;
  color: var(--archive-on-surface-variant);
  font-size: 24rpx;
  line-height: 1.6;
}
.featured-price-row {
  display: flex;
  align-items: baseline;
  gap: 8rpx;
  padding-top: 8rpx;
}
.featured-price {
  color: var(--archive-primary);
  font-family: $font-display;
  font-size: 48rpx;
  font-weight: 500;
}
.featured-guide-price {
  color: var(--archive-on-surface-variant);
  font-size: 20rpx;
  text-decoration: line-through;
}
.featured-actions {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 8rpx;
  padding-top: 8rpx;
}
.featured-buy {
  display: flex;
  height: 96rpx;
  grid-column: span 4 / span 4;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  border-radius: 8rpx; /* 设计令牌 rounded-lg = 4px */
  background: var(--archive-primary);
}
.featured-buy-icon {
  width: 40rpx;
  height: 40rpx;
}
.featured-buy-text {
  color: var(--archive-on-primary);
  font-size: 26rpx;
  font-weight: 600;
  letter-spacing: 1rpx;
}
.featured-buy--disabled,
.featured-cart--disabled {
  opacity: 0.55;
}
.featured-cart {
  display: flex;
  height: 96rpx;
  grid-column: span 1 / span 1;
  align-items: center;
  justify-content: center;
  border-radius: 8rpx; /* 设计令牌 rounded-lg = 4px */
  background: var(--archive-surface-container-high);
}
.featured-cart-icon {
  width: 44rpx;
  height: 44rpx;
}
</style>
