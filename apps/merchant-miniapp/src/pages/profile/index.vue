<script setup lang="ts">
import { onShow } from '@dcloudio/uni-app';
import { computed, ref } from 'vue';

import { getMerchantSession, logoutMerchant } from '../../api/modules/auth.api';
import { catalogTools, campaign, ownerTools, navigateTool } from '../../utils/merchant-menu';
import { getMerchantAccessToken } from '../../config/runtime';
import { useAppTheme } from '../../composables/use-app-theme';
import { useMerchantSessionStore } from '../../stores/use-merchant-session-store';

const { themeClass } = useAppTheme();
const sessionStore = useMerchantSessionStore();
const statusBarHeight = uni.getSystemInfoSync().statusBarHeight ?? 20;
const isOwner = computed(() => sessionStore.currentMerchant?.actorType === 'merchant_owner');
const storeName = ref('当前店铺');
const merchantName = computed(() => sessionStore.currentMerchant?.displayName ?? '店铺成员');

const menu = computed(() => [
  campaign,
  ...catalogTools.slice(2),
  ...(isOwner.value ? ownerTools : []),
]);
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
  } catch {
    sessionStore.clear();
    await uni.reLaunch({ url: '/pages/auth/login' });
  }
}
</script>

<template>
  <view class="page" :class="themeClass" :style="{ paddingTop: statusBarHeight + 'px' }">
    <view class="nav">我的</view>
    <view class="identity card ink">
      <view class="avatar">{{ storeName.slice(0, 1) }}</view>
      <view class="info"
        ><view class="truncate name">{{ storeName }}</view
        ><view class="truncate">{{ merchantName }}</view></view
      >
      <text v-if="sessionStore.currentMerchant" class="role">{{ isOwner ? '店主' : '员工' }}</text>
    </view>
    <view class="title">店铺管理</view>
    <view class="card list">
      <view
        v-for="item in menu"
        :key="item.route"
        class="row"
        hover-class="pressed"
        @click="navigateTool(item)"
      >
        <image :src="item.icon" />
        <view class="info"
          >{{ item.label
          }}<view v-if="item.route === campaign.route" class="hint"
            >分组、装修、优惠券、热搜、分享与足迹</view
          ></view
        >
        <text class="arrow">›</text>
      </view>
    </view>
    <view class="logout card" hover-class="pressed" @click="handleLogout">退出当前账号</view>
  </view>
</template>
<style scoped lang="scss">
@import '../../styles/merchant-home.scss';
.identity,
.row {
  display: flex;
  align-items: center;
  gap: 24rpx;
}
.identity {
  padding: 40rpx 32rpx;
}
.avatar {
  width: 96rpx;
  line-height: 96rpx;
  text-align: center;
  border-radius: 50%;
  background: var(--theme-accent-soft);
  color: var(--theme-text);
  font-size: 40rpx;
}
.info {
  min-width: 0;
  flex: 1;
}
.name {
  font-size: 34rpx;
  font-weight: 600;
  margin-bottom: 8rpx;
}
.role {
  color: var(--theme-accent);
  border: 1px solid currentColor;
  padding: 4rpx 16rpx;
  border-radius: 32rpx;
  font-size: 24rpx;
}
.list {
  padding: 0 28rpx;
}
.row {
  font-size: 28rpx;
  padding: 28rpx 0;
  min-height: 108rpx;
}
.row + .row {
  border-top: 1px solid var(--theme-border-soft);
}
.row image {
  width: 44rpx;
  height: 44rpx;
}
.hint {
  color: var(--theme-text-secondary);
  font-size: 24rpx;
  margin-top: 8rpx;
}
.logout {
  color: var(--theme-danger);
}
</style>
