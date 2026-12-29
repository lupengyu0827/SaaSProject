<!-- L'ARCHIVE 选物页：按 Stitch「选物品类与商品选购」移动稿还原。 -->
<script setup lang="ts">
import { onLoad, onPullDownRefresh } from '@dcloudio/uni-app';
import type { PublicProductResponse } from '@saas/contracts';
import { computed, ref, shallowRef } from 'vue';
import { listActiveProducts } from '../../api/modules/product.api';
import { addPublicProductToCart } from '../../api/modules/cart.api';
import { useAppTheme } from '../../composables/use-app-theme';
import { useSafeArea } from '../../composables/use-safe-area';
import {
  formatCurrencyCompact,
  getLowestPrice,
  getPrimaryImage,
  productBrandLine,
  productConditionLabel,
  productYearChip,
} from '../../utils/product-view';

const { themeClass } = useAppTheme();
const { statusBarHeight, capsuleWidth, capsuleRightGap } = useSafeArea();
const products = shallowRef<PublicProductResponse[]>([]);
const isLoading = ref(false);
const errorMessage = ref<string | null>(null);
const keyword = ref('');
const activeCategory = ref('全部');
const stockOnly = ref(false);
const priceAscending = ref<boolean | null>(null);
const categories = ['全部', '手袋', '腕表', '配饰'] as const;
const rightInset = computed(() => capsuleWidth + capsuleRightGap + 8);
const visibleProducts = computed(() => {
  const term = keyword.value.trim().toLowerCase();
  const categoryTerms: Record<string, string[]> = {
    手袋: ['包', 'bag', 'birkin', 'kelly', 'flap'],
    腕表: ['表', 'watch', 'rolex', 'tank', 'datejust'],
    配饰: ['配饰', '珠宝', '首饰', 'jewel', 'pouch'],
  };
  const filtered = products.value.filter((product) => {
    const searchable = `${product.name} ${productBrandLine(product)} ${product.code}`.toLowerCase();
    const categoryMatch =
      activeCategory.value === '全部' ||
      (categoryTerms[activeCategory.value] ?? []).some((value) => searchable.includes(value));
    return (
      categoryMatch &&
      (!stockOnly.value || product.availableStockQty > 0) &&
      (!term || searchable.includes(term))
    );
  });
  if (priceAscending.value === null) return filtered;
  return [...filtered].sort((left, right) => {
    const result = Number(left.minimumPrice) - Number(right.minimumPrice);
    return priceAscending.value ? result : -result;
  });
});
async function loadProducts(): Promise<void> {
  if (isLoading.value) return;
  isLoading.value = true;
  errorMessage.value = null;
  try {
    products.value = (await listActiveProducts({ pageSize: 30 })).list;
  } catch (error: unknown) {
    errorMessage.value = error instanceof Error ? error.message : '加载选物失败，请稍后重试';
  } finally {
    isLoading.value = false;
  }
}
function openProduct(product: PublicProductResponse): void {
  void uni.navigateTo({ url: `/pages/product/detail?id=${encodeURIComponent(product.id)}` });
}
function openCart(): void {
  void uni.switchTab({ url: '/pages/cart/index' });
}
function unavailable(label: string): void {
  void uni.showToast({ title: `${label}待接入`, icon: 'none' });
}
async function handleAdd(product: PublicProductResponse): Promise<void> {
  if (product.availableStockQty <= 0) {
    void uni.showToast({ title: '该藏品当前无可售库存', icon: 'none' });
    return;
  }
  try {
    await addPublicProductToCart(product);
    void uni.showToast({ title: '已加入购物车', icon: 'success' });
  } catch (error: unknown) {
    void uni.showToast({ title: error instanceof Error ? error.message : '加购失败，请重试', icon: 'none' });
  }
}
function togglePriceSort(): void {
  priceAscending.value = priceAscending.value === null ? true : !priceAscending.value;
}
function price(product: PublicProductResponse): string {
  const value = getLowestPrice(product);
  return value ? formatCurrencyCompact(value) : '价格待询';
}
onLoad(() => void loadProducts());
onPullDownRefresh(async () => {
  await loadProducts();
  uni.stopPullDownRefresh();
});
</script>

