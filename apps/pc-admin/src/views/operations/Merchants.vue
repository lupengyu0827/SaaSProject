<script setup lang="ts">
import { ref, onMounted } from 'vue';
import type { PlatformMerchant } from '@saas/contracts';
import { merchants } from '../../api/modules/merchants';
const rows = ref<PlatformMerchant[]>([]);
const selected = ref<PlatformMerchant>();
const busy = ref(false);
const error = ref('');
const labels = { active: '启用', suspended: '停用', terminated: '已终止' };
async function run(action: () => Promise<void>) {
  if (busy.value) return;
  busy.value = true;
  error.value = '';
  try {
    await action();
  } catch (e) {
    error.value = e instanceof Error ? e.message : '操作失败，请重试';
  } finally {
    busy.value = false;
  }
}
async function load() {
  rows.value = await merchants.list();
}
function detail(id: string) {
  void run(async () => {
    selected.value = await merchants.detail(id);
  });
}
function save() {
  const row = selected.value;
  if (!row || row.status === 'terminated' || !row.name.trim()) return;
  const body = { name: row.name.trim(), updatedAt: row.updatedAt, status: row.status };
  void run(async () => {
    await merchants.update(row.id, body);
    selected.value = undefined;
    await load();
  });
}
onMounted(() => run(load));
</script>
<template>
  <el-card v-loading="busy">
    <template #header>商家管理 <el-button link @click="run(load)">刷新</el-button></template>
    <el-alert v-if="error && !selected" type="error" :title="error" />
    <el-table :data="rows">
      <el-table-column prop="name" label="商家名称" />
      <el-table-column prop="subdomain" label="子域名" />
      <el-table-column prop="planName" label="套餐" />
      <el-table-column label="状态"
        ><template #default="{ row }">{{
          labels[(row as PlatformMerchant).status]
        }}</template></el-table-column
      >
      <el-table-column label="操作"
        ><template #default="{ row }"
          ><el-button link type="primary" @click="detail(row.id)">查看详情</el-button></template
        ></el-table-column
      >
    </el-table>
    <el-dialog :model-value="!!selected" title="商家详情" @close="selected = undefined">
      <el-form
        v-if="selected"
        label-width="100px"
        :disabled="busy || selected.status === 'terminated'"
      >
        <el-form-item label="子域名">{{ selected.subdomain }}</el-form-item>
        <el-form-item label="套餐">{{ selected.planName || '未配置' }}</el-form-item>
        <el-form-item label="联系邮箱">{{ selected.contactEmail || '未登记' }}</el-form-item>
        <el-form-item label="名称"
          ><el-input v-model="selected.name" maxlength="100"
        /></el-form-item>
        <el-form-item label="状态"
          ><span v-if="selected.status === 'terminated'">已终止</span
          ><el-switch
            v-else
            v-model="selected.status"
            active-value="active"
            inactive-value="suspended"
            active-text="启用"
            inactive-text="停用"
        /></el-form-item>
        <el-alert v-if="error" type="error" :title="error" />
        <el-button type="primary" :disabled="!selected.name.trim()" @click="save">保存</el-button>
      </el-form>
    </el-dialog>
  </el-card>
</template>
