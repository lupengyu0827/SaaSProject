<script setup lang="ts">
import { onPullDownRefresh, onShow } from '@dcloudio/uni-app';
import type { PrivateSaleReceiptResponse } from '@saas/contracts';
import { ref } from 'vue';
import { listPrivateSales } from '../../api/modules/purchase-intent.api';
import { useAppTheme } from '../../composables/use-app-theme';

const { themeClass } = useAppTheme();
const list = ref<PrivateSaleReceiptResponse[]>([]);
const loading = ref(false);
import { overview } from '../../api/modules/merchant.api';
const stats = ref<Awaited<ReturnType<typeof overview>>>(),
  page = ref(1),
  total = ref(0);
async function load(next = false): Promise<void> {
  if (loading.value) return;
  loading.value = true;
  try {
    const data = await listPrivateSales(next ? page.value + 1 : 1);
    list.value = next ? [...list.value, ...data.list] : data.list;
    total.value = data.total;
    page.value = data.page;
    if (!next) stats.value = await overview();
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
onShow(() => {
  void load();
});
onPullDownRefresh(() => {
  void load();
});
</script>
<template>
  <view class="page" :class="themeClass">
    <view v-if="stats" class="card"
      ><text class="name">今日 ¥{{ stats.todayAmount }} · {{ stats.todaySales }} 单</text
      ><text class="meta"
        >累计登记 ¥{{ stats.totalAmount }} · {{ stats.totalSales }} 单（北京时间）</text
      ></view
    >
    <view class="notice"
      >销售单据仅证明商家登记了线下成交，不代表平台收款、担保、发货或提供退款。</view
    >
    <view v-if="!loading && !list.length" class="empty">暂无销售单据</view>
    <view v-for="item in list" :key="item.id" class="card">
      <text class="no">{{ item.saleNo }}</text
      ><text class="name">{{ item.productName }}</text>
      <text class="meta"
        >{{ item.productCode }} · {{ item.paymentMethod || '历史展示价' }} ¥{{
          item.displayPrice
        }}</text
      >
      <text class="meta"
        >{{ item.customerName || '顾客' }} {{ item.consumerPhoneMasked || '未绑定手机号' }}</text
      >
      <text class="meta"
        >销售 {{ item.sellerName || "未归属" }} · 操作人 {{ item.operatorName }} · {{ new Date(item.confirmedAt).toLocaleString() }}</text
      >
      <text class="meta"
        >库存流水 #{{ item.inventoryTransactionId }} · 关闭其他意向
        {{ item.closedOtherIntentCount }} 条</text
      >
    </view>
    <button v-if="list.length < total" :loading="loading" @click="load(true)">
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
.notice {
  padding: 24rpx;
  border: 1rpx solid var(--theme-accent);
  border-radius: 12rpx;
  color: var(--theme-text-secondary);
  font-size: 23rpx;
  line-height: 1.6;
  background: var(--theme-surface);
}
.card {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
  margin-top: 20rpx;
  padding: 28rpx;
  border-radius: $radius-card;
  background: var(--theme-surface);
  box-shadow: $shadow-luxury;
}
.no {
  color: var(--theme-accent);
  font-size: 22rpx;
  letter-spacing: 1rpx;
}
.name {
  font-family: $font-display;
  font-size: 30rpx;
  font-weight: 700;
}
.meta {
  color: var(--theme-text-secondary);
  font-size: 22rpx;
  line-height: 1.5;
}
.empty {
  padding: 180rpx 0;
  text-align: center;
  color: var(--theme-text-muted);
}
</style>
