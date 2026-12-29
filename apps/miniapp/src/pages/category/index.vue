<script setup lang="ts">
import AppIcon from '../../components/AppIcon.vue';
import { usePalette } from '../../theme';
import { computed } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import { formatCurrency } from '../../utils/product-view';

import { ref } from 'vue';
import {
  useCatalog,
  groupProducts,
  groupKey,
  pendingCategory,
  goDetail,
  openSearch,
} from '../../utils/catalog';
const { products: rows, load, loading, error, retry, more, hasMore } = useCatalog();
const selected = ref('');
const all = { name: '全部', id: '' };
const groups = computed(() => [all, ...groupProducts(rows.value)]);
const active = computed(() => groups.value.find((g) => g.id === selected.value) || all);
const products = computed(() =>
  rows.value.filter((p) => !active.value.id || groupKey(p) === active.value.id),
);
async function bootstrap() {
  selected.value = pendingCategory.value;
  pendingCategory.value = '';
  await load();
  while (!loading.value && selected.value && !active.value.id && hasMore.value && !error.value)
    await more();
}
onShow(() => {
  void bootstrap();
});

const palette = usePalette();
</script>
<template>
  <view :style="palette" class="catalog">
    <scroll-view scroll-y class="rail">
      <view
        v-for="group in groups"
        :key="group.id"
        class="group font-serif-display"
        :class="{ selected: active.id === group.id }"
        @click="selected = group.id"
      >
        {{ group.name }}
      </view>
    </scroll-view>
    <view class="collection">
      <view class="row">
        <text class="title">{{ active.name }}</text>
        <view @click="openSearch"><AppIcon name="search-line" /></view>
      </view>
      <text class="eyebrow">The Collection</text>

      <view v-for="item in products" :key="item.id" class="entry" @click="goDetail(item.id)">
        <view class="photo">
          <image
            v-if="item.imageUrl"
            :src="item.imageUrl"
            mode="aspectFill"
            class="product-img"
            @error="item.imageUrl = ''"
          />
          <view v-else class="img-placeholder">{{ item.name[0] }}</view>
        </view>
        <view class="product-name">{{ item.name }}</view>
        <view class="muted">{{ item.subtitle }}</view>
        <view class="price">{{ formatCurrency(item.minimumPrice) }}</view>
      </view>
      <view v-if="loading || error || !products.length" class="state-box muted" @click="retry">
        {{ loading ? '加载中…' : error ? '加载失败，点击重试' : '暂无商品' }}
      </view>
      <view v-if="hasMore && !loading && !error" class="load-more" @click="more()">加载更多</view>
    </view>
  </view>
</template>
<style scoped>
.catalog {
  min-height: 100vh;
  color: var(--theme-text);
  background: var(--theme-background);
}
.rail {
  position: fixed;
  width: 164rpx;
  height: 100vh;
  background: var(--theme-background);
  border-right: 1rpx solid var(--line, rgba(44, 36, 32, 0.1));
}
.group {
  margin: 56rpx 0;
  padding: 12rpx;
  text-align: center;
  color: var(--muted);
}
.selected {
  color: var(--theme-text);
  border-left: 5rpx solid var(--theme-primary);
}
.collection {
  margin-left: 164rpx;
  padding: 48rpx 36rpx 160rpx;
}
.title {
  margin: 0;
}
.entry {
  margin: 56rpx 0 88rpx;
}
.photo {
  height: 590rpx;
}
.rail {
  height: calc(100vh - 220rpx - env(safe-area-inset-bottom));
}
.collection {
  padding-bottom: calc(220rpx + env(safe-area-inset-bottom));
}
</style>
