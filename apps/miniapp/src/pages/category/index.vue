<!-- 消费者分类页：对齐设计稿 5 tab 中的"分类"入口。当前复用 /commerce/public/products 拉取当前租户在售藏品，后续按 categoryId 筛选属于后端契约字段补齐后的任务。 -->
<script setup lang="ts">
import { onLoad, onPullDownRefresh } from '@dcloudio/uni-app';
import type { PublicProductResponse } from '@saas/contracts';
import { computed, ref, shallowRef } from 'vue';

import { listActiveProducts } from '../../api/modules/product.api';
import HomeProductCard from '../../components/product/HomeProductCard.vue';
import { useAppTheme } from '../../composables/use-app-theme';
import { useSafeArea } from '../../composables/use-safe-area';

const PAGE_SIZE = 20;
const { themeClass } = useAppTheme();
const { statusBarHeight } = useSafeArea();

const products = shallowRef<PublicProductResponse[]>([]);
const isLoading = ref(false);
const errorMessage = ref<string | null>(null);

const categorySections = computed(() => {
  const list = products.value;
  return [
    { key: 'rings', title: '经典戒指 · SIGNATURE RINGS', items: list.slice(0, 4) },
    { key: 'jewels', title: '耀眼宝石 · FINEST JEWELS', items: list.slice(4, 8) },
    { key: 'timepieces', title: '腕表臻品 · TIMEPIECES', items: list.slice(8, 12) },
  ].filter((section) => section.items.length > 0);
});

async function loadProducts(): Promise<void> {
  if (isLoading.value) return;
  isLoading.value = true;
  errorMessage.value = null;
  try {
    const page = await listActiveProducts({ pageSize: PAGE_SIZE });
    products.value = page.list;
  } catch (error: unknown) {
    errorMessage.value = error instanceof Error ? error.message : '加载分类藏品失败，请稍后重试';
  } finally {
    isLoading.value = false;
  }
}

function handleOpenProduct(product: PublicProductResponse): void {
  void uni.navigateTo({ url: `/pages/product/detail?id=${encodeURIComponent(product.id)}` });
}

function handleRetry(): void {
  void loadProducts();
}

onLoad(() => void loadProducts());
onPullDownRefresh(async () => {
  await loadProducts();
  uni.stopPullDownRefresh();
});
</script>

<template>
  <view class="page" :class="themeClass">
    <view class="status-bar" :style="{ height: `${statusBarHeight}px` }" />
    <view class="category-header">
      <text class="header-title">分类 · CATEGORIES</text>
      <text class="header-sub">按系列挑选你心仪的私享藏品</text>
    </view>

    <view v-if="isLoading" class="state-panel">
      <text>正在整理分类藏品…</text>
    </view>
    <view v-else-if="errorMessage" class="state-panel">
      <text>{{ errorMessage }}</text>
      <text class="retry-action" @click="handleRetry">重新加载</text>
    </view>
    <view v-else-if="!products.length" class="state-panel">
      <text>暂无分类藏品，敬请期待</text>
    </view>

    <template v-else>
      <view v-for="section in categorySections" :key="section.key" class="section-block">
        <view class="block-head">
          <text class="block-title">{{ section.title }}</text>
        </view>
        <view class="product-grid">
          <HomeProductCard
            v-for="product in section.items"
            :key="product.id"
            :product="product"
            @click="handleOpenProduct(product)"
          />
        </view>
      </view>
    </template>
  </view>
</template>

<style scoped lang="scss">
@use '../../styles/tokens.scss' as *;
.page {
  min-height: 100vh;
  padding: 0 0 calc(72rpx + env(safe-area-inset-bottom));
  color: var(--theme-text);
  background: var(--theme-bg);
}
.status-bar {
  width: 100%;
}
.category-header {
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  gap: 8rpx;
  height: 88rpx;
  padding: 0 32rpx 24rpx;
}
.header-title {
  color: var(--theme-text);
  font-family: $font-display;
  font-size: 32rpx;
  font-weight: 700;
  letter-spacing: 4rpx;
}
.header-sub {
  color: var(--theme-text-secondary);
  font-size: 22rpx;
}
.section-block {
  padding: 0 32rpx 40rpx;
}
.block-head {
  margin-bottom: 24rpx;
}
.block-title {
  color: var(--theme-accent);
  font-family: $font-display;
  font-size: 26rpx;
  font-weight: 700;
  letter-spacing: 2rpx;
}
.product-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 24rpx;
}
.state-panel {
  display: flex;
  min-height: 320rpx;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 20rpx;
  color: var(--theme-text-secondary);
  font-size: 26rpx;
}
.retry-action {
  color: var(--theme-accent);
  font-weight: 600;
}
</style>
