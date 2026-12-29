<script setup lang="ts">
import type { PrivateSaleReceiptResponse, PurchaseIntentResponse, PurchaseIntentStatus } from '@saas/contracts';
import { ElMessage } from 'element-plus';
import { computed, onMounted, ref } from 'vue';
import { listPrivateSales, listPurchaseIntents } from '../../api/modules/purchase-intent.api';

const rows = ref<PurchaseIntentResponse[]>([]);
const loading = ref(false);
const status = ref<PurchaseIntentStatus | ''>('');
const sales = ref<PrivateSaleReceiptResponse[]>([]);
const activeTab = ref('intents');
const labels: Record<PurchaseIntentStatus, string> = { new: '待联系', contacted: '已联系', completed: '已成交', closed: '已关闭' };
const abnormalCount = computed(() => rows.value.filter((item) => item.duplicateHitCount >= 3).length);

async function load(): Promise<void> {
  loading.value = true;
  try {
    const [intents, receipts] = await Promise.all([listPurchaseIntents(status.value || undefined), listPrivateSales()]);
    rows.value = intents.list;
    sales.value = receipts.list;
  }
  catch (error: unknown) { ElMessage.error(error instanceof Error ? error.message : '购买意向加载失败'); }
  finally { loading.value = false; }
}
onMounted(() => { void load(); });
</script>

<template>
  <section aria-labelledby="intent-title" class="space-y-5">
    <div>
      <h1 id="intent-title" class="text-xl font-medium text-[var(--pc-text-primary)]">购买意向监管</h1>
      <p class="mt-2 text-sm text-[var(--pc-text-secondary)]">查看商品归属、脱敏消费者与重复联系频率；此处不代表平台订单或收款。</p>
    </div>
    <div class="grid gap-4 md:grid-cols-3">
      <el-card shadow="never"><div class="text-xs text-[var(--pc-text-secondary)]">当前结果</div><div class="mt-2 text-2xl">{{rows.length}}</div></el-card>
      <el-card shadow="never"><div class="text-xs text-[var(--pc-text-secondary)]">异常高频（≥3 次）</div><div class="mt-2 text-2xl">{{abnormalCount}}</div></el-card>
      <el-card shadow="never"><div class="text-xs text-[var(--pc-text-secondary)]">监管边界</div><div class="mt-2 text-sm">不展示完整手机号 / 微信身份</div></el-card>
    </div>
    <el-tabs v-model="activeTab">
    <el-tab-pane label="购买意向" name="intents">
    <el-card shadow="never">
      <div class="mb-4 flex gap-3"><el-select v-model="status" clearable placeholder="全部状态" class="w-44" @change="load"><el-option v-for="(label,key) in labels" :key="key" :label="label" :value="key" /></el-select><el-button @click="load">刷新</el-button></div>
      <el-table v-loading="loading" :data="rows" row-key="id">
        <el-table-column prop="productCode" label="商品编码" min-width="130" />
        <el-table-column prop="productName" label="商品" min-width="220" show-overflow-tooltip />
        <el-table-column prop="displayPrice" label="展示价" width="110"><template #default="scope">¥{{scope.row.displayPrice}}</template></el-table-column>
        <el-table-column prop="consumerPhoneMasked" label="消费者" width="140"><template #default="scope">{{scope.row.consumerPhoneMasked || '未绑定手机号'}}</template></el-table-column>
        <el-table-column prop="status" label="状态" width="100"><template #default="scope"><el-tag effect="plain">{{labels[scope.row.status as PurchaseIntentStatus]}}</el-tag></template></el-table-column>
        <el-table-column prop="duplicateHitCount" label="重复点击" width="100"><template #default="scope"><span :class="scope.row.duplicateHitCount>=3?'text-red-600':''">{{scope.row.duplicateHitCount}}</span></template></el-table-column>
        <el-table-column prop="createdAt" label="创建时间" min-width="180"><template #default="scope">{{new Date(scope.row.createdAt).toLocaleString()}}</template></el-table-column>
      </el-table>
    </el-card>
    </el-tab-pane>
    <el-tab-pane label="私域销售单据" name="sales">
      <el-alert title="销售单据只证明商家登记了线下成交，不表示平台收款、担保、发货或提供退款。" type="warning" :closable="false" class="mb-4" />
      <el-table v-loading="loading" :data="sales" row-key="id">
        <el-table-column prop="saleNo" label="销售单号" min-width="180" />
        <el-table-column prop="productCode" label="商品编码" min-width="130" />
        <el-table-column prop="productName" label="商品" min-width="200" show-overflow-tooltip />
        <el-table-column prop="consumerPhoneMasked" label="消费者" width="140"><template #default="scope">{{scope.row.consumerPhoneMasked || '未绑定手机号'}}</template></el-table-column>
        <el-table-column prop="operatorName" label="操作人" width="130" />
        <el-table-column prop="inventoryTransactionId" label="出库流水" width="120" />
        <el-table-column prop="closedOtherIntentCount" label="关闭其他意向" width="130" />
        <el-table-column prop="confirmedAt" label="确认时间" min-width="180"><template #default="scope">{{new Date(scope.row.confirmedAt).toLocaleString()}}</template></el-table-column>
      </el-table>
    </el-tab-pane>
    </el-tabs>
  </section>
</template>
