<script setup lang="ts">
import { onShareAppMessage } from '@dcloudio/uni-app';
import { useStorefront } from '../../composables/use-storefront';
import { shareStore, label } from '../../composables/use-storefront';
import StoreGroups from '../../components/StoreGroups.vue';
import { wallet } from '../../api/modules/store.api';
import { requireLogin } from '../../composables/use-auth';
const config = useStorefront();
onShareAppMessage(() => shareStore(config));
async function claim(id: string) {
  if (!(await requireLogin())) return;
  try {
    const offers = await wallet(id);
    void uni.showToast({
      title: offers.some((o) => o.id === id) ? '已领取，可在购物车使用' : '此券已使用',
      icon: 'none',
    });
  } catch (e) {
    void uni.showToast({ title: e instanceof Error ? e.message : '领券失败', icon: 'none' });
  }
}
import { syncTab } from '../../utils/tab-bar';
import AppIcon from '../../components/AppIcon.vue';
import { usePalette } from '../../theme';
import { computed } from 'vue';
import { getCurrentStoreCode } from '../../config/runtime';
import { onLoad, onShow } from '@dcloudio/uni-app';
import { formatCurrency } from '../../utils/product-view';

import { ref } from 'vue';
import { onPullDownRefresh } from '@dcloudio/uni-app';
import {
  useCatalog,
  useCategories,
  pendingCategory,
  goDetail,
  openSearch,
  useStoreName,
} from '../../utils/catalog';
import { useSafeArea } from '../../composables/use-safe-area';
const { products, load, loading, error, hasMore, more } = useCatalog(undefined, 10);
const statusBar = useSafeArea().statusBarHeight + 8;
const brand = useStoreName();
const failedCover = ref(false);
const cover = computed(
  () =>
    (failedCover.value
      ? ''
      : config.value?.banner || products.value.find((item) => item.imageUrl)?.imageUrl) ||
    '/static/demo/hero.jpg',
);
const { categories, refreshCategories, failed } = useCategories();
const sections = computed(() => {
  const first = products.value.slice(0, 4);
  return products.value.length > 10 ? [first, products.value.slice(10)] : [first];
});
const arrivals = computed(() => products.value.slice(0, 10));
function openCategory(id: string) {
  pendingCategory.value = id;
  void uni.switchTab({ url: '/pages/category/index' });
}
function collection() {
  void uni.navigateTo({ url: '/pages/collection/index' });
}
async function refresh() {
  failedCover.value = false;
  const code = getCurrentStoreCode();
  await Promise.all([load(), refreshCategories()]);
  if (code !== getCurrentStoreCode()) await refreshCategories();
}
let firstShow = true;
onLoad(() => {
  void refresh();
});
onShow(() => {
  syncTab(0);
  if (firstShow) {
    firstShow = false;
    return;
  }
  void refresh();
});
onPullDownRefresh(async () => {
  await refresh();
  uni.stopPullDownRefresh();
});

