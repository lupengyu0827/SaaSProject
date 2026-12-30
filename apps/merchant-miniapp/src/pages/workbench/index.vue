<script setup lang="ts">
import { onPullDownRefresh, onShow } from '@dcloudio/uni-app';
import { computed, ref } from 'vue';

import { getMerchantSession, logoutMerchant } from '../../api/modules/auth.api';
import {
  catalogTools,
  campaign,
  ownerTools,
  navigateTool,
  tradeTools,
} from '../../utils/merchant-menu';
import { getMerchantAccessToken } from '../../config/runtime';
import { useAppTheme } from '../../composables/use-app-theme';
import { useMerchantSessionStore } from '../../stores/use-merchant-session-store';

const { themeClass } = useAppTheme();
const sessionStore = useMerchantSessionStore();
const loading = ref(true);
const statusBarHeight = uni.getSystemInfoSync().statusBarHeight ?? 20;
const isOwner = computed(() => sessionStore.currentMerchant?.actorType === 'merchant_owner');
const storeName = ref('当前店铺');

const tools = [...tradeTools, ...catalogTools];
const storeTools = computed(() => (isOwner.value ? [campaign, ...ownerTools] : [campaign]));
const pending = ref(true);
import { overview } from '../../api/modules/merchant.api';
const stats = ref<Awaited<ReturnType<typeof overview>>>();
async function refreshStats() {
  pending.value = true;
  try {
    stats.value = await overview();
  } catch {
    stats.value = undefined;
  } finally {
    pending.value = false;
  }
}
function handleSearch() {
  void uni.navigateTo({ url: '/pages/warehouse/list' });
}
function handleSwitchStore() {
  if (sessionStore.currentMerchant?.actorType === 'merchant_owner')
    void uni.navigateTo({ url: '/pages/profile/contact-settings' });
}
function pos() {
  void uni.switchTab({ url: '/pages/order/index' });
}
/** 退出商家工作台。 */
async function handleLogout(): Promise<void> {
  await logoutMerchant();
  sessionStore.clear();
  await uni.reLaunch({ url: '/pages/auth/login' });
}

onShow(() => {
  void refreshSession();
});
async function refreshSession() {
  if (!getMerchantAccessToken()) {
    await uni.reLaunch({ url: '/pages/auth/login' });
    return;
  }
  try {
    const session = await getMerchantSession();
    sessionStore.setContext(session);

    storeName.value = sessionStore.currentTenant?.name ?? '当前店铺';
    loading.value = false;
    await refreshStats();
  } catch {
    sessionStore.clear();
    await uni.reLaunch({ url: '/pages/auth/login' });
  }
}

onPullDownRefresh(async () => {
  try {
    await refreshSession();
  } finally {
    uni.stopPullDownRefresh();
  }
});
</script>
<template>
  <view class="page" :class="themeClass" :style="{ paddingTop: statusBarHeight + 'px' }">
    <view class="nav" @click="handleSwitchStore"
      ><text class="truncate">{{ loading ? '加载中…' : storeName }}</text
      ><text v-if="isOwner" class="arrow">›</text></view
    >
    <view class="search card" @click="handleSearch"
      ><image src="/static/merchant/search.png" />搜索商品名称、编码、SKU</view
    >
    <view class="metrics">
      <view class="card ink amount"
        ><view
          >今日销售 <text v-if="stats" class="count">{{ stats.todaySales }} 单</text></view
        >
        <view class="value" :class="{ compact: String(stats?.todayAmount).length > 9 }">{{
          stats ? '¥' + stats.todayAmount : '—'
        }}</view></view
      >
      <view class="card metric"
        ><view>今日线上订单</view><view class="value">{{ stats?.todayOrders ?? '—' }}</view></view
      >
      <view class="card metric"
        ><view>待发货</view><view class="value">{{ stats?.awaitingShipment ?? '—' }}</view></view
      >
      <view class="card metric"
        ><view>待联系</view><view class="value">{{ stats?.newIntents ?? '—' }}</view></view
      >
    </view>
    <view v-if="!pending && !stats" class="retry" @click="refreshStats"
      >经营统计加载失败，点击重试</view
    >
    <button class="start" hover-class="pressed" @click="pos">＋ 销售开单</button>
    <view class="title">交易与商品</view>
    <view class="card grid">
      <view
        v-for="item in tools"
        :key="item.route"
        class="tool"
        hover-class="pressed"
        @click="navigateTool(item)"
      >
        <image :src="item.icon" />{{ item.label }}</view
      >
    </view>
    <view class="title">店铺管理</view>
    <view class="card grid store">
      <view
        v-for="item in storeTools"
        :key="item.route"
        class="tool"
        hover-class="pressed"
        @click="navigateTool(item)"
      >
        <image :src="item.icon" />{{ item.label }}</view
      >
    </view>
    <view class="logout" @click="handleLogout">退出当前账号</view>
  </view>
</template>
<style scoped lang="scss">
@import '../../styles/merchant-home.scss';
.search {
  display: flex;
  align-items: center;
  gap: 16rpx;
  padding: 0 24rpx;
  height: 76rpx;
  color: var(--theme-text-secondary);
  border-radius: 40rpx;
}
.search image {
  width: 34rpx;
  height: 34rpx;
}
.metrics {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16rpx;
  margin: 24rpx 0;
  font-size: 24rpx;
}
.metric,
.amount {
  padding: 20rpx 24rpx;
  word-break: break-all;
}
.metric {
  color: var(--theme-text-secondary);
}
.metric .value {
  color: var(--theme-text);
}
.value {
  margin-top: 8rpx;
  font-size: 42rpx;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  line-height: 1.2;
}
.count {
  float: right;
  color: var(--theme-accent);
}
.compact {
  font-size: 32rpx;
}
.retry {
  text-align: center;
  padding-bottom: 24rpx;
  color: var(--theme-danger);
}
.start {
  background: var(--theme-accent);
  color: var(--theme-text);
  font-size: 32rpx;
  font-weight: 600;
  border-radius: $radius-control;
  line-height: 96rpx;
}
.start::after {
  border: none;
}
.grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  padding: 8rpx;
}
.store {
  display: flex;
}
.store .tool {
  flex: 1;
}
.store .tool:only-child {
  flex-direction: row;
}
.tool {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 12rpx;
  padding: 24rpx 0;
  font-size: 25rpx;
}
.tool image {
  width: 52rpx;
  height: 52rpx;
}
</style>