<template>
  <view class="page" :class="themeClass">
    <view class="status" :style="{ height: `${statusBarHeight}px` }" />
    <view class="search-row" :style="{ paddingRight: `${rightInset}px` }">
      <view class="search-box">
        <image class="search-icon" src="/static/archive/icons/search.png" mode="aspectFit" />
        <input
          v-model="keyword"
          class="search-input"
          placeholder="搜索品牌、型号或年份..."
          placeholder-class="placeholder"
          confirm-type="search"
        />
      </view>
      <view class="cart-button" @click="openCart">
        <image src="/static/archive/icons/shopping-bag.png" mode="aspectFit" />
      </view>
    </view>
    <scroll-view class="category-tabs" scroll-x :show-scrollbar="false">
      <view class="tab-row">
        <view
          v-for="item in categories"
          :key="item"
          class="category-tab"
          :class="{ active: activeCategory === item }"
          @click="activeCategory = item"
        >
          {{ item }}
        </view>
      </view>
    </scroll-view>
    <view class="filter-row">
      <view class="filter" @click="unavailable('品牌筛选')">
        品牌
        <text>⌄</text>
      </view>
      <view class="filter" @click="unavailable('成色筛选')">
        成色
        <text>⌄</text>
      </view>
      <view class="filter" :class="{ selected: priceAscending !== null }" @click="togglePriceSort">
        价格{{ priceAscending === null ? '排序' : priceAscending ? '升序' : '降序' }}
        <text>⇅</text>
      </view>
      <view class="filter stock" :class="{ selected: stockOnly }" @click="stockOnly = !stockOnly">
        现货直发
      </view>
    </view>
    <view v-if="isLoading || errorMessage || !visibleProducts.length" class="state">
      <text>{{ isLoading ? '正在整理在库藏品…' : (errorMessage ?? '暂无符合条件的藏品') }}</text>
      <text v-if="errorMessage" class="retry" @click="loadProducts">重新加载</text>
    </view>
    <view v-else class="grid">
      <view
        v-for="product in visibleProducts"
        :key="product.id"
        class="product"
        hover-class="pressed"
        @click="openProduct(product)"
      >
        <view class="media">
          <image
            v-if="getPrimaryImage(product)"
            class="photo"
            :src="getPrimaryImage(product) ?? ''"
            mode="aspectFill"
            lazy-load
          />
          <view v-else class="photo empty">L</view>
          <text v-if="productYearChip(product)" class="year">{{ productYearChip(product) }}</text>
          <view class="favorite" @click.stop="unavailable('收藏功能')">♡</view>
        </view>
        <view class="copy">
          <text class="brand">{{ productBrandLine(product) }}</text>
          <text class="name">{{ product.name }}</text>
          <text class="rank">{{ productConditionLabel(product) }}</text>
          <view class="price-row">
            <view>
              <text class="price">{{ price(product) }}</text>
              <text
                class="stock-label"
                :class="{ 'stock-label--empty': product.availableStockQty <= 0 }"
              >
                {{ product.availableStockQty > 0 ? '现货' : '已售罄' }}
              </text>
            </view>
            <view
              class="add"
              :class="{ 'add--disabled': product.availableStockQty <= 0 }"
              @click.stop="handleAdd(product)"
            >
              {{ product.availableStockQty > 0 ? '＋' : '—' }}
              <text>{{ product.availableStockQty > 0 ? '加购' : '不可购' }}</text>
            </view>
          </view>
        </view>
      </view>
    </view>
  </view>
</template>

