<script setup lang="ts">
import { onShow } from '@dcloudio/uni-app';
import type { ProductResponse, CategoryResponse } from '@saas/contracts';
import { ref } from 'vue';
import { listProducts, listCategories } from '../../api/modules/product.api';
import { useMediaResolver } from '../../composables/use-media-resolver';
import { useAppTheme } from '../../composables/use-app-theme';
const { themeClass } = useAppTheme();
const { resolve, srcOf, fallback } = useMediaResolver();
const top = ((uni.getSystemInfoSync().statusBarHeight ?? 20) + 16) + 16;
const list = ref<ProductResponse[]>([]),
  categories = ref<CategoryResponse[]>([]),
  keyword = ref(''),
  category = ref(''),
  busy = ref(false),
  page = ref(0),
  total = ref(0),
  error = ref('');
let sequence = 0;
async function load(next = false) {
  const id = ++sequence;
  busy.value = true;
  error.value = '';
  if (!next) list.value = [];
  try {
    const data = await listProducts({
      page: next ? page.value + 1 : 1,
      pageSize: 25,
      keyword: keyword.value.trim() || undefined,
      categoryId: category.value || undefined,
      stockState: 'in_stock',
      reservedState: 'unlocked',
    });
    if (sequence !== id) return;
    list.value = [...list.value, ...data.list];
    total.value = data.total;
    page.value = data.page;
    void resolve(data.list.map((p) => p.primaryImage));
  } catch (e) {
    if (sequence === id) error.value = e instanceof Error ? e.message : '加载失败';
  } finally {
    if (sequence === id) busy.value = false;
  }
}
function select(id: string) {
  category.value = id;
  void load();
}
function open(productId: string, variantId: string) {
  void uni.navigateTo({
    url: `/pages/order/checkout?productId=${productId}&variantId=${variantId}`,
  });
}
onShow(() => {
  void load();
  void listCategories()
    .then((rows) => {
      categories.value = rows;
    })
    .catch(() => uni.showToast({ title: '分类加载失败', icon: 'none' }));
});
</script>
<template>
  <view class="desk" :class="themeClass" :style="{ paddingTop: top + 'px' }">
    <view class="heading">销售开单</view>
    <view class="panel">
      <view class="line"
        ><input
          v-model="keyword"
          style="flex: 1"
          class="field"
          placeholder="商品名、编码或 SKU"
          confirm-type="search"
          @confirm="load()"
        /><text @click="load()">搜索</text></view
      >
      <scroll-view scroll-x style="white-space: nowrap"
        ><text class="choice" :class="{ chosen: !category }" @click="select('')">全部在库</text
        ><text
          v-for="c in categories"
          :key="c.id"
          class="choice"
          :class="{ chosen: category === c.id }"
          @click="select(c.id)"
          >{{ c.name }}</text
        ></scroll-view
      >
    </view>
    <view class="sub">选择规格开单 · 已锁商品请从锁单详情转开单</view>
    <view v-for="p in list" :key="p.id" class="panel">
      <view class="line"
        ><image
          v-if="p.primaryImage"
          class="thumb"
          :src="srcOf(p.primaryImage)"
          mode="aspectFill"
          @error="fallback(p.primaryImage)"
        /><view style="flex: 1"
          >{{ p.name }}<view class="sub">{{ p.code }}</view></view
        ></view
      >
      <view v-for="v in p.variants" :key="v.id"
        ><button v-if="v.availableStockQty > 0" class="primary" @click="open(p.id, v.id)">
          {{ v.sku }} · ¥{{ v.price }} ›
        </button></view
      >
    </view>
    <view v-if="busy">加载中…</view><view v-else-if="error" @click="load()">{{ error }} · 重试</view
    ><view v-else-if="!list.length">没有匹配的在库商品</view
    ><button v-else-if="list.length < total" @click="load(true)">加载更多</button>
  </view>
</template>
<style scoped lang="scss">
@import '../../styles/merchant.scss';
</style>
