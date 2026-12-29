<!--
  员工多选弹窗（仓库筛选-回收人员 / 鉴定人员）
  - u-popup bottom，高度随内容自适应
  - 标题居中 + 右侧"显示全部员工"开关 + 最右"×"关闭；左侧"清除"
  - 选项按 3 列等分网格铺开
  - includeNone：显示"未填写"选项（value='__none__'）
  - 支持搜索（工号/姓名）
-->
<script setup lang="ts">
import type { IntakeEmployeeResponse } from '@saas/contracts';
import { computed, ref, watch } from 'vue';

import { getIntakeEmployees } from '../../api/modules/intake.api';

const props = withDefaults(
  defineProps<{
    modelValue: boolean;
    title: string;
    selectedIds?: string[];
    /** 是否显示"未填写"选项（选中态为 '__none__'）。 */
    includeNone?: boolean;
  }>(),
  { selectedIds: () => [], includeNone: false },
);
const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void;
  (e: 'confirm', employeeIds: string[]): void;
}>();

const NONE = '__none__';
const employees = ref<IntakeEmployeeResponse[]>([]);
const selected = ref<string[]>([]);
const keyword = ref('');
const loading = ref(false);

const filteredEmployees = computed(() => {
  const kw = keyword.value.trim().toLowerCase();
  if (!kw) return employees.value;
  return employees.value.filter(
    (item) =>
      item.displayName.toLowerCase().includes(kw) || (item.employeeNo ?? '').toLowerCase().includes(kw),
  );
});

const allSelected = computed(() => {
  if (employees.value.length === 0) return false;
  return employees.value.every((item) => selected.value.includes(item.id));
});

async function loadEmployees(): Promise<void> {
  loading.value = true;
  try {
    employees.value = await getIntakeEmployees();
  } catch {
    employees.value = [];
    void uni.showToast({ title: '员工列表加载失败', icon: 'none' });
  } finally {
    loading.value = false;
  }
}

function toggle(id: string): void {
  selected.value = selected.value.includes(id)
    ? selected.value.filter((item) => item !== id)
    : [...selected.value, id];
}
function toggleAll(): void {
  const all = employees.value.map((item) => item.id);
  selected.value = allSelected.value
    ? selected.value.filter((id) => !all.includes(id))
    : [...new Set([...selected.value, ...all])];
}

watch(
  () => props.modelValue,
  (visible) => {
    if (!visible) return;
    selected.value = [...props.selectedIds];
    keyword.value = '';
    if (employees.value.length === 0) void loadEmployees();
  },
);

function close(): void {
  emit('update:modelValue', false);
}
function confirm(): void {
  emit('confirm', [...selected.value]);
  close();
}
function clear(): void {
  selected.value = [];
  emit('confirm', []);
  close();
}
</script>

<template>
  <u-popup
    :show="modelValue"
    mode="bottom"
    round="16"
    :safe-area-inset-bottom="true"
    @close="close"
  >
    <view class="picker">
      <view class="picker-head">
        <text class="picker-clear" @click="clear">清除</text>
        <text class="picker-title">请选择{{ title }}</text>
        <view class="picker-head-right">
          <view class="picker-all" @click="toggleAll">
            <text class="picker-all-text">显示全部员工</text>
            <view class="picker-all-box" :class="{ 'picker-all-box--on': allSelected }">
              <text v-if="allSelected" class="picker-all-check">✓</text>
            </view>
          </view>
          <text class="picker-close" @click="close">×</text>
        </view>
      </view>
      <view class="picker-search">
        <u-search
          v-model="keyword"
          placeholder="请输入搜索内容"
          shape="round"
          :clearabled="true"
          :show-action="false"
          bg-color="#F1F2F3"
          border-color="#F1F2F3"
        />
      </view>
      <scroll-view class="picker-body" scroll-y>
        <view v-if="loading" class="picker-state">加载中…</view>
        <view v-else-if="filteredEmployees.length === 0 && !includeNone" class="picker-state">暂无匹配员工</view>
        <view v-else class="option-grid">
          <text
            v-if="includeNone"
            class="option-cell"
            :class="{ 'option-cell--active': selected.includes(NONE) }"
            @click="toggle(NONE)"
          >未填写</text>
          <text
            v-for="item in filteredEmployees"
            :key="item.id"
            class="option-cell"
            :class="{ 'option-cell--active': selected.includes(item.id) }"
            @click="toggle(item.id)"
          >{{ item.displayName }}</text>
        </view>
      </scroll-view>
      <view class="picker-foot">
        <text class="picker-btn picker-btn--ghost" @click="close">取消</text>
        <text class="picker-btn picker-btn--primary" @click="confirm">确定</text>
      </view>
    </view>
  </u-popup>
