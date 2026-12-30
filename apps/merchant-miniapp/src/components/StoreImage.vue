<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { storefrontAssetId } from '@saas/contracts';
import { getMerchantTenantId } from '../config/runtime';
import { absoluteMediaUrl } from '../utils/media-url';
const props = defineProps<{ value: string; label: string; compact?: boolean; local?: string }>();
const emit = defineEmits<{ choose: []; clear: [] }>();
const failed = ref(false);
const url = computed(() => {
  const id = storefrontAssetId(props.value);
  if (!id) return props.value;
  return (
    props.local ||
    absoluteMediaUrl(
      '/api/media/public/assets/' +
        id +
        '/content?tenantId=' +
        encodeURIComponent(getMerchantTenantId() || ''),
    )
  );
});
watch(url, () => {
  failed.value = false;
});
function open() {
  if (!props.value) {
    emit('choose');
    return;
  }
  const actions = ['更换图片', '移除图片'];
  if (!failed.value) actions.unshift('预览图片');
  uni.showActionSheet({
    itemList: actions,
    success: ({ tapIndex }) => {
      const action = actions[tapIndex];
      if (action === '预览图片') void uni.previewImage({ urls: [url.value] });
      else if (action === '更换图片') emit('choose');
      else if (action === '移除图片') emit('clear');
    },
  });
}
</script>
<template>
  <view class="picker" :class="{ compact }" :aria-label="label" @click="open">
    <image
      v-if="url && !failed"
      class="preview"
      mode="aspectFill"
      :src="url"
      @error="failed = true"
    />
    <template v-else
      ><image class="upload" src="/static/merchant/upload.png" /><text v-if="!compact">{{
        failed ? '加载失败，点击更换' : '上传' + label
      }}</text></template
    >
    <text v-if="value && !compact && !failed" class="edit">预览 / 更换</text>
  </view>
</template>
<style scoped>
.picker {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: var(--theme-accent-soft);
  height: 256rpx;
  border-radius: 16rpx;
  overflow: hidden;
  font-size: 24rpx;
  margin: 16rpx 0 24rpx;
  gap: 16rpx;
}
.compact {
  width: 88rpx;
  height: 88rpx;
  margin: 8rpx 0;
}
.preview {
  width: 100%;
  height: 100%;
}
.upload {
  width: 48rpx;
  height: 48rpx;
}
.edit {
  position: absolute;
  bottom: 16rpx;
  right: 16rpx;
  background: var(--theme-surface);
  border-radius: 16rpx;
  padding: 8rpx 16rpx;
}
</style>
