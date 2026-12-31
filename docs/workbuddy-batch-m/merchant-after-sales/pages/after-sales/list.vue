<template>
  <view class="as-list">
    <!-- tab 切换：待审核 / 处理中 / 已完成，与客户端售后状态口径一致 -->
    <view class="as-list__tabs">
      <view
        v-for="tab in tabs"
        :key="tab.key"
        class="as-list__tab"
        :class="{ 'is-active': tab.key === activeTab }"
        hover-class="as-hover"
        @click="onTabChange(tab.key)"
      >
        <text class="as-list__tab-label">{{ tab.label }}</text>
        <text v-if="counts[tab.key] > 0" class="as-list__tab-badge">{{
          counts[tab.key] > 99 ? '99+' : counts[tab.key]
        }}</text>
      </view>
    </view>

    <!-- 加载状态：骨架屏 -->
    <view v-if="loading" class="as-skeleton">
      <view v-for="n in 3" :key="n" class="as-skeleton__card">
        <view class="as-skeleton__line as-skeleton__line--short" />
        <view class="as-skeleton__line" />
        <view class="as-skeleton__line as-skeleton__line--mid" />
      </view>
    </view>

    <!-- 错误状态：含重试 -->
    <view v-else-if="loadError" class="as-state">
      <view class="as-icon as-icon--error as-state__icon as-state__icon--error" />
      <text class="as-state__text">{{ loadError }}</text>
      <view class="as-btn as-btn--primary as-btn--retry" hover-class="as-hover" @click="loadData">
        <text class="as-icon as-icon--refresh as-btn__icon" />
        <text>重新加载</text>
      </view>
    </view>

    <!-- 空状态 -->
    <view v-else-if="!orders.length" class="as-state">
      <view class="as-icon as-icon--empty as-state__icon" />
      <text class="as-state__text">暂无{{ activeTabLabel }}的售后单</text>
    </view>

    <!-- 列表 -->
    <scroll-view v-else scroll-y class="as-list__scroll">
      <view
        v-for="order in orders"
        :key="order.id"
        class="as-card"
        hover-class="as-hover"
        @click="goDetail(order)"
      >
        <view class="as-card__header">
          <text class="as-card__no">{{ order.afterSalesNo }}</text>
          <text class="as-tag" :style="statusTagStyle(order.status)">{{
            statusLabel(order.status)
          }}</text>
        </view>

        <view class="as-card__goods">
          <image class="as-card__goods-img" :src="order.goods.image" mode="aspectFill" />
          <view class="as-card__goods-info">
            <text class="as-card__goods-title">{{ order.goods.title }}</text>
            <text class="as-card__goods-sku">{{ order.goods.sku }} × {{ order.goods.quantity }}</text>
          </view>
        </view>

        <view class="as-card__row">
          <text class="as-card__label">售后类型</text>
          <text class="as-card__value">{{ typeLabel(order.type) }}</text>
        </view>
        <view class="as-card__row">
          <text class="as-card__label">申请金额</text>
          <text class="as-card__value as-card__value--amount">{{
            order.applyAmount > 0 ? formatAmount(order.applyAmount) : '不涉及退款'
          }}</text>
        </view>
        <view class="as-card__row">
          <text class="as-card__label">售后原因</text>
          <text class="as-card__value">{{ order.reason }}</text>
        </view>
        <view class="as-card__row">
          <text class="as-card__label">申请时间</text>
          <text class="as-card__value">{{ formatTime(order.applyTime) }}</text>
        </view>

        <view class="as-card__footer">
          <text class="as-card__footer-text">查看详情</text>
          <text class="as-icon as-icon--chevron as-card__footer-icon" />
        </view>
      </view>
      <view class="as-list__bottom-safe" />
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import {
  AfterSalesOrder,
  AfterSalesTabKey,
  AfterSalesType,
  TYPE_LABEL,
} from '../../types/after-sales';
import { fetchAfterSalesList, fetchTabCounts } from '../../mock/after-sales';
import { formatAmount, formatTime, statusLabel, statusTagStyle } from '../../utils/format';

const tabs: Array<{ key: AfterSalesTabKey; label: string }> = [
  { key: 'audit', label: '待审核' },
  { key: 'processing', label: '处理中' },
  { key: 'done', label: '已完成' },
];

const activeTab = ref<AfterSalesTabKey>('audit');
const orders = ref<AfterSalesOrder[]>([]);
const counts = ref<Record<AfterSalesTabKey, number>>({
  audit: 0,
  processing: 0,
  done: 0,
});
const loading = ref(true);
const loadError = ref('');

const activeTabLabel = computed(
  () => tabs.find((t) => t.key === activeTab.value)?.label ?? '',
);