const palette = usePalette();
</script>
<template>
  <view :style="palette" class="home">
    <view class="hero">
      <image class="cover" webp :src="cover" mode="aspectFill" @error="failedCover = true" />
      <view class="veil" />
      <view class="mast row" :style="{ paddingTop: statusBar + 'px' }">
        <text class="font-serif-display">{{ brand }}</text>
        <view class="search" @click="openSearch"><AppIcon name="search-line" /></view>
      </view>
      <view class="headline">
        <text class="eyebrow">New Collection</text>
        <view class="font-serif-display hero-title">静谧之境</view>
        <view class="explore" @click="openCategory('')">
          探索系列
          <AppIcon name="arrow-right-line" size="32rpx" />
        </view>
      </view>
    </view>
    <view class="edition">
      <view v-if="config?.announcement" class="tab">{{ config.announcement }}</view>
      <view v-for="o in config?.offers" :key="o.id" class="row heading" @click="claim(o.id)">
        {{ label(o) }}
        <text>领券 ›</text>
      </view>
      <StoreGroups v-if="config?.groups.length" :groups="config.groups" />
      <scroll-view enhanced :show-scrollbar="false" scroll-x class="tabs">
        <text class="tab active" @click="openCategory('')">新品上市</text>
        <text v-if="failed" class="tab" @click="refreshCategories">重试分类</text>
        <text v-for="item in categories" :key="item.id" class="tab" @click="openCategory(item.id)">
          {{ item.name }}
        </text>
      </scroll-view>
      <view class="row heading">
        <view>
          <text class="eyebrow">The Weekly Edit</text>
          <text class="title">编辑精选</text>
        </view>
        <view @click="collection">
          <text class="muted">甄选专题</text>
          <AppIcon name="arrow-right-line" />
        </view>
      </view>
      <view v-if="!products.length" class="state-box" @click="refresh">
        {{ loading ? '加载中…' : error || '暂无在售商品' }} · 点击刷新
      </view>
      <template v-for="(section, sectionIndex) in sections" :key="sectionIndex">
        <view class="product-grid">
          <view
            v-for="item in section"
            :key="item.id"
            class="product-card"
            @click="goDetail(item.id)"
          >
            <view class="product-cover">
              <image
                v-if="item.imageUrl"
                class="product-img"
                :src="item.imageUrl"
                mode="aspectFill"
                webp
                @error="item.imageUrl = ''"
              />
              <view v-else class="img-placeholder">{{ item.name[0] }}</view>
            </view>
            <view class="product-name">{{ item.name }}</view>
            <text class="muted">{{ formatCurrency(item.minimumPrice) }}</text>
          </view>
        </view>
        <template v-if="sectionIndex === 0">
          <text class="eyebrow">Just Arrived</text>
          <text class="title">本季新作</text>
          <scroll-view enhanced :show-scrollbar="false" scroll-x class="arrivals">
            <view
              v-for="item in arrivals"
              :key="item.id"
              class="arrival"
              @click="goDetail(item.id)"
            >
              <view class="thumb">
                <image
                  v-if="item.imageUrl"
                  class="product-img"
                  :src="item.imageUrl"
                  mode="aspectFill"
                  lazy-load
                  webp
                  @error="item.imageUrl = ''"
                />
                <view v-else class="img-placeholder">{{ item.name[0] }}</view>
              </view>
              <view>
                {{ item.name }}
                <view class="muted">{{ formatCurrency(item.minimumPrice) }}</view>
              </view>
            </view>
          </scroll-view>
        </template>
      </template>
      <view v-if="products.length && (hasMore || error)" class="load-more" @click="more()">
        {{ loading ? '加载中…' : error ? '加载失败，点击重试' : '加载更多' }}
      </view>
    </view>
  </view>
</template>
<style scoped>
.home {
  color: var(--theme-text);
  background: var(--theme-background);
}
.hero {
  height: 44vh;
  min-height: 530rpx;
  position: relative;
  background: linear-gradient(
    135deg,
    var(--theme-brown),
    var(--theme-primary) 55%,
    var(--theme-taupe)
  );
  color: var(--theme-white);
}
.cover,
.veil {
  pointer-events: none;
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.veil {
  background: linear-gradient(rgba(26, 22, 20, 0.5), transparent 38%, rgba(26, 22, 20, 0.8));
}
.mast {
  position: relative;
  padding: 0 220rpx 0 48rpx;
  font-size: 38rpx;
}
.mast .font-serif-display {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.search {
  width: 72rpx;
  height: 72rpx;
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  border: 1rpx solid currentColor;
  box-sizing: border-box;
}
.headline {
  position: absolute;
  left: 52rpx;
  bottom: 100rpx;
}
.headline .eyebrow {
  color: var(--theme-cream);
}
.hero-title {
  font-size: 68rpx;
  letter-spacing: 14rpx;
  margin: 12rpx 0 36rpx;
}
.explore {
  display: inline-flex;
  align-items: center;
  gap: 36rpx;
  border: 2rpx solid currentColor;
  padding: 22rpx 52rpx;
  letter-spacing: 6rpx;
}
.edition {
  position: relative;
  margin-top: -80rpx;
  border-radius: 80rpx 80rpx 0 0;
  background: var(--theme-background);
  padding: 32rpx 44rpx 96rpx;
}
.state-box {
  padding: 24rpx 0;
}
.heading {
  margin: 28rpx 0;
}
.heading .title {
  margin-bottom: 0;
}
.product-grid {
  grid-template-columns: 55% 1fr;
  margin-bottom: 100rpx;
}
.product-card:nth-child(even) {
  margin-top: 36rpx;
}
.product-card:nth-child(odd) .product-cover {
  height: 510rpx;
}
.arrivals {
  white-space: nowrap;
}
.arrival {
  display: inline-flex;
  align-items: center;
  gap: 24rpx;
  margin-right: 40rpx;
}
.thumb {
  background: var(--theme-surface);
  width: 160rpx;
  height: 200rpx;
}

.home {
  padding-bottom: calc(220rpx + env(safe-area-inset-bottom));
}
</style>