<style scoped lang="scss">
@use '../../styles/tokens.scss' as *;
.page {
  min-height: 100vh;
  padding-bottom: calc(120rpx + env(safe-area-inset-bottom));
  color: var(--archive-on-surface);
  background: var(--archive-surface);
}
.status {
  width: 100%;
}
.search-row {
  display: flex;
  align-items: center;
  gap: 16rpx;
  min-height: 104rpx;
  padding-left: 40rpx;
  box-sizing: border-box;
}
.search-box {
  display: flex;
  flex: 1;
  min-width: 0;
  height: 72rpx;
  align-items: center;
  padding: 0 24rpx;
  border: 1rpx solid var(--archive-outline-variant);
  border-radius: 8rpx;
  background: var(--archive-surface-container-lowest);
}
.search-icon {
  width: 30rpx;
  height: 30rpx;
  margin-right: 16rpx;
}
.search-input {
  flex: 1;
  min-width: 0;
  height: 72rpx;
  color: var(--archive-on-surface);
  font-size: 24rpx;
}
.placeholder {
  color: var(--archive-on-surface-variant);
}
.cart-button {
  display: flex;
  width: 72rpx;
  height: 72rpx;
  flex: none;
  align-items: center;
  justify-content: center;
}
.cart-button image {
  width: 38rpx;
  height: 38rpx;
}
.category-tabs {
  width: 100%;
  white-space: nowrap;
  border-bottom: 1rpx solid var(--archive-outline-variant);
}
.tab-row {
  display: inline-flex;
  padding: 0 40rpx;
}
.category-tab {
  min-width: 112rpx;
  padding: 24rpx 8rpx 20rpx;
  border-bottom: 4rpx solid transparent;
  color: var(--archive-on-surface-variant);
  font-size: 24rpx;
  text-align: center;
}
.category-tab.active {
  border-color: var(--archive-primary);
  color: var(--archive-primary);
  font-weight: 700;
}
.filter-row {
  display: flex;
  gap: 12rpx;
  padding: 24rpx 40rpx;
  overflow: hidden;
}
.filter {
  display: flex;
  height: 56rpx;
  flex: 0 0 auto;
  align-items: center;
  gap: 8rpx;
  padding: 0 18rpx;
  border: 1rpx solid var(--archive-outline-variant);
  border-radius: 6rpx;
  color: var(--archive-on-surface);
  background: var(--archive-surface-container-lowest);
  font-size: 21rpx;
}
.filter.stock {
  margin-left: auto;
}
.filter.selected {
  color: var(--archive-on-primary);
  background: var(--archive-primary);
}
.grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 24rpx 20rpx;
  padding: 0 40rpx 32rpx;
}
.product {
  overflow: hidden;
  background: var(--archive-surface-container-lowest);
}
.pressed {
  opacity: 0.82;
}
.media {
  position: relative;
  width: 100%;
  padding-bottom: 118%;
  overflow: hidden;
  background: var(--archive-surface-container-high);
}
.photo {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.empty {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--archive-secondary);
  font-family: $font-display;
  font-size: 72rpx;
}
.year {
  position: absolute;
  top: 12rpx;
  left: 12rpx;
  padding: 5rpx 10rpx;
  color: var(--archive-primary);
  background: var(--archive-glass-strong);
  font-size: 18rpx;
}
.favorite {
  position: absolute;
  top: 10rpx;
  right: 10rpx;
  display: flex;
  width: 52rpx;
  height: 52rpx;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: var(--archive-glass);
  font-size: 34rpx;
}
.copy {
  display: flex;
  flex-direction: column;
  padding: 18rpx 16rpx 16rpx;
}
.brand {
  color: var(--archive-secondary);
  font-size: 18rpx;
  letter-spacing: 2rpx;
}
.name {
  margin-top: 6rpx;
  overflow: hidden;
  color: var(--archive-on-surface);
  font-family: $font-display;
  font-size: 25rpx;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.rank {
  margin-top: 10rpx;
  color: var(--archive-on-surface-variant);
  font-size: 19rpx;
}
.price-row {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  margin-top: 12rpx;
}
.price {
  display: block;
  font-family: $font-display;
  font-size: 28rpx;
  font-weight: 600;
}
.stock-label {
  display: block;
  margin-top: 2rpx;
  color: var(--archive-secondary);
  font-size: 17rpx;
}
.stock-label--empty {
  color: var(--archive-on-surface-variant);
}
.add {
  display: flex;
  height: 48rpx;
  align-items: center;
  gap: 4rpx;
  padding: 0 12rpx;
  color: var(--archive-on-primary);
  background: var(--archive-primary);
  font-size: 26rpx;
}
.add text {
  font-size: 18rpx;
}
.add--disabled {
  color: var(--archive-on-surface-variant);
  background: var(--archive-surface-container-high);
}
.state {
  display: flex;
  min-height: 420rpx;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 24rpx;
  color: var(--archive-on-surface-variant);
  font-size: 24rpx;
}
.retry {
  color: var(--archive-secondary);
}
</style>
