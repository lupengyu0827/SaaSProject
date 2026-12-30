<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import type { Storefront, PublicProductResponse } from '@saas/contracts';
import { getProductDetail } from '../api/modules/product.api';
import { card, goDetail } from '../utils/catalog';
import { formatCurrency } from '../utils/product-view';
const props = defineProps<{ groups: Storefront['groups'] }>();
const groups = computed(() =>
  [...props.groups].sort((a, b) => Number(b.recommended) - Number(a.recommended)),
);
const selected = ref(0),
  items = ref<PublicProductResponse[]>([]),
  loading = ref(false),
  failed = ref(false);
let version = 0;
async function select(i: number) {
  const request = ++version;
  selected.value = i;
  items.value = [];
  loading.value = true;
  failed.value = false;
  const ids = groups.value[i]?.productIds || [];
  for (let j = 0; j < ids.length; j += 5) {
    const batch = await Promise.allSettled(ids.slice(j, j + 5).map(getProductDetail));
    if (request !== version) return;
    for (const item of batch)
      if (item.status === 'fulfilled') items.value.push(item.value);
      else failed.value = true;
  }
  loading.value = false;
}
watch(groups, () => select(0), { immediate: true });
</script>
<template>
  <scroll-view scroll-x class="strip">
    <text
      v-for="(g, i) in groups"
      :key="g.name"
      :class="{ active: i === selected }"
      @click="select(i)"
    >
      {{ g.recommended ? '推荐 · ' : '' }}{{ g.name }}
    </text>
  </scroll-view>
  <scroll-view scroll-x class="strip">
    <view v-for="p in items" :key="p.id" class="tile" @click="goDetail(p.id)">
      <image :src="card(p).imageUrl" mode="aspectFill" />
      <view>{{ p.name }}</view>
      {{ formatCurrency(p.minimumPrice) }}
    </view>
  </scroll-view>
  <view v-if="loading">加载中…</view>
  <view v-else-if="failed" @click="select(selected)">部分商品不可用，点击重试</view>
  <view v-else-if="!items.length">本组暂无在售商品</view>
</template>
<style scoped>
.strip {
  white-space: nowrap;
  margin: 24rpx 0;
  font-size: 26rpx;
}
.strip text,
.tile {
  margin-right: 28rpx;
}
.active {
  color: var(--theme-primary);
  font-weight: bold;
}
.tile {
  display: inline-block;
  width: 220rpx;
  overflow: hidden;
  text-overflow: ellipsis;
}
.tile view {
  overflow: hidden;
  text-overflow: ellipsis;
}
.tile image {
  width: 220rpx;
  height: 240rpx;
  border-radius: 12rpx;
}
</style>
