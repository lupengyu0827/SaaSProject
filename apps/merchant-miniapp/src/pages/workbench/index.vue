<!-- 商家经营工作台：按竞品奢当家首页信息架构重构，视觉对齐消费者端轻奢风（米白底 / 暖金 / 衬线标题 / 卡片化）。 -->
<script setup lang="ts">
import { onPullDownRefresh, onShow } from '@dcloudio/uni-app';
import { computed, ref } from 'vue';

import { getMerchantSession, logoutMerchant } from '../../api/modules/auth.api';
import { getMerchantAccessToken } from '../../config/runtime';
import { useAppTheme } from '../../composables/use-app-theme';
import { useMerchantSessionStore } from '../../stores/use-merchant-session-store';

const { themeClass } = useAppTheme();
const sessionStore = useMerchantSessionStore();
const loading = ref(true);
const statusBarHeight = (uni.getSystemInfoSync().statusBarHeight ?? 20) + 16;

const merchantName = ref('店铺成员');
const storeName = ref('当前店铺');

interface ModuleItem {
  label: string;
  icon: string;
  route: string;
}

/** 销售模块。 */
const salesItems: ModuleItem[] = [
  { label: '订单管理', icon: '/static/icons/order-list.png', route: '/pages/order/list' },
  { label: '购买意向', icon: '/static/icons/order-list.png', route: '/pages/intents/index' },
  { label: '销售单据', icon: '/static/icons/order-list.png', route: '/pages/sales/index' },
  { label: '在售商品', icon: '/static/icons/product.png', route: '/pages/products/active' },
  { label: '锁单中', icon: '/static/icons/lock.png', route: '/pages/lock/list' },
];

/** 仓库模块。 */
const warehouseItems: ModuleItem[] = [
  { label: '仓库', icon: '/static/icons/warehouse.png', route: '/pages/warehouse/list' },
];

/** 店铺模块。 */
const storeItems = computed<ModuleItem[]>(() => [
  ...(sessionStore.currentMerchant?.actorType === 'merchant_owner'
    ? [
        { label: '员工管理', icon: '/static/icons/staff.png', route: '/pages/profile/staff' },
        {
          label: '店铺设置',
          icon: '/static/icons/staff.png',
          route: '/pages/profile/contact-settings',
        },
      ]
    : []),
  { label: '商品管理', icon: '/static/icons/product.png', route: '/pages/products/index' },
  { label: '分类管理', icon: '/static/icons/inventory.png', route: '/pages/products/categories' },
]);

import { overview } from '../../api/modules/merchant.api';
const stats = ref<Awaited<ReturnType<typeof overview>>>();
async function refreshStats() {
  try {
    stats.value = await overview();
  } catch {
    stats.value = undefined;
  }
}
function handleSearch() {
  void uni.navigateTo({ url: '/pages/warehouse/list' });
}
function handleSwitchStore() {
  if (sessionStore.currentMerchant?.actorType === 'merchant_owner')
    void uni.navigateTo({ url: '/pages/profile/contact-settings' });
}
function handleModule(item: ModuleItem) {
  void uni.navigateTo({ url: item.route });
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
    void refreshStats();
    merchantName.value = sessionStore.currentMerchant?.displayName ?? '店铺成员';
    storeName.value = sessionStore.currentTenant?.name ?? '当前店铺';
  } catch {
    sessionStore.clear();
    await uni.reLaunch({ url: '/pages/auth/login' });
  } finally {
    loading.value = false;
  }
}

onPullDownRefresh(async () => {
  try {
    if (!getMerchantAccessToken()) return;
    const session = await getMerchantSession();
    sessionStore.setContext(session);
    void refreshStats();
    merchantName.value = sessionStore.currentMerchant?.displayName ?? '店铺成员';
    storeName.value = sessionStore.currentTenant?.name ?? '当前店铺';
  } finally {
    uni.stopPullDownRefresh();
  }
});
</script>