</template>

<style scoped lang="scss">
@import '../../styles/tokens.scss';

.picker {
  display: flex;
  flex-direction: column;
  width: 100%;
  /* 高度随内容自适应，与 ListPicker 视觉一致 */
  max-height: 70vh;
  border-radius: 24rpx 24rpx 0 0;
  background: var(--theme-surface);
  overflow: hidden;
}
.picker-head {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 28rpx 32rpx 20rpx;
}
.picker-title {
  /* 两侧为绝对定位元素（左「清除」/ 右「显示全部员工 + ×」），限制宽度避免文字互相覆盖 */
  max-width: 250rpx;
  color: var(--theme-text);
  font-size: 30rpx;
  font-weight: 700;
  text-align: center;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.picker-clear {
  position: absolute;
  left: 32rpx;
  top: 50%;
  transform: translateY(-50%);
  color: var(--theme-text-muted);
  font-size: 26rpx;
}
.picker-head-right {
  position: absolute;
  right: 24rpx;
  top: 50%;
  transform: translateY(-50%);
  display: flex;
  align-items: center;
  gap: 12rpx;
}
.picker-all {
  display: flex;
  align-items: center;
  gap: 8rpx;
}
.picker-all-text {
  color: var(--theme-text-secondary);
  font-size: 22rpx;
  white-space: nowrap;
}
.picker-all-box {
  width: 32rpx;
  height: 32rpx;
  border: 2rpx solid var(--theme-border);
  border-radius: 6rpx;
  background: var(--theme-surface);
  text-align: center;
  line-height: 30rpx;
}
.picker-all-box--on {
  border-color: var(--theme-accent);
  background: var(--theme-accent);
}
.picker-all-check {
  color: #ffffff;
  font-size: 22rpx;
  font-weight: 700;
}
.picker-close {
  padding: 4rpx 8rpx;
  color: var(--theme-text-muted);
  font-size: 40rpx;
  line-height: 1;
}
.picker-search {
  padding: 0 24rpx 20rpx;
}
.picker-body {
  flex: 1;
  min-height: 0;
  padding: 0 24rpx;
  box-sizing: border-box;
}
.picker-state {
  padding: 48rpx 0;
  color: var(--theme-text-muted);
  font-size: 26rpx;
  text-align: center;
}
.option-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 16rpx;
  padding-bottom: 16rpx;
}
.option-cell {
  box-sizing: border-box;
  width: calc((100% - 32rpx) / 3);
  min-height: 76rpx;
  padding: 0 12rpx;
  border-radius: 10rpx;
  background: var(--theme-bg-muted);
  color: var(--theme-text-secondary);
  font-size: 25rpx;
  line-height: 76rpx;
  text-align: center;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.option-cell--active {
  background: var(--theme-accent-soft);
  color: #b45309;
  font-weight: 700;
}
.picker-foot {
  display: flex;
  gap: 20rpx;
  padding: 20rpx 32rpx;
  border-top: 1rpx solid var(--theme-border-soft);
}
.picker-btn {
  flex: 1;
  height: 80rpx;
  border-radius: 999rpx;
  font-size: 28rpx;
  font-weight: 600;
  line-height: 80rpx;
  text-align: center;
}
.picker-btn--ghost {
  border: 1rpx solid var(--theme-border);
  color: var(--theme-text-secondary);
}
.picker-btn--primary {
  background: var(--theme-accent);
  color: #ffffff;
}
</style>