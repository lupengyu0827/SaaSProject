<script setup lang="ts">
import { syncTab } from '../../utils/tab-bar';
import AppIcon from '../../components/AppIcon.vue';
import { savedTheme, themes, usePalette } from '../../theme';

import { onShow } from '@dcloudio/uni-app';
import { computed, ref } from 'vue';
import { requireLogin } from '../../composables/use-auth';

const palette = usePalette();
const loading = ref(true);
async function bootstrap() {
  loading.value = !(await requireLogin());
}
onShow(() => {
  syncTab(3);
  void bootstrap();
});
function open(path: string) {
  void uni.navigateTo({ url: '/pages/' + path + '/index' });
}
function intents() {
  open('intents');
}
const isDark = computed(
  () => palette.value['--theme-background'] === themes.dark['--theme-background'],
);

function toggleTheme() {
  uni.setStorageSync('theme', isDark.value ? 'light' : 'dark');
  palette.value = savedTheme();
}
const menuList = [
  { label: '购买意向', icon: 'shopping-bag-3-line', path: 'intents' },
  { label: '收货地址', icon: 'map-pin-line', path: 'address' },
];
const orderEntries = ref([
  { label: '待付款', icon: 'wallet-3-line' },
  { label: '待发货', icon: 'shopping-bag-3-line' },
  { label: '待收货', icon: 'truck-line' },
  { label: '售后', icon: 'shield-check-line' },
]);
</script>
<template>
  <view :style="palette" class="page">
    <!-- 加载状态 -->
    <view v-if="loading" class="state-box">
      <view class="spinner"></view>
      <text class="state-text">加载中...</text>
    </view>

    <view v-else class="profile-body">
      <!-- 用户信息区 -->
      <view class="user-card" @click="intents">
        <view class="avatar"><AppIcon name="user-3-line" size="58rpx" /></view>
        <view class="user-info">
          <text class="nickname font-serif-display">我的账户</text>
          <text class="user-tip">已登录 · 查看购买意向</text>
        </view>
        <AppIcon name="arrow-right-s-line" size="32rpx" />
      </view>

      <!-- 订单状态入口行 -->
      <view class="panel">
        <view class="panel-head">
          <text class="panel-title">我的订单</text>
          <text class="panel-more" @click="open('orders')">
            全部订单
            <AppIcon name="arrow-right-s-line" size="24rpx" />
          </text>
        </view>
        <view v-if="!orderEntries.length" class="state-box state-inline">
          <text class="state-text">暂无订单入口</text>
        </view>
        <view v-else class="order-row">
          <view
            v-for="item in orderEntries"
            :key="item.label"
            class="order-entry"
            @click="open('orders')"
          >
            <view class="order-icon"><AppIcon :name="item.icon" /></view>
            <text class="order-label">{{ item.label }}</text>
          </view>
        </view>
      </view>

      <view class="eyebrow">My Account</view>
      <view class="panel">
        <view v-if="!menuList.length" class="state-box state-inline">
          <text class="state-text">暂无功能项</text>
        </view>
        <view v-else>
          <view
            v-for="(item, index) in menuList"
            :key="item.label"
            class="menu-item"
            :class="{ 'menu-item-last': index === menuList.length - 1 }"
            @click="open(item.path)"
          >
            <view class="menu-icon"><AppIcon :name="item.icon" /></view>
            <text class="menu-label">{{ item.label }}</text>
            <AppIcon name="arrow-right-s-line" size="32rpx" />
          </view>
        </view>
      </view>

      <!-- 深色模式开关 -->
      <view class="panel">
        <view class="menu-item menu-item-last">
          <view class="menu-icon"><AppIcon name="sparkling-line" /></view>
          <text class="menu-label">深色模式</text>
          <view class="switch-track" :class="{ on: isDark }" @click="toggleTheme">
            <view class="switch-thumb"></view>
          </view>
        </view>
      </view>
    </view>
  </view>
</template>
<style scoped>
.user-card,
.menu-item,
.order-row {
  display: flex;
  align-items: center;
  gap: 24rpx;
}
.user-card {
  background: linear-gradient(120deg, var(--theme-ink), var(--theme-brown) 70%, var(--theme-taupe));
  color: var(--theme-white);
  padding: 80rpx 36rpx;
  margin-bottom: 36rpx;
}
.avatar {
  border: 1rpx solid var(--theme-primary);
  padding: 28rpx;
  display: flex;
  border-radius: 50%;
}
.nickname {
  display: block;
  font-size: 44rpx;
}
.user-tip {
  font-size: 22rpx;
  color: var(--theme-cream);
}
.user-info,
.menu-label {
  flex: 1;
}
.order-row {
  justify-content: space-around;
  padding: 54rpx 0;
  text-align: center;
  font-size: 24rpx;
}
.order-icon {
  margin-bottom: 14rpx;
}
.eyebrow {
  margin-bottom: 20rpx;
}
.menu-item {
  padding: 28rpx 0;
  border-bottom: 1rpx solid var(--line);
}
.menu-item-last {
  border: none;
}
.menu-icon {
  color: var(--theme-primary);
}
.switch-track {
  width: 80rpx;
  padding: 6rpx;
  background: var(--muted);
  border-radius: 48rpx;
}
.switch-thumb {
  width: 36rpx;
  height: 36rpx;
  background: var(--theme-white);
  border-radius: 50%;
}
.on {
  background: var(--theme-primary);
}
.on .switch-thumb {
  margin-left: 44rpx;
}

.page {
  padding-bottom: calc(220rpx + env(safe-area-inset-bottom)) !important;
}
</style>
