<script setup lang="ts">
import { useStorefront } from '../../composables/use-storefront';
const config = useStorefront();
import { useSafeArea } from '../../composables/use-safe-area';
import { syncTab } from '../../utils/tab-bar';
import AppIcon from '../../components/AppIcon.vue';
import { usePalette } from '../../theme';
import { computed } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import { formatCurrency } from '../../utils/product-view';

import { ref } from 'vue';
import {
  useCatalog,
  useCategories,
  pendingCategory,
  goDetail,
  openSearch,
} from '../../utils/catalog';

const selected = ref('');
const { products, load, loading, error, retry, more, hasMore } = useCatalog(selected);
const { categories, refreshCategories, failed } = useCategories();
const all = { name: '全部', id: '', icon: '' };
const groups = computed(() => [
  all,
  ...categories.value
    .map((c) => {
      const rows = config.value?.categories || [];
      const i = rows.findIndex((r) => r.id === c.id);
      return { ...c, icon: rows[i]?.icon, rank: i < 0 ? rows.length : i };
    })
    .sort((a, b) => a.rank - b.rank),
]);
const active = computed(() => groups.value.find((g) => g.id === selected.value) || all);
function select(id: string) {
  selected.value = id;
  void uni.pageScrollTo({ scrollTop: 0, duration: 0 });
  void load();
}
async function bootstrap() {
  const id = pendingCategory.value ?? selected.value;
  pendingCategory.value = null;
  await refreshCategories();
  selected.value = categories.value.some((g) => g.id === id) ? id : '';
  await load();
}
onShow(() => {
  syncTab(1);
  void bootstrap();
});

const { statusBarHeight, navigationBarHeight } = useSafeArea();
const top = statusBarHeight + navigationBarHeight;
const palette = usePalette();
</script>
<template>
  <view :style="palette" class="catalog">
    <view
      class="nav"
      :style="{ paddingTop: statusBarHeight + 'px', lineHeight: navigationBarHeight + 'px' }"
    >
      选物
    </view>
    <view :style="{ height: top + 'px' }" />
    <scroll-view
      enhanced
      :show-scrollbar="false"
      scroll-y
      class="rail"
      :style="{ top: top + 'px' }"
    >
      <view
        v-for="group in groups"
        :key="group.id"
        class="group font-serif-display"
        :class="{ selected: active.id === group.id }"
        @click="select(group.id)"
      >
        <image
          v-if="group.icon"
          :src="group.icon"
          style="width: 40rpx; height: 40rpx"
          mode="aspectFit"
        />
        {{ group.name }}
      </view>
      <view v-if="failed" class="group" @click="refreshCategories">重试分类</view>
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
            lazy-load
            webp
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
.nav {
  position: fixed;
  top: 0;
  width: 100%;
  text-align: center;
  background: var(--theme-background);
  z-index: 2;
  font-size: 34rpx;
}
.catalog {
  min-height: 100vh;
  color: var(--theme-text);
  background: var(--theme-background);
}
.rail {
  position: fixed;
  width: 164rpx;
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
  background: var(--theme-surface);
  height: 590rpx;
}
.rail {
  bottom: calc(220rpx + env(safe-area-inset-bottom));
  height: auto;
}
.collection {
  padding-bottom: calc(220rpx + env(safe-area-inset-bottom));
}
</style>
