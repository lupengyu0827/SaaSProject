<script setup lang="ts">
import { onPullDownRefresh, onShow } from '@dcloudio/uni-app';
import type { PurchaseIntentResponse, PurchaseIntentStatus } from '@saas/contracts';
import { ref } from 'vue';
import {
  listPurchaseIntents,
  updatePurchaseIntentStatus,
} from '../../api/modules/purchase-intent.api';
import { useAppTheme } from '../../composables/use-app-theme';

const { themeClass } = useAppTheme();
const list = ref<PurchaseIntentResponse[]>([]);
const loading = ref(false);
const filter = ref<PurchaseIntentStatus | ''>('');
const labels: Record<PurchaseIntentStatus, string> = {
  new: '待联系',
  contacted: '已联系',
  completed: '已成交',
  closed: '已关闭',
};

const page = ref(1),
  total = ref(0);
let requestNumber = 0;
async function load(next = false): Promise<void> {
  const seq = ++requestNumber;
  loading.value = true;
  try {
    const data = await listPurchaseIntents(filter.value || undefined, next ? page.value + 1 : 1);
    if (seq !== requestNumber) return;
    page.value = data.page;
    total.value = data.total;
    list.value = next ? [...list.value, ...data.list] : data.list;
  } catch (error: unknown) {
    void uni.showToast({
      title: error instanceof Error ? error.message : '加载失败',
      icon: 'none',
    });
  } finally {
    loading.value = false;
    uni.stopPullDownRefresh();
  }
}
async function update(item: PurchaseIntentResponse, status: 'contacted' | 'closed'): Promise<void> {
  try {
    await updatePurchaseIntentStatus(item.id, { status });
    await load();
  } catch (error: unknown) {
    void uni.showToast({
      title: error instanceof Error ? error.message : '操作失败',
      icon: 'none',
    });
  }
}
function confirmSale(item: PurchaseIntentResponse) {
  void uni.navigateTo({
    url: `/pages/order/checkout?productId=${item.productId}&variantId=${item.variantId}&intentId=${item.id}`,
  });
}
function changeFilter(status: PurchaseIntentStatus | ''): void {
  filter.value = status;
  void load();
}
onShow(() => {
  void load();
});
onPullDownRefresh(() => {
  void load();
});
</script>
<template>
  <view class="page" :class="themeClass">
    <scroll-view scroll-x class="filters"
      ><view class="filter-row"
        ><text
          v-for="item in [
            { v: '', l: '全部' },
            { v: 'new', l: '待联系' },
            { v: 'contacted', l: '已联系' },
            { v: 'completed', l: '已成交' },
            { v: 'closed', l: '已关闭' },
          ]"
          :key="item.v"
          class="pill"
          :class="{ active: filter === item.v }"
          @click="changeFilter(item.v as PurchaseIntentStatus | '')"
          >{{ item.l }}</text
        ></view
      ></scroll-view
    >
    <view v-if="!loading && !list.length" class="empty">暂无购买意向</view>
    <view v-for="item in list" :key="item.id" class="card">
      <view class="head"
        ><text class="name">{{ item.productName }}</text
        ><text class="status">{{ labels[item.status] }}</text></view
      >
      <text class="meta">{{ item.productCode }} · ¥{{ item.displayPrice }}</text>
      <text class="meta"
        >消费者 {{ item.consumerPhoneMasked || '未绑定手机号' }} · 重复点击
        {{ item.duplicateHitCount }} 次</text
      >
      <text class="time">{{ new Date(item.createdAt).toLocaleString() }}</text>
      <text v-if="item.privateSaleReceiptNo" class="receipt"
        >销售单 {{ item.privateSaleReceiptNo }}</text
      >
      <view v-if="item.status === 'new' || item.status === 'contacted'" class="actions"
        ><button class="sale" @click="confirmSale(item)">转开单</button
        ><button v-if="item.status === 'new'" class="ghost" @click="update(item, 'contacted')">
          已联系</button
        ><button class="ghost" @click="update(item, 'closed')">关闭</button></view
      >
    </view>
    <button v-if="list.length < total" :disabled="loading" @click="load(true)">
      加载更多
    </button></view
  >
</template>
<style scoped lang="scss">
@import '../../styles/tokens.scss';
.page {
  min-height: 100vh;
  padding: 24rpx;
  background: var(--theme-bg);
  box-sizing: border-box;
}
.filters {
  white-space: nowrap;
}
.filter-row {
  display: flex;
  gap: 14rpx;
}
.pill {
  padding: 14rpx 24rpx;
  border-radius: 999rpx;
  color: var(--theme-text-secondary);
  background: var(--theme-surface);
}
.pill.active {
  color: var(--theme-on-accent);
  background: var(--theme-accent);
}
.card {
  margin-top: 20rpx;
  padding: 28rpx;
  border-radius: $radius-card;
  background: var(--theme-surface);
  box-shadow: $shadow-luxury;
}
.head {
  display: flex;
  justify-content: space-between;
  gap: 20rpx;
}
.name {
  font-family: $font-display;
  font-size: 30rpx;
  font-weight: 700;
}
.status {
  color: var(--theme-accent);
  font-size: 23rpx;
}
.meta,
.time,
.receipt {
  display: block;
  margin-top: 12rpx;
  color: var(--theme-text-secondary);
  font-size: 23rpx;
}
.time {
  color: var(--theme-text-muted);
  font-size: 20rpx;
}
.receipt {
  color: var(--theme-accent);
}
.actions {
  display: flex;
  gap: 10rpx;
  margin-top: 22rpx;
}
.actions button {
  height: 68rpx;
  flex: 1;
  margin: 0;
  color: var(--theme-on-accent);
  background: var(--theme-accent);
  font-size: 21rpx;
  line-height: 68rpx;
}
.actions .ghost {
  color: var(--theme-text-secondary);
  background: var(--theme-bg);
}
.actions .sale {
  background: var(--theme-text);
}
.empty {
  padding: 180rpx 0;
  text-align: center;
  color: var(--theme-text-muted);
}
</style>
