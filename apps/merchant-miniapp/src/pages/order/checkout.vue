<script setup lang="ts">
import { onLoad } from '@dcloudio/uni-app';
import { POS_METHODS, type ProductVariantResponse, type PosSaleRequest } from '@saas/contracts';
import { ref } from 'vue';
import { getProduct } from '../../api/modules/product.api';
import { getProductReservation, listProductReservations } from '../../api/modules/reservation.api';
import { discountedPrice } from '../../utils/pos';
import { sell } from '../../api/modules/merchant.api';
import { useAppTheme } from '../../composables/use-app-theme';
const { themeClass } = useAppTheme();
const name = ref(''),
  phone = ref(''),
  amount = ref(''),
  title = ref(''),
  variant = ref<ProductVariantResponse>(),
  loading = ref(true),
  method = ref<PosSaleRequest['paymentMethod']>(),
  busy = ref(false),
  error = ref(''),
  done = ref('');
let intentId: string | undefined,
  reservationId: string | undefined,
  key = '',
  previous = '';
onLoad((q) => {
  void initialize(q as Record<string, string | undefined>);
});
async function initialize(q: Record<string, string | undefined>) {
  try {
    intentId = q?.intentId;
    reservationId = q?.reservationId;
    const p = await getProduct(String(q?.productId));
    const v = p.variants.find((i) => i.id === q?.variantId);
    if (intentId && v && v.availableStockQty < 1 && !reservationId) {
      const matches = await listProductReservations({ productId: p.id, status: 'active' });
      const match = matches.list.find((row) => row.variantId === v.id);
      if (
        match &&
        (
          await uni.showModal({
            title: '关联锁单？',
            content: match.reservationNo + ' · 请确认客户与意向一致，开单时会同时转换该锁单。',
          })
        ).confirm
      )
        reservationId = match.id;
    }
    if (!v || p.status === 'sold' || (!reservationId && v.availableStockQty < 1))
      throw new Error('商品不可售，已锁商品请从锁单开单');
    amount.value = v.price;
    if (reservationId) {
      const lock = await getProductReservation(reservationId);
      if (lock.variantId !== v.id || lock.status !== 'active')
        throw new Error('锁单已变更，请重新选择');
      amount.value = lock.expectedDealAmount ?? v.price;
      name.value = lock.customerSnapshot?.name ?? '';
      phone.value = lock.customerSnapshot?.phone ?? '';
    }
    variant.value = v;
    title.value = p.name;
  } catch (e) {
    error.value = e instanceof Error ? e.message : '加载失败';
  } finally {
    loading.value = false;
  }
}
function discount(rate: number) {
  if (variant.value) amount.value = discountedPrice(variant.value.price, rate);
}
async function submit() {
  if (busy.value || !variant.value || done.value) return;
  if (
    !method.value ||
    !/^(0|[1-9]\d{0,9})(\.\d{1,2})?$/.test(amount.value) ||
    Number(amount.value) <= 0 ||
    (phone.value && !/^1\d{10}$/.test(phone.value))
  ) {
    error.value = '请检查实收金额、手机号并选择收款方式';
    return;
  }
  const data = {
    variantId: variant.value.id,
    intentId,
    reservationId,
    phone: phone.value || undefined,
    customerName: name.value.trim() || undefined,
    amount: amount.value,
    paymentMethod: method.value,
  };
  busy.value = true;
  error.value = '';
  try {
    const ok = await uni.showModal({
      title: '确认已线下收款？',
      content: `${title.value} · ${data.paymentMethod} ¥${data.amount}。确认后商品已售并出库，关闭其他意向。平台不代收款、不提供担保或退款。`,
      confirmText: '确认开单',
    });
    if (!ok.confirm) return;
    const fingerprint = JSON.stringify(data);
    if (previous !== fingerprint) {
      previous = fingerprint;
      key = 'pos-' + Date.now() + '-' + Math.random().toString(36).slice(2);
    }
    const result = await sell({ ...data, idempotencyKey: key, declarationAcknowledged: true });
    done.value = result.receipt.saleNo;
  } catch (e) {
    error.value = e instanceof Error ? e.message : '开单失败，请重试';
  } finally {
    busy.value = false;
  }
}
function viewSales() {
  void uni.redirectTo({ url: '/pages/sales/index' });
}
</script>
<template>
  <view class="desk" :class="themeClass">
    <view v-if="loading" class="panel">正在核对商品与库存…</view>
    <view v-else-if="done" class="panel"
      ><view class="heading">已出库</view>{{ done
      }}<button class="primary" @click="viewSales">查看销售单据</button></view
    >
    <template v-else-if="variant">
      <view class="panel"
        ><view class="heading">{{ title }}</view
        ><view class="sub">{{ variant.sku }} · 标价 ¥{{ variant.price }}</view></view
      >
      <view class="panel"
        >客户资料（选填）<input
          v-model="name"
          class="field"
          placeholder="姓名"
          maxlength="60" /><input
          v-model="phone"
          class="field"
          type="number"
          maxlength="11"
          placeholder="手机号（仅保留脱敏号码）"
      /></view>
      <view class="panel"
        >实收金额（元）<input
          v-model="amount"
          class="field amount"
          type="digit"
          placeholder="输入成交价"
        /><text
          v-for="rate in [100, 95, 90, 85, 80]"
          :key="rate"
          class="choice"
          @click="discount(rate)"
          >{{ rate === 100 ? '原价' : rate / 10 + '折' }}</text
        ></view
      >
      <view class="panel"
        ><view>线下收款方式</view
        ><text
          v-for="m in POS_METHODS"
          :key="m"
          class="choice"
          :class="{ chosen: method === m }"
          @click="method = m"
          >{{ m }}</text
        ></view
      >
      <button class="primary" :disabled="busy" :loading="busy" @click="submit">
        确认开单 · ¥{{ amount }}
      </button> </template
    ><view v-if="error">{{ error }}</view></view
  >
</template>
<style scoped lang="scss">
@import '../../styles/merchant.scss';
</style>