<template>
  <view class="page" :class="themeClass">
    <!-- 自定义导航：店铺 + 扫码 / 客服 / 消息 -->
    <view class="nav" :style="{ paddingTop: `${statusBarHeight}px` }">
      <view class="nav-inner">
        <view class="store-switch" @click="handleSwitchStore">
          <text class="store-name">{{ loading ? '加载中…' : storeName }}</text>
          <text
            v-if="sessionStore.currentMerchant?.actorType === 'merchant_owner'"
            class="store-arrow"
            >⌄</text
          >
        </view>
        <!-- 扫一扫 / 客服 / 消息 暂未开放（后续按真实未读数渲染红点，禁止写死数量） -->
      </view>
      <!-- 搜索 -->
      <view class="search-shell" @click="handleSearch">
        <image class="search-icon" src="/static/icons/search.png" mode="aspectFit" />
        <text class="search-placeholder">搜索商品名称、编码、SKU</text>
      </view>
    </view>

    <view class="body">
      <button class="start" @click="pos">＋ 销售开单</button>
      <view v-if="stats" class="metrics"
        ><view>今日销售 ¥{{ stats.todayAmount }} · {{ stats.todaySales }} 单</view
        ><view
          >今日线上订单 {{ stats.todayOrders }} · 待发货 {{ stats.awaitingShipment }} · 待联系
          {{ stats.newIntents }}</view
        ></view
      >
      <view v-else class="metrics" @click="refreshStats">刷新经营统计</view>
      <view class="section">
        <view class="section-head">
          <text class="section-mark" />
          <text class="section-title">销售</text>
        </view>
        <view class="card grid grid-4">
          <view
            v-for="item in salesItems"
            :key="item.label"
            class="grid-item"
            @click="handleModule(item)"
          >
            <view class="icon-wrap">
              <image class="icon-4" :src="item.icon" mode="aspectFit" />
              <view class="icon-shadow" />
            </view>
            <text class="grid-label">{{ item.label }}</text>
          </view>
        </view>
      </view>

      <!-- 仓库模块 -->
      <view class="section">
        <view class="section-head">
          <text class="section-mark" />
          <text class="section-title">仓库</text>
        </view>
        <view class="card grid grid-3">
          <view
            v-for="item in warehouseItems"
            :key="item.label"
            class="grid-item"
            @click="handleModule(item)"
          >
            <view class="icon-wrap">
              <image class="icon-3" :src="item.icon" mode="aspectFit" />
              <view class="icon-shadow" />
            </view>
            <text class="grid-label">{{ item.label }}</text>
          </view>
        </view>
      </view>

      <!-- 店铺模块 -->
      <view class="section">
        <view class="section-head">
          <text class="section-mark" />
          <text class="section-title">店铺</text>
        </view>
        <view class="card grid grid-3">
          <view
            v-for="item in storeItems"
            :key="item.label"
            class="grid-item"
            @click="handleModule(item)"
          >
            <view class="icon-wrap">
              <image class="icon-3" :src="item.icon" mode="aspectFit" />
              <view class="icon-shadow" />
            </view>
            <text class="grid-label">{{ item.label }}</text>
          </view>
        </view>
      </view>

      <view class="logout-row" @click="handleLogout">
        <text class="logout-text">退出当前账号</text>
      </view>
    </view>
  </view>
</template>

<style scoped lang="scss">
@import '../../styles/tokens.scss';

.page {
  min-height: 100vh;
  color: var(--theme-text);
  background: var(--theme-bg);
}

/* ===== 顶部导航 ===== */
.nav {
  background: var(--theme-bg);
  padding-bottom: 16rpx;
}
.nav-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 120rpx;
  padding: 0 32rpx;
}
.store-switch {
  display: flex;
  align-items: center;
  gap: 8rpx;
  max-width: 380rpx;
}
.store-name {
  overflow: hidden;
  color: var(--theme-text);
  font-family: $font-display;
  font-size: 32rpx;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.store-arrow {
  color: var(--theme-accent);
  font-size: 28rpx;
}
.search-shell {
  display: flex;
  align-items: center;
  gap: 16rpx;
  height: 76rpx;
  margin: 8rpx 32rpx 0;
  padding: 0 28rpx;
  border-radius: 999rpx;
  background: var(--theme-surface);
  box-shadow: $shadow-luxury;
}
.search-icon {
  width: 32rpx;
  height: 32rpx;
  flex-shrink: 0;
}
.search-placeholder {
  color: var(--theme-text-muted);
  font-size: 26rpx;
}

/* ===== 内容 ===== */
.body {
  padding: 8rpx 32rpx calc(48rpx + env(safe-area-inset-bottom));
}
.section {
  margin-top: 32rpx;
}
.section-head {
  display: flex;
  align-items: center;
  gap: 16rpx;
  margin-bottom: 16rpx;
}
.section-mark {
  width: 8rpx;
  height: 30rpx;
  border-radius: 999rpx;
  background: var(--theme-accent);
}
.section-title {
  color: var(--theme-text);
  font-family: $font-display;
  font-size: 34rpx;
  font-weight: 700;
}

/* ===== 卡片与宫格 ===== */
.card {
  padding: 28rpx 16rpx 12rpx;
  border-radius: $radius-card;
  background: var(--theme-surface);
  box-shadow: $shadow-luxury;
}
.grid {
  display: flex;
  flex-wrap: wrap;
}
.grid-4 .grid-item {
  width: 25%;
}
.grid-3 .grid-item {
  width: 33.3333%;
}
.grid-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12rpx;
  margin-bottom: 24rpx;
}
.icon-wrap {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  padding-bottom: 10rpx;
}
.icon-4 {
  position: relative;
  z-index: 1;
  width: 48rpx;
  height: 48rpx;
}
.icon-3 {
  position: relative;
  z-index: 1;
  width: 56rpx;
  height: 56rpx;
}
.icon-shadow {
  position: absolute;
  bottom: 0;
  left: 50%;
  transform: translateX(-50%);
  width: 66%;
  height: 12rpx;
  border-radius: 50%;
  background: rgba(28, 25, 23, 0.1);
  filter: blur(4rpx);
}
.grid-label {
  color: var(--theme-text-secondary);
  font-size: 24rpx;
}

/* ===== 退出 ===== */
.logout-row {
  padding: 40rpx 0 8rpx;
  text-align: center;
}
.logout-text {
  color: var(--theme-text-muted);
  font-size: 24rpx;
}
.start {
  background: var(--theme-accent);
  color: var(--theme-on-accent);
  font-size: 34rpx;
  border-radius: 22rpx;
}
.metrics {
  padding: 24rpx 0;
  color: var(--theme-text);
  font-size: 26rpx;
  line-height: 1.9;
}
</style>
