<!-- 入库表单图片网格：统一展示上传进度、失败重试与移除，消除 form.vue 内 5 份重复模板。 -->
<script setup lang="ts">
import type { ImageItem } from '../../types/media';

interface Props {
  items: ImageItem[];
  max: number;
}
interface Emits {
  (event: 'add'): void;
  (event: 'remove', index: number): void;
  (event: 'retry', index: number): void;
}

defineProps<Props>();
const emit = defineEmits<Emits>();
</script>

<template>
  <view class="img-grid">
    <view v-for="(img, index) in items" :key="img.path" class="img-item">
      <image class="img-preview" :src="img.path" mode="aspectFill" />
      <view v-if="img.uploading" class="img-mask">
        <text class="img-mask-text">{{
          img.progress > 0 && img.progress < 100 ? img.progress + '%' : '上传中'
        }}</text>
      </view>
      <view v-else-if="img.error" class="img-mask img-mask--error" @click.stop="emit('retry', index)">
        <text class="img-mask-text">上传失败·点此重试</text>
      </view>
      <view class="img-remove" @click.stop="emit('remove', index)">×</view>
    </view>
    <view v-if="items.length < max" class="img-add" @click="emit('add')">
      <text class="img-add-plus">＋</text>
      <text class="img-add-label">添加图片</text>
      <text class="img-add-tip">{{ items.length }}/{{ max }}</text>
    </view>
  </view>
</template>

<style scoped lang="scss">
.img-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16rpx;
}
.img-item,
.img-add {
  position: relative;
  width: 100%;
  aspect-ratio: 1;
  overflow: hidden;
  border-radius: 12rpx;
}
.img-preview {
  width: 100%;
  height: 100%;
  background: var(--theme-accent-soft);
}
.img-mask {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.4);
}
.img-mask--error {
  background: rgba(190, 18, 60, 0.72);
}
.img-mask-text {
  padding: 0 8rpx;
  color: #fff;
  font-size: 22rpx;
  text-align: center;
}
.img-remove {
  position: absolute;
  top: 6rpx;
  right: 6rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40rpx;
  height: 40rpx;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.55);
  color: #fff;
  font-size: 28rpx;
  line-height: 1;
}
.img-add {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border: 1rpx dashed rgba(180, 83, 9, 0.4);
  background: var(--theme-accent-soft);
}
.img-add-plus {
  color: var(--theme-accent);
  font-size: 56rpx;
  line-height: 1;
}
.img-add-label {
  margin-top: 10rpx;
  color: #b45309;
  font-size: 22rpx;
  font-weight: 500;
}
.img-add-tip {
  margin-top: 4rpx;
  color: var(--theme-text-muted);
  font-size: 20rpx;
}
</style>
