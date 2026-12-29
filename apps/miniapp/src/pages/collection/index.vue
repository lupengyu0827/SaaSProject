<script setup lang="ts">
import AppIcon from '../../components/AppIcon.vue';
import { usePalette } from '../../theme';

import { onShow } from '@dcloudio/uni-app';
import { formatCurrency } from '../../utils/product-view';
import { useCatalog, goDetail, useStoreName } from '../../utils/catalog';
const shopName = useStoreName();
const { products, total, load, loading, error, retry, hasMore } = useCatalog();
const banner = { tag: 'New Arrivals', title: '本季新作', desc: '按上新时间，探索店内在售好物' };
function goBanner() {
  void uni.pageScrollTo({ selector: '.section-head' });
}
onShow(() => {
  void load();
});

const palette = usePalette();
</script>
<template>
  <view :style="palette" class="page">
    <!-- 顶部标题区 -->
    <view class="header">
      <view class="header-main">
        <text class="title">{{ shopName }}</text>
        <text class="eyebrow">Curated Selection</text>
      </view>
      <view class="header-deco font-serif-display">{{ shopName[0] }}</view>
    </view>

    <!-- 加载状态 -->
    <view v-if="loading && !products.length" class="state-box">
      <view class="spinner"></view>
      <text class="state-text">正在加载甄选好物...</text>
    </view>

    <view v-else class="content">
      <!-- 精选专题横幅卡片 -->
      <view class="banner" @click="goBanner">
        <view class="eyebrow">{{ banner.tag }}</view>
        <text class="title">{{ banner.title }}</text>
        <text class="banner-desc">{{ banner.desc }}</text>
        <view class="banner-link">
          查看专题好物
          <AppIcon name="arrow-right-line" size="30rpx" />
        </view>
      </view>

      <view class="section-head">
        <text class="panel-title">甄选商品</text>
        <text class="section-count">共 {{ total }} 件</text>
      </view>

      <!-- 空状态 -->
      <view v-if="!products.length" class="state-box">
        <AppIcon name="shopping-bag-3-line" size="76rpx" color="var(--theme-primary)" />
        <text class="state-text">{{ error || '暂无甄选商品' }}</text>
        <view class="state-btn" @click="retry">重新加载</view>
      </view>

      <!-- 双列商品流 -->
      <view v-else class="product-grid">
        <view
          v-for="item in products"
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
              lazy-load webp
              @error="item.imageUrl = ''"
            />
            <view v-else class="img-placeholder">{{ item.name[0] }}</view>
          </view>
          <view class="product-info">
            <text class="product-name">{{ item.name }}</text>
            <text class="product-price">{{ formatCurrency(item.minimumPrice) }}</text>
          </view>
        </view>
      </view>

      <view v-if="error && products.length" @click="retry">{{ error }} · 重试</view>
      <view v-if="products.length" class="load-more">
        <text v-if="loading" class="load-more-text">加载中...</text>
        <text v-else-if="!hasMore" class="load-more-text">— 已经到底啦 —</text>
      </view>
    </view>
  </view>
</template>
<style scoped>
.header {
  position: relative;
  padding: 28rpx 0 72rpx;
  overflow: hidden;
}
.header .title {
  margin-bottom: 8rpx;
}
.header-deco {
  position: absolute;
  right: 0;
  top: -72rpx;
  font-size: 220rpx;
  color: var(--theme-primary);
  opacity: 0.2;
}
.banner {
  padding: 78rpx 44rpx 48rpx;
  margin-bottom: 72rpx;
  color: var(--theme-white);
  background: linear-gradient(122deg, var(--theme-ink), var(--theme-brown) 55%, var(--theme-taupe));
}
.banner .title {
  margin: 32rpx 0 18rpx;
  font-size: 48rpx;
}
.banner-desc {
  display: block;
  width: 80%;
  font-size: 24rpx;
  line-height: 2;
}
.banner-link {
  display: inline-flex;
  align-items: center;
  gap: 24rpx;
  margin-top: 54rpx;
  padding-bottom: 12rpx;
  border-bottom: 1rpx solid currentColor;
}
.product-card:nth-child(even) {
  margin-top: 68rpx;
}

.page {
  padding-bottom: calc(220rpx + env(safe-area-inset-bottom)) !important;
}
</style>
