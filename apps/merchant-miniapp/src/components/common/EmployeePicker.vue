<!--
  员工选择弹窗（鉴定人员 / 销售人员共用）
  - 数据：组件内部按需拉取 GET /commerce/intake-options/employees
  - 交互：单选高亮 → 确定 emit('confirm', employee)；取消关闭
-->
<script setup lang="ts">
import type { IntakeEmployeeResponse } from '@saas/contracts';
import { onMounted, ref, watch } from 'vue';

import { getIntakeEmployees } from '../../api/modules/intake.api';

const props = withDefaults(
  defineProps<{
    /** v-model:show */
    modelValue: boolean;
    title: string;
    /** 当前选中员工 id。 */
    selectedId?: string;
  }>(),
  { selectedId: '' },
);
const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void;
  (e: 'confirm', employee: IntakeEmployeeResponse | null): void;
}>();

const employees = ref<IntakeEmployeeResponse[]>([]);
const selected = ref<string>('');
const loading = ref(false);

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

function close(): void {
  emit('update:modelValue', false);
}

function confirm(): void {
  const target = employees.value.find((item) => item.id === selected.value);
  emit('confirm', target ?? null);
  close();
}

watch(
  () => props.modelValue,
  (visible) => {
    if (!visible) return;
    selected.value = props.selectedId;
    if (employees.value.length === 0) void loadEmployees();
  },
);

onMounted(() => {
  if (props.modelValue) {
    selected.value = props.selectedId;
    void loadEmployees();
  }
});
</script>

<template>
  <view v-if="modelValue" class="picker-mask" @click.self="close">
    <view class="picker">
      <view class="picker-head">
        <text class="picker-title">{{ title }}</text>
        <text class="picker-close" @click="close">×</text>
      </view>
      <scroll-view class="picker-body" scroll-y>
        <view v-if="loading" class="picker-state">加载中…</view>
        <view v-else-if="employees.length === 0" class="picker-state">暂无员工</view>
        <view
          v-for="item in employees"
          :key="item.id"
          class="employee-row"
          :class="{ 'employee-row--active': selected === item.id }"
          @click="selected = item.id"
        >
          <text class="employee-check">{{ selected === item.id ? '✓' : '' }}</text>
          <text class="employee-no">{{ item.employeeNo || '' }}</text>
          <text class="employee-name">{{ item.displayName }}</text>
        </view>
      </scroll-view>
      <view class="picker-foot">
        <text class="picker-btn picker-btn--ghost" @click="close">取消</text>
        <text class="picker-btn picker-btn--primary" @click="confirm">确定</text>
      </view>
    </view>
  </view>
</template>

<style scoped lang="scss">
@import '../../styles/tokens.scss';

.picker-mask {
  position: fixed;
  inset: 0;
  z-index: 120;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(28, 25, 23, 0.55);
}
.picker {
  display: flex;
  flex-direction: column;
  width: 560rpx;
  max-height: 70vh;
  border-radius: 24rpx;
  background: var(--theme-surface);
  overflow: hidden;
}
.picker-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 28rpx 32rpx 16rpx;
}
.picker-title {
  color: var(--theme-text);
  font-family: $font-display;
  font-size: 32rpx;
  font-weight: 700;
}
.picker-close {
  padding: 8rpx 0 8rpx 24rpx;
  color: var(--theme-text-muted);
  font-size: 40rpx;
  line-height: 1;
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
.employee-row {
  display: flex;
  align-items: center;
  gap: 16rpx;
  padding: 22rpx 16rpx;
  border-bottom: 1rpx solid var(--theme-border-soft);
}
.employee-row--active {
  background: var(--theme-accent-soft);
}
.employee-check {
  width: 32rpx;
  color: var(--theme-accent);
  font-size: 28rpx;
  font-weight: 700;
}
.employee-no {
  color: var(--theme-text-muted);
  font-family: $font-mono;
  font-size: 24rpx;
}
.employee-name {
  flex: 1;
  color: var(--theme-text);
  font-size: 28rpx;
}
.picker-foot {
  display: flex;
  gap: 20rpx;
  padding: 20rpx 32rpx calc(20rpx + env(safe-area-inset-bottom));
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
