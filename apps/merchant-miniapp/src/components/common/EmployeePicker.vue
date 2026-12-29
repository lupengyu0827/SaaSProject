<!--
  员工单选弹窗（鉴定人员 / 销售人员 / 锁单人员筛选共用）
  - u-popup bottom，高度随内容自适应
  - 标题居中 + 右侧关闭；左侧"清除"
  - 数据：组件内部按需拉取 GET /commerce/intake-options/employees
  - 交互：单选高亮 → 确定 emit('confirm', employee)
  - searchable：顶部搜索框按工号/姓名过滤
  - 选项按 3 列等分网格铺开，再点已选项可取消
-->
<script setup lang="ts">
import type { IntakeEmployeeResponse } from '@saas/contracts';
import { computed, onMounted, ref, watch } from 'vue';

import { getIntakeEmployees } from '../../api/modules/intake.api';

const props = withDefaults(
  defineProps<{
    /** v-model:show */
    modelValue: boolean;
    title: string;
    /** 当前选中员工 id。 */
    selectedId?: string;
    /** 是否显示顶部搜索框（按工号/姓名过滤）。 */
    searchable?: boolean;
    /** 是否允许清除选中（筛选场景）。 */
    allowClear?: boolean;
  }>(),
  { selectedId: '', searchable: true, allowClear: true },
);
const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void;
  (e: 'confirm', employee: IntakeEmployeeResponse | null): void;
}>();

const employees = ref<IntakeEmployeeResponse[]>([]);
const selected = ref<string>('');
const loading = ref(false);
const keyword = ref('');

const filteredEmployees = computed(() => {
  const kw = keyword.value.trim().toLowerCase();
  if (!kw) return employees.value;
  return employees.value.filter(
    (item) =>
      item.displayName.toLowerCase().includes(kw) || (item.employeeNo ?? '').toLowerCase().includes(kw),
  );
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

function close(): void {
  emit('update:modelValue', false);
}

function confirm(): void {
  const target = employees.value.find((item) => item.id === selected.value);
  emit('confirm', target ?? null);
  close();
}

function clear(): void {
  selected.value = '';
  emit('confirm', null);
  close();
}

/** 再点已选项视为取消选择。 */
function toggle(id: string): void {
  selected.value = selected.value === id ? '' : id;
}

watch(
  () => props.modelValue,
  (visible) => {
    if (!visible) return;
    selected.value = props.selectedId;
    keyword.value = '';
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
  <u-popup
    :show="modelValue"
    mode="bottom"
    round="16"
    :safe-area-inset-bottom="true"
    @close="close"
  >
    <view class="picker">
      <view class="picker-head">
        <text v-if="allowClear" class="picker-clear" @click="clear">清除</text>
        <text class="picker-title">请选择{{ title }}</text>
        <text class="picker-close" @click="close">×</text>
      </view>
      <view v-if="searchable" class="picker-search">
        <u-search
          v-model="keyword"
          placeholder="搜索工号 / 姓名"
          shape="round"
          :clearabled="true"
          :show-action="false"
          bg-color="#F1F2F3"
          border-color="#F1F2F3"
        />
      </view>
      <scroll-view class="picker-body" scroll-y>
        <view v-if="loading" class="picker-state">加载中…</view>
        <view v-else-if="filteredEmployees.length === 0" class="picker-state">暂无匹配员工</view>
        <view v-else class="option-grid">
          <text
            v-for="item in filteredEmployees"
            :key="item.id"
            class="option-cell"
            :class="{ 'option-cell--active': selected === item.id }"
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
  /* 高度随内容自适应，与 ListPicker / EmployeeMultiPicker 视觉一致 */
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
  max-width: 70%;
  color: var(--theme-text);
  font-size: 32rpx;
  font-weight: 700;
  text-align: center;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.picker-close {
  position: absolute;
  right: 24rpx;
  top: 50%;
  transform: translateY(-50%);
  padding: 8rpx 16rpx;
  color: var(--theme-text-muted);
  font-size: 40rpx;
  line-height: 1;
}
.picker-clear {
  position: absolute;
  left: 32rpx;
  top: 50%;
  transform: translateY(-50%);
  color: var(--theme-text-muted);
  font-size: 26rpx;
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
  /* 安全区内边距由 u-popup 统一处理 */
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