<script setup lang="ts">
import { onPullDownRefresh, onShow } from '@dcloudio/uni-app';
import type { PurchaseIntentResponse, PurchaseIntentStatus } from '@saas/contracts';
import { ref } from 'vue';
import { getMyPurchaseIntents } from '../../api/modules/purchase-intent.api';
import { usePalette } from '../../theme';
import { formatCurrency } from '../../utils/product-view';

const palette = usePalette();
const list = ref<PurchaseIntentResponse[]>([]);
const loading = ref(false);
const labels: Record<PurchaseIntentStatus,string> = { new:'等待商家联系', contacted:'商家已联系', completed:'已确认成交', closed:'意向已关闭' };
function reason(item: PurchaseIntentResponse): string {
  if (item.statusReason === 'product_sold') return '该藏品已由其他客户购得';
  if (item.statusReason === 'private_sale_confirmed') return '商家已登记线下成交';
  return item.status === 'closed' ? '商家已关闭本次意向' : '请与商家在线下确认交易条件';
}
async function load(): Promise<void> {
  loading.value=true;
  try { list.value=(await getMyPurchaseIntents()).list; }
  catch (error: unknown) { void uni.showToast({ title:error instanceof Error?error.message:'加载失败', icon:'none' }); }
  finally { loading.value=false; uni.stopPullDownRefresh(); }
}
onShow(() => { void load(); });
onPullDownRefresh(() => { void load(); });
</script>
<template>
  <view class="page" :style="palette">
    <view class="notice">这里展示商家登记的联系与成交状态。平台未代收款，不提供交易担保、物流或退款承诺。</view>
    <view v-if="!loading&&!list.length" class="empty">暂无联系购买记录</view>
    <view v-for="item in list" :key="item.id" class="card">
      <image v-if="item.imageUrl" class="photo" :src="item.imageUrl" mode="aspectFill" lazy-load webp @error="item.imageUrl = null" />
      <view v-else class="photo"><view class="img-placeholder">{{ item.productName[0] }}</view></view>
      <view class="info"><view class="head"><text class="name">{{item.productName}}</text><text class="status">{{labels[item.status]}}</text></view><text class="price">{{formatCurrency(item.displayPrice)}}</text><text class="reason">{{reason(item)}}</text><text v-if="item.privateSaleReceiptNo" class="receipt">成交登记号 {{item.privateSaleReceiptNo}}</text><text class="time">{{new Date(item.updatedAt).toLocaleString()}}</text></view>
    </view>
  </view>
</template>
<style scoped lang="scss">
@use '../../styles/tokens.scss' as *;.page{min-height:100vh;padding:28rpx 28rpx 220rpx;background:var(--theme-background);box-sizing:border-box}.notice{padding:24rpx;border:1rpx solid var(--theme-primary);color:var(--muted);font-size:21rpx;line-height:1.7;background:var(--theme-surface)}.card{display:flex;gap:20rpx;margin-top:20rpx;padding:22rpx;background:var(--theme-surface)}.photo{width:150rpx;height:150rpx;flex:none;background:var(--theme-background)}.info{display:flex;min-width:0;flex:1;flex-direction:column}.head{display:flex;justify-content:space-between;gap:12rpx}.name{overflow:hidden;font-family:$font-display;font-size:25rpx;font-weight:600;text-overflow:ellipsis;white-space:nowrap}.status{flex:none;color:var(--theme-primary);font-size:19rpx}.price{margin-top:10rpx;font-family:$font-display;font-size:27rpx}.reason,.receipt,.time{margin-top:8rpx;color:var(--muted);font-size:19rpx}.receipt{color:var(--theme-primary)}.time{font-size:17rpx}.empty{padding:180rpx 0;text-align:center;color:var(--muted)}
</style>
