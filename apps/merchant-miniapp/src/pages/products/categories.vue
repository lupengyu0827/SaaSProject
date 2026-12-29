<script setup lang="ts">
import { ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import type { CategoryResponse } from '@saas/contracts';
import {
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} from '../../api/modules/product.api';
const rows = ref<CategoryResponse[]>([]);
const current = ref<CategoryResponse>();
const name = ref('');
const order = ref('0');
const busy = ref(false);
const error = ref('');
function edit(row?: CategoryResponse) {
  current.value = row;
  name.value = row?.name ?? '';
  order.value = String(row?.sortOrder ?? 0);
  void uni.pageScrollTo({ scrollTop: 0, duration: 0 });
}
async function run(write?: () => Promise<unknown>) {
  if (busy.value) return;
  busy.value = true;
  error.value = '';
  try {
    if (write) {
      await write();
      edit();
    }
    rows.value = (await listCategories()).filter((row) => !row.deletedAt);
  } catch (e) {
    error.value = e instanceof Error ? e.message : '分类操作失败，请刷新后重试';
  } finally {
    busy.value = false;
  }
}
function save() {
  const row = current.value;
  const data = { name: name.value.trim(), sortOrder: Number(order.value) };
  if (!data.name || !/^\d+$/.test(order.value) || data.sortOrder > 2147483647) {
    error.value = '请输入分类名称和有效的非负整数排序';
    return;
  }
  void run(() =>
    row
      ? updateCategory(row.id, {
          ...data,
          status: row.status,
          parentId: row.parentId,
          version: row.version,
        })
      : createCategory(data),
  );
}
function remove(row: CategoryResponse) {
  uni.showModal({
    title: '删除分类',
    content: '确认删除「' + row.name + '」？',
    success: (result) => {
      if (result.confirm) void run(() => deleteCategory(row.id));
    },
  });
}
onLoad(() => {
  void run();
});
</script>
<template>
  <view class="categories">
    <text>{{ current ? '编辑分类' : '新增分类' }}</text>
    <up-input v-model="name" maxlength="100" placeholder="分类名称" />
    <text>排序（数字越小越靠前）</text>
    <up-input v-model="order" type="number" />
    <up-button type="primary" :loading="busy" @click="save">保存</up-button>
    <up-button v-if="current" @click="edit()">取消编辑</up-button>
    <view v-if="error" @click="run()">{{ error }} · 点击刷新</view>
    <view v-for="row in rows" :key="row.id" class="row">
      <text>{{ row.sortOrder }} · {{ row.name }}</text>
      <up-button size="small" @click="edit(row)">编辑</up-button>
      <up-button size="small" @click="remove(row)">删除</up-button>
    </view>
  </view>
</template>
<style scoped>
.categories {
  padding: 36rpx;
  display: flex;
  flex-direction: column;
  gap: 24rpx;
  color: var(--theme-text);
}
.row {
  display: grid;
  grid-template-columns: 1fr 120rpx 120rpx;
  gap: 12rpx;
  align-items: center;
  padding: 24rpx 0;
  border-top: 1rpx solid var(--theme-primary);
}
</style>
