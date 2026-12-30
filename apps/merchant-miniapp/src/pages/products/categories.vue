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
import { useAppTheme } from '../../composables/use-app-theme';
import { moveRanks } from '../../utils/category-order';
const { themeClass } = useAppTheme();
const opened = ref(false);
const rows = ref<CategoryResponse[]>([]);
const current = ref<CategoryResponse>();
const name = ref('');
const order = ref('0');
const busy = ref(false);
const error = ref('');
function edit(row?: CategoryResponse) {
  if (busy.value) return;
  opened.value = true;
  current.value = row;
  name.value = row?.name ?? '';
  order.value = String(
    row?.sortOrder ??
      Math.min(2147483647, (rows.value[rows.value.length - 1]?.sortOrder ?? -1) + 1),
  );
  void uni.pageScrollTo({ scrollTop: 0, duration: 0 });
}
async function run(write?: () => Promise<unknown>) {
  if (busy.value) return;
  busy.value = true;
  error.value = '';
  try {
    if (write) {
      await write();
      opened.value = false;
    }
    await refresh();
  } catch (e) {
    error.value = e instanceof Error ? e.message : '分类操作失败，请刷新后重试';
    void uni.showToast({ title: error.value, icon: 'none' });
  } finally {
    busy.value = false;
  }
}
async function refresh() {
  rows.value = (await listCategories())
    .filter((row) => !row.deletedAt)
    .sort((a, b) => a.sortOrder - b.sortOrder);
}
function move(i: number, step: -1 | 1) {
  const changes = moveRanks(rows.value, i, step);
  if (!changes.length) return;
  void run(async () => {
    try {
      for (const { row, sortOrder } of changes)
        await updateCategory(row.id, {
          name: row.name,
          sortOrder,
          parentId: row.parentId,
          status: row.status,
          version: row.version,
        });
    } catch (e) {
      await refresh();
      throw e;
    }
  });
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
  <view class="desk" :class="themeClass">
    <view v-if="opened" class="panel">
      <view class="heading">{{ current ? '编辑分类' : '新增分类' }}</view>
      分类名称<input v-model="name" class="field" maxlength="100" placeholder="例如 手袋" />
      排序数字<input v-model="order" class="field" type="number" placeholder="数字越小越靠前" />
      <view class="line"
        ><view class="action" @click="opened = false">取消</view
        ><button class="primary grow" :loading="busy" @click="save">保存分类</button></view
      >
    </view>
    <view v-if="error" class="error" @click="run()">{{ error }} · 点击刷新</view>
    <view class="line"
      ><text class="heading">商品分类</text
      ><text class="sub">{{ busy ? '处理中…' : rows.length + ' 个分类' }}</text></view
    >
    <view v-if="!rows.length && !busy && !error" class="panel">暂无分类，点击下方按钮添加</view>
    <view v-for="(row, i) in rows" :key="row.id" class="panel">
      <view class="line"
        ><text class="rank">{{ i + 1 }}</text
        ><text class="grow">{{ row.name }}</text
        ><text class="sub">排序 {{ row.sortOrder }}</text></view
      >
      <view class="actions" :class="{ off: busy || opened }">
        <view class="move" :class="{ off: !i }" aria-label="上移" @click="move(i, -1)"
          ><image src="/static/merchant/up.png"
        /></view>
        <view
          class="move"
          :class="{ off: i === rows.length - 1 }"
          aria-label="下移"
          @click="move(i, 1)"
          ><image src="/static/merchant/down.png"
        /></view>
        <view class="grow" /><view class="action" @click="edit(row)">编辑</view
        ><view class="action" @click="remove(row)">删除</view>
      </view></view
    >
    <view v-if="!opened" class="dock"
      ><button class="primary" :disabled="busy" @click="edit()">＋ 新增分类</button></view
    >
  </view>
</template>
<style scoped lang="scss">
@import '../../styles/merchant-manage.scss';
.rank {
  min-width: 56rpx;
  line-height: 56rpx;
  text-align: center;
  border-radius: 16rpx;
  background: var(--theme-accent-soft);
  font-weight: 600;
}
</style>
