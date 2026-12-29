<script setup lang="ts">
import AppIcon from '../../components/AppIcon.vue';
import { usePalette } from '../../theme';
import { onShow } from '@dcloudio/uni-app';
import { requireLogin } from '../../composables/use-auth';
onShow(() => {
  void requireLogin();
});
function open() {
  void uni.navigateTo({ url: '/pages/intents/index' });
}
const palette = usePalette();
</script>
<template>
  <view :style="palette" class="page">
    <text class="eyebrow">Order History</text>
    <view class="title">我的订单</view>
    <view class="state-box">
      <AppIcon name="shopping-bag-3-line" size="76rpx" color="var(--theme-primary)" />
      <text class="state-text">暂不支持在线查询订单，联系商家后可在购买意向中查看记录。</text>
      <button class="state-btn" @click="open">查看购买意向</button>
    </view>
  </view>
</template>
<style scoped></style>
