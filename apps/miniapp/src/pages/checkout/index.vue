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
    <text class="eyebrow">Checkout</text>
    <view class="title">确认订单</view>
    <view class="state-box">
      <AppIcon name="wallet-3-line" size="76rpx" color="var(--theme-primary)" />
      <text class="state-text">
        暂不支持在线下单和付款。请在购物袋中勾选商品，点击「联系购买」与商家确认交易。
      </text>
      <button class="state-btn" @click="open">前往购物袋</button>
    </view>
  </view>
</template>
<style scoped></style>
