<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad, onShow } from '@dcloudio/uni-app';
import type { OrderResponse, OrderStatus } from '@saas/contracts';
import { myOrders } from '../../api/modules/store.api';
import { requireLogin } from '../../composables/use-auth';
import { usePalette } from '../../theme';
const palette = usePalette();
const status: Record<OrderStatus, string> = {
  pending: '待付款',
  paid: '待发货',
  fulfilled: '已发货',
  canceled: '已取消',
  expired: '已过期',
  refunded: '已退款',
  partially_refunded: '部分退款',
};
const filters: Record<string, string> = {
  pending_payment: 'pending',
  pending_shipment: 'paid',
  pending_receipt: 'fulfilled',
};
const selected = ref(''),
  orders = ref<OrderResponse[]>([]),
  message = ref('');
const rows = computed(() =>
  orders.value.filter((o) => !selected.value || o.status === selected.value),
);
onLoad((q) => {
  selected.value = filters[String(q?.status)] || '';
});
onShow(() => { void refresh(); });
async function refresh(): Promise<void> {
  orders.value = [];
  if (!(await requireLogin())) return;
  message.value = '加载中…';
  try {
    orders.value = await myOrders();
    message.value = '';
  } catch (e) {
    message.value = e instanceof Error ? e.message : '加载失败';
  }
}
</script>
<template>
  <view class="orders" :style="palette">
    <view @click="selected = ''">{{ selected ? '查看全部订单' : '最近 100 笔订单' }}</view>
    <view v-if="message || !rows.length">{{ message || '暂无订单' }}</view>
    <view v-for="o in rows" :key="o.id" class="order">
      <view>{{ status[o.status] }} · {{ o.orderNo }}</view>
      <view v-for="i in o.items" :key="i.id">
        {{ i.productName }} × {{ i.quantity }} · ¥{{ i.lineTotal }}
      </view>
      <view>优惠 ¥{{ o.discount }} · 订单总额 ¥{{ o.total }}</view>
    </view>
  </view>
</template>
<style scoped>
.orders {
  background: var(--theme-background);
  color: var(--theme-text);
  padding: 36rpx;
  min-height: 100vh;
  line-height: 2;
  font-size: 28rpx;
}
.order {
  border-bottom: 1rpx solid var(--line);
  padding: 30rpx 0;
}
</style>
