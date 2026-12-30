<script setup lang="ts">
import { ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import type { OrderResponse, ShipmentResponse } from '@saas/contracts';
import { order, shipments, ship } from '../../api/modules/merchant.api';
import { useAppTheme } from '../../composables/use-app-theme';
import { orderLabels } from '../../utils/order-labels';
const { themeClass } = useAppTheme();
const item = ref<OrderResponse>(),
  records = ref<ShipmentResponse[]>([]),
  busy = ref(false),
  carrier = ref(''),
  tracking = ref(''),
  error = ref('');
let id = '';
async function load() {
  error.value = '';
  item.value = undefined;
  try {
    const [row, history] = await Promise.all([order(id), shipments(id)]);
    item.value = row;
    records.value = history;
  } catch (e) {
    error.value = e instanceof Error ? e.message : '订单加载失败';
  }
}
onLoad((q) => {
  id = String(q?.id);
  void load();
});
async function send() {
  if (busy.value || !carrier.value.trim() || !tracking.value.trim()) return;
  busy.value = true;
  try {
    if (
      !(
        await uni.showModal({
          title: '确认发出剩余商品？',
          content: carrier.value + ' ' + tracking.value,
        })
      ).confirm
    )
      return;
    await ship(id, {
      carrierCode: carrier.value.trim(),
      carrierName: carrier.value.trim(),
      trackingNo: tracking.value.trim(),
    });
    await load();
  } catch (e) {
    error.value = e instanceof Error ? e.message : '发货失败';
  } finally {
    busy.value = false;
  }
}
</script>
<template>
  <view class="desk" :class="themeClass"
    ><view v-if="error" @click="load()">{{ error }} · 刷新</view>
    <template v-if="item"
      ><view class="panel"
        ><view class="heading">{{ orderLabels[item.status] }}</view
        >{{ item.orderNo
        }}<view class="sub">{{ new Date(item.createdAt).toLocaleString() }}</view></view
      >
      <view class="panel"
        ><view v-for="line in item.items" :key="line.id"
          >{{ line.productName }} · {{ line.sku }} × {{ line.quantity }} ¥{{ line.lineTotal }}</view
        ><view class="amount">合计 ¥{{ item.total }}</view
        ><view>收货信息</view
        ><view v-for="(value, key) in item.shippingAddress as Record<string, string>" :key="key">{{
          value
        }}</view
        >{{ item.remark }}</view
      >
      <view v-for="s in records" :key="s.id" class="panel"
        >{{ s.carrierName }} · {{ s.trackingNo
        }}<view class="sub"
          >{{ s.status === 'delivered' ? '已签收' : '已发货' }} ·
          {{ new Date(s.shippedAt).toLocaleString() }}</view
        ></view
      >
      <view v-if="item.status === 'paid'" class="panel"
        ><input v-model="carrier" class="field" maxlength="40" placeholder="物流公司" /><input
          v-model="tracking"
          class="field"
          maxlength="100"
          placeholder="运单号"
        /><button
          class="primary"
          :disabled="busy || !carrier.trim() || !tracking.trim()"
          @click="send"
        >
          确认发货
        </button></view
      >
    </template></view
  >
</template>
<style scoped lang="scss">
@import '../../styles/merchant.scss';
</style>
