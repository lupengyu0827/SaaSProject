<script setup lang="ts">
import { ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import type { OrderResponse } from '@saas/contracts';
import { orders } from '../../api/modules/merchant.api';
import { useAppTheme } from '../../composables/use-app-theme';
import { orderLabels } from '../../utils/order-labels';
const { themeClass } = useAppTheme();
const list = ref<OrderResponse[]>([]),
  cursor = ref<string | null>(null),
  busy = ref(false),
  error = ref('');
async function load(next = false) {
  if (busy.value) return;
  busy.value = true;
  error.value = '';
  try {
    const result = await orders(next ? (cursor.value ?? undefined) : undefined);
    list.value = next ? [...list.value, ...result.items] : result.items;
    cursor.value = result.nextCursor;
  } catch (e) {
    error.value = e instanceof Error ? e.message : '订单加载失败';
  } finally {
    busy.value = false;
  }
}
function open(id: string) {
  void uni.navigateTo({ url: '/pages/order/detail?id=' + id });
}
onShow(() => {
  void load();
});
</script>
<template>
  <view class="desk" :class="themeClass"
    ><view class="sub">线上订单 · 线下成交请查看销售单据</view>
    <view v-for="item in list" :key="item.id" class="panel" @click="open(item.id)"
      ><view class="sub">{{ item.orderNo }} · {{ orderLabels[item.status] }} ›</view
      ><view v-for="line in item.items" :key="line.id"
        >{{ line.productName }} × {{ line.quantity }}</view
      ><view class="amount">¥{{ item.total }}</view></view
    >
    <view v-if="error" @click="load()">{{ error }} · 重试</view><view v-else-if="busy">加载中…</view
    ><button v-else-if="cursor" @click="load(true)">加载更多</button
    ><view v-else-if="!list.length">暂无订单</view></view
  >
</template>
<style scoped lang="scss">
@import '../../styles/merchant.scss';
</style>
