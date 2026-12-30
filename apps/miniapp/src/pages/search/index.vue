<script setup lang="ts">
import { useStorefront } from '../../composables/use-storefront';
const config = useStorefront();
import AppIcon from '../../components/AppIcon.vue';
import { usePalette } from '../../theme';

import { ref } from 'vue';
import { formatCurrency } from '../../utils/product-view';
import { useCatalog, goDetail } from '../../utils/catalog';
import { getCurrentStoreCode } from '../../config/runtime';
const { products: results, total, load, loading, error, retry } = useCatalog();
const keyword = ref('');
const searched = ref('');
const key = 'search:' + getCurrentStoreCode();
const saved: unknown = uni.getStorageSync(key);
const history = ref<string[]>(
  Array.isArray(saved) ? saved.filter((s: unknown) => typeof s === 'string') : [],
);
function clearHistory() {
  history.value = [];
  uni.removeStorageSync(key);
}
function backToDiscover() {
  keyword.value = '';
  searched.value = '';
}
function handleCancel() {
  void uni.navigateBack({ fail: () => uni.switchTab({ url: '/pages/index/index' }) });
}
function handleSearch(text = keyword.value) {
  const term = text.trim();
  if (!term) return backToDiscover();
  keyword.value = searched.value = term;
  history.value = [term, ...history.value.filter((s) => s !== term)].slice(0, 10);
  uni.setStorageSync(key, history.value);
  void load(term);
}

const palette = usePalette();
</script>
<template>
  <view :style="palette" class="page">
    <!-- 顶部搜索栏 -->
    <view class="search-bar">
      <view class="search-input-wrap">
        <AppIcon name="search-line" />
        <input
          v-model="keyword"
          class="search-input font-serif-display"
          type="text"
          confirm-type="search"
          placeholder="搜索心仪好物"
          placeholder-class="input-placeholder"
          @confirm="handleSearch()"
        />
        <text v-if="keyword" class="clear-input" @click="backToDiscover">
          <AppIcon name="close-line" size="32rpx" />
        </text>
      </view>
      <text class="cancel-btn" @click="handleCancel">取消</text>
    </view>

    <!-- 加载状态 -->
    <view v-if="loading && !results.length" class="state-box">
      <view class="spinner"></view>
      <text class="state-text">加载中...</text>
    </view>

    <!-- 未搜索时：历史搜索 + 热门搜索 -->
    <view v-else-if="!searched" class="discover">
      <view v-if="config?.hotWords.length" class="block">
        热门搜索
        <view class="tags">
          <view v-for="word in config.hotWords" :key="word" class="tag" @click="handleSearch(word)">
            {{ word }}
          </view>
        </view>
      </view>
      <view v-if="history.length" class="block">
        <view class="block-head">
          <text class="muted">历史搜索</text>
          <text class="block-action" @click="clearHistory">清空</text>
        </view>
        <view class="tag-list">
          <view v-for="item in history" :key="item" class="tag" @click="handleSearch(item)">
            {{ item }}
          </view>
        </view>
      </view>

      <view v-if="!history.length" class="state-box muted">输入商品名称开始搜索</view>
    </view>
    <view v-else-if="error" class="state-box" @click="retry">{{ error }} · 点击重试</view>
    <!-- 搜索结果 -->
    <view v-else class="result-wrap">
      <view class="result-head">
        <text class="panel-title">“{{ searched }}”的搜索结果</text>
        <text class="result-count">共 {{ total }} 件</text>
      </view>

      <view v-if="!results.length" class="state-box">
        <AppIcon name="shopping-bag-3-line" size="76rpx" color="var(--theme-primary)" />
        <text class="state-text">没有找到相关商品，换个关键词试试</text>
        <view class="state-btn" @click="backToDiscover">返回搜索</view>
      </view>

      <view v-else class="product-grid">
        <view
          v-for="item in results"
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
              lazy-load
              webp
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
    </view>
  </view>
</template>
<style scoped>
.search-bar,
.search-input-wrap,
.hot-item,
.tag-list {
  display: flex;
  align-items: center;
  gap: 24rpx;
}
.search-bar {
  padding-bottom: 28rpx;
  border-bottom: 2rpx solid currentColor;
}
.search-input-wrap,
.search-input {
  flex: 1;
  min-width: 0;
}
.search-input {
  font-size: 40rpx;
  height: 74rpx;
}
.cancel-btn,
.block-action {
  font-size: 24rpx;
}
.block,
.result-wrap {
  margin-top: 80rpx;
}
.tag-list {
  flex-wrap: wrap;
  margin-top: 32rpx;
}
.tag {
  padding: 12rpx 22rpx;
  background: var(--theme-surface);
}
.hot-item {
  margin-top: 36rpx;
  color: var(--muted);
}
.hot-item:nth-child(3n + 1) {
  color: var(--theme-text);
}
.hot-keyword {
  font-size: 50rpx;
}
.hot-rank,
.hot-tag {
  font-size: 22rpx;
}
.hot-rank-top,
.hot-tag {
  color: var(--theme-primary);
}
</style>
