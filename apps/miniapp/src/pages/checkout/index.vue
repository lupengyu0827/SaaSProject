<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import {
  offerDiscount,
  type CartItemResponse,
  type Offer,
  type OrderResponse,
} from '@saas/contracts';
import { getCart } from '../../api/modules/cart.api';
import { checkout, wallet } from '../../api/modules/store.api';
import { label } from '../../composables/use-storefront';
import { usePalette } from '../../theme';
const palette = usePalette();
const items = ref<CartItemResponse[]>([]),
  offers = ref<Offer[]>([]),
  choice = ref<Offer>(),
  address = ref(''),
  order = ref<OrderResponse>(),
  error = ref(''),
  busy = ref(false);
const subtotal = computed(() =>
  items.value.reduce((sum, i) => sum + Math.round(Number(i.lineTotal) * 100), 0),
);
const discount = computed(() => (choice.value ? offerDiscount(choice.value, subtotal.value) : 0));
const total = computed(() => ((subtotal.value - discount.value) / 100).toFixed(2));
let key = '';
async function load() {
  busy.value = true;
  error.value = '';
  choice.value = undefined;
  items.value = [];
  try {
    const [cart, coupons] = await Promise.all([getCart(), wallet()]);
    if (!cart.summary.selectedCount || cart.summary.invalidSelectedCount)
      throw new Error('请返回购物车选择可购买商品');
    items.value = cart.items.filter((i) => i.selected);
    offers.value = coupons;
    key = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
  } catch (e) {
    error.value = e instanceof Error ? e.message : '加载失败';
  } finally {
    busy.value = false;
  }
}
async function submit() {
  if (busy.value || !choice.value || !discount.value || !address.value.trim()) return;
  busy.value = true;
  error.value = '';
  try {
    order.value = await checkout({
      offerId: choice.value.id,
      variantIds: items.value.map((i) => i.variantId),
      idempotencyKey: key,
      address: address.value,
      expectedTotal: total.value,
    });
  } catch (e) {
    error.value = e instanceof Error ? e.message : '提交失败';
  } finally {
    busy.value = false;
  }
}
onMounted(load);
</script>
<template>
  <view class="sheet" :style="palette">
    <view v-if="order">
      订单 {{ order.orderNo }} 已创建 · 待付款
      <view>已抵扣 ¥{{ order.discount }}，应付 ¥{{ order.total }}</view>
      <view>请联系商家确认付款，逾期订单将释放库存和优惠券。</view>
    </view>
    <template v-else>
      <view v-if="error" @click="load">{{ error }} · 点击重新加载</view>
      <view v-if="busy">处理中…</view>
      <template v-if="items.length">
        <view v-for="i in items" :key="i.id">
          {{ i.productName }} · {{ i.specsText }} ¥{{ i.lineTotal }}
        </view>
        <view>商品合计 ¥{{ (subtotal / 100).toFixed(2) }} · 免运费</view>
        <textarea v-model="address" maxlength="300" placeholder="收件人、联系电话和详细地址" />
        <view v-if="!offers.length">暂无可用券，请前往首页领券</view>
        <view
          v-for="o in offers"
          :key="o.id"
          :class="{ active: choice?.id === o.id }"
          @click="choice = o"
        >
          {{ label(o) }} ·
          {{ offerDiscount(o, subtotal) ? (choice?.id === o.id ? '已选择' : '选择') : '未达门槛' }}
        </view>
        <view>抵扣 ¥{{ (discount / 100).toFixed(2) }} · 应付 ¥{{ total }}</view>
        <button :disabled="busy || !discount || !address.trim()" @click="submit">确认下单</button>
      </template>
    </template>
  </view>
</template>
<style scoped>
.sheet {
  background: var(--theme-background);
  color: var(--theme-text);
  min-height: 100vh;
  padding: 40rpx;
  font-size: 30rpx;
  line-height: 1.8;
}
.sheet view,
.sheet textarea {
  padding: 24rpx 0;
  border-bottom: 1rpx solid var(--line);
}
.sheet textarea {
  width: 100%;
  height: 150rpx;
}
.active {
  color: var(--theme-primary);
}
</style>