function typeLabel(type: AfterSalesType): string {
  return TYPE_LABEL[type] ?? type;
}

async function loadData() {
  loading.value = true;
  loadError.value = '';
  try {
    // TODO(接口接入)：mock 实现，替换为真实列表接口后页面逻辑不变
    const [list, tabCounts] = await Promise.all([
      fetchAfterSalesList(activeTab.value),
      fetchTabCounts(),
    ]);
    orders.value = list;
    counts.value = tabCounts;
  } catch (err) {
    loadError.value = err instanceof Error ? err.message : '加载失败，请稍后重试';
    orders.value = [];
  } finally {
    loading.value = false;
  }
}

function onTabChange(tab: AfterSalesTabKey) {
  if (tab === activeTab.value) return;
  activeTab.value = tab;
  loadData();
}

function goDetail(order: AfterSalesOrder) {
  uni.navigateTo({
    url: `/pages/after-sales/detail?id=${order.id}`,
    fail: () => {
      uni.showToast({ title: '页面跳转失败', icon: 'none' });
    },
  });
}

// 每次返回列表页都刷新，保证详情页操作后的状态同步
onShow(() => {
  loadData();
});
</script>

<style>
@import '../../styles/after-sales.css';
</style>

<style scoped>
.as-list {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  background-color: var(--as-color-bg);
}

.as-hover {
  opacity: 0.75;
}

/* tabs */
.as-list__tabs {
  display: flex;
  background-color: var(--as-color-card);
  border-bottom: 2rpx solid var(--as-color-divider);
  position: sticky;
  top: 0;
  z-index: 10;
}

.as-list__tab {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 96rpx;
  position: relative;
}

.as-list__tab-label {
  font-size: var(--as-font-body);
  color: var(--as-color-text-secondary);
}

.as-list__tab.is-active .as-list__tab-label {
  color: var(--as-color-primary);
  font-weight: 600;
}

.as-list__tab.is-active::after {
  content: '';
  position: absolute;
  left: 50%;
  bottom: 0;
  transform: translateX(-50%);
  width: 64rpx;
  height: 6rpx;
  border-radius: 4rpx;
  background-color: var(--as-color-primary);
}

.as-list__tab-badge {
  margin-left: 10rpx;
  min-width: 36rpx;
  height: 36rpx;
  padding: 0 10rpx;
  border-radius: 18rpx;
  background-color: var(--as-color-danger);
  color: #ffffff;
  font-size: 20rpx;
  line-height: 36rpx;
  text-align: center;
}

/* 列表 */
.as-list__scroll {
  flex: 1;
  height: 100vh;
}

.as-list__bottom-safe {
  height: calc(24rpx + env(safe-area-inset-bottom));
}

/* 卡片 */
.as-card {
  margin: 24rpx 24rpx 0;
  padding: 28rpx;
  background-color: var(--as-color-card);
  border-radius: var(--as-radius-card);
}

.as-card__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 20rpx;
  border-bottom: 2rpx solid var(--as-color-divider);
}

.as-card__no {
  font-size: var(--as-font-title);
  font-weight: 600;
  color: var(--as-color-text);
}

.as-card__goods {
  display: flex;
  align-items: center;
  padding: 20rpx 0;
  border-bottom: 2rpx solid var(--as-color-divider);
}

.as-card__goods-img {
  width: 112rpx;
  height: 112rpx;
  border-radius: 12rpx;
  background-color: var(--as-color-divider);
  flex-shrink: 0;
}

.as-card__goods-info {
  display: flex;
  flex-direction: column;
  margin-left: 20rpx;
  overflow: hidden;
}

.as-card__goods-title {
  font-size: var(--as-font-body);
  color: var(--as-color-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.as-card__goods-sku {
  margin-top: 10rpx;
  font-size: var(--as-font-caption);
  color: var(--as-color-text-secondary);
}

.as-card__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14rpx 0 0;
}

.as-card__label {
  font-size: var(--as-font-caption);
  color: var(--as-color-text-secondary);
}

.as-card__value {
  font-size: var(--as-font-caption);
  color: var(--as-color-text);
  max-width: 420rpx;
  text-align: right;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.as-card__value--amount {
  color: var(--as-color-danger);
  font-weight: 600;
}

.as-card__footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  margin-top: 20rpx;
  padding-top: 16rpx;
  border-top: 2rpx solid var(--as-color-divider);
}

.as-card__footer-text {
  font-size: var(--as-font-caption);
  color: var(--as-color-text-placeholder);
}

.as-card__footer-icon {
  width: 24rpx;
  height: 24rpx;
  margin-left: 6rpx;
  color: var(--as-color-text-placeholder);
}
</style>
