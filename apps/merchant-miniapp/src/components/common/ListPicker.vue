<!--
  通用单选列表弹窗（品牌 / 回收类型 / 临时仓 / 商品位置共用）
  - u-popup bottom，高度随内容自适应（不强制撑满）
  - 标题居中 + 右侧关闭；标题左侧保留「清除」
  - options：Array<{ id: string; name: string }>
  - searchable：顶部搜索框按名称过滤
  - 选项按 3 列等分网格铺开，再点已选项可取消
-->
<script setup lang="ts">
import { computed, ref, watch } from 'vue';

import type { ListPickerOption } from './list-picker.types';

const props = withDefaults(
  defineProps<{
    modelValue: boolean;
    title: string;
    options: ListPickerOption[];
    selectedId?: string;
    searchable?: boolean;
    allowClear?: boolean;
  }>(),
  { selectedId: '', searchable: true, allowClear: true },
);
const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void;
  (e: 'confirm', option: ListPickerOption | null): void;
}>();

const selected = ref('');
const keyword = ref('');

const filteredOptions = computed(() => {
  const kw = keyword.value.trim().toLowerCase();
  if (!kw) return props.options;
  return props.options.filter((item) => item.name.toLowerCase().includes(kw));
});

watch(
  () => props.modelValue,
  (visible) => {
    if (!visible) return;
    selected.value = props.selectedId;
    keyword.value = '';
  },
);

function close(): void {
  emit('update:modelValue', false);
}
function confirm(): void {
  const target = props.options.find((item) => item.id === selected.value);
  emit('confirm', target ?? null);
  close();
}
function clear(): void {
  selected.value = '';
  emit('confirm', null);
  close();
}
/** 再点已选项视为取消选择（等价于清除该筛选项）。 */
function toggle(id: string): void {
  selected.value = selected.value === id ? '' : id;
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
        <text v-if="allowClear" class="picker-clear" @click="clear">清除</text>
        <text class="picker-title">请选择{{ title }}</text>
        <text class="picker-close" @click="close">×</text>
      </view>
      <view v-if="searchable" class="picker-search">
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
        <view v-if="filteredOptions.length === 0" class="picker-state">暂无匹配选项</view>
        <view v-else class="option-grid">
          <text
            v-for="option in filteredOptions"
            :key="option.id"
            class="option-cell"
            :class="{ 'option-cell--active': selected === option.id }"
            @click="toggle(option.id)"
          >{{ option.name }}</text>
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
  /* 高度随内容自适应：选项少时不强行撑满 */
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
