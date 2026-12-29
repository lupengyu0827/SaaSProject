<script setup lang="ts">
import AppIcon from '../../components/AppIcon.vue';
import { usePalette } from '../../theme';
import { onShow } from '@dcloudio/uni-app';
import { requireLogin } from '../../composables/use-auth';
onShow(() => {
  void requireLogin();
});
function open() {
  void uni.switchTab({ url: '/pages/cart/index' });
}
const palette = usePalette();
</script>
<template>
  <view :style="palette" class="page">
    <text class="eyebrow">Address Book</text>
    <view class="title">收货地址</view>
    <view class="state-box">
      <AppIcon name="map-pin-line" size="76rpx" color="var(--theme-primary)" />
      <text class="state-text">暂不支持在线管理地址，请与商家确认配送信息。</text>
      <button class="state-btn" @click="open">前往购物袋</button>
    </view>
  </view>
</template>
<style scoped></style>
