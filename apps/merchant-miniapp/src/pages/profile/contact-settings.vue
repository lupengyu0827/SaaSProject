<script setup lang="ts">
import type { MediaMimeType } from '@saas/contracts';
import { onMounted, ref } from 'vue';

import {
  confirmMediaUpload,
  createMediaUploadSession,
  uploadMediaFile,
} from '../../api/modules/media.api';
import { getStoreContact, saveStoreContact } from '../../api/modules/purchase-intent.api';
import { useAppTheme } from '../../composables/use-app-theme';

const { themeClass } = useAppTheme();
import { settings } from '../../api/modules/merchant.api';
const store = ref<Awaited<ReturnType<typeof settings>>>();
async function saveStore() {
  if (!store.value || busy.value) return;
  busy.value = true;
  try {
    store.value = await settings(store.value);
    void uni.showToast({ title: '店铺已保存' });
  } catch (e) {
    void uni.showToast({ title: e instanceof Error ? e.message : '保存失败', icon: 'none' });
  } finally {
    busy.value = false;
  }
}
onMounted(() => {
  void settings()
    .then((data) => {
      store.value = data;
    })
    .catch(() => uni.showToast({ title: '无法读取店主设置', icon: 'none' }));
});
const wechatId = ref('');
const qrMediaAssetId = ref('');
const qrImageUrl = ref('');
const enabled = ref(true);
const busy = ref(false);

onMounted(async () => {
  try {
    const profile = await getStoreContact();
    if (profile) {
      wechatId.value = profile.wechatId;
      qrMediaAssetId.value = profile.qrMediaAssetId;
      qrImageUrl.value = profile.qrImageUrl;
      enabled.value = profile.enabled;
    }
  } catch (error: unknown) {
    void uni.showToast({
      title: error instanceof Error ? error.message : '加载失败',
      icon: 'none',
    });
  }
});

async function chooseQr(): Promise<void> {
  if (busy.value) return;
  const chosen = await new Promise<{ tempFiles: Array<{ tempFilePath: string; size: number }> }>(
    (resolve, reject) => {
      uni.chooseMedia({
        count: 1,
        mediaType: ['image'],
        sourceType: ['album', 'camera'],
        success: (result) => resolve(result),
        fail: reject,
      });
    },
  );
  const file = chosen.tempFiles[0];
  if (!file) return;
  busy.value = true;
  try {
    const mimeType = mimeFromPath(file.tempFilePath);
    const session = await createMediaUploadSession({
      purpose: 'store_branding',
      fileName: file.tempFilePath.split('/').pop() ?? `wechat-qr.${mimeType.split('/')[1]}`,
      mimeType,
      sizeBytes: file.size,
    });
    await uploadMediaFile(session, file.tempFilePath, () => undefined).result;
    const asset = await confirmMediaUpload(session.id);
    qrMediaAssetId.value = asset.id;
    qrImageUrl.value = file.tempFilePath;
  } catch (error: unknown) {
    void uni.showToast({
      title: error instanceof Error ? error.message : '二维码上传失败',
      icon: 'none',
    });
  } finally {
    busy.value = false;
  }
}

function toggleEnabled(event: Event): void {
  const detail = (event as Event & { detail?: { value?: unknown } }).detail;
  enabled.value = detail?.value === true;
}

async function save(): Promise<void> {
  if (!wechatId.value.trim() || !qrMediaAssetId.value) {
    void uni.showToast({ title: '请填写微信号并上传二维码', icon: 'none' });
    return;
  }
  busy.value = true;
  try {
    await saveStoreContact({
      wechatId: wechatId.value.trim(),
      qrMediaAssetId: qrMediaAssetId.value,
      enabled: enabled.value,
    });
    void uni.showToast({ title: '官方微信已保存', icon: 'success' });
  } catch (error: unknown) {
    void uni.showToast({
      title: error instanceof Error ? error.message : '保存失败',
      icon: 'none',
    });
  } finally {
    busy.value = false;
  }
}

function mimeFromPath(path: string): MediaMimeType {
  const lower = path.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}
</script>

<template>
  <view class="page" :class="themeClass">
    <view v-if="store" class="card"
      ><text class="title">店铺设置</text
      ><input v-model="store.name" class="input" maxlength="100" placeholder="店铺名" /><view
        class="switch-row"
        ><text>{{ store.open ? '营业中' : '休息中 · 暂停接收新意向' }}</text
        ><switch :checked="store.open" @change="store.open = !store.open" /></view
      ><button class="save" :disabled="busy || !store.name.trim()" @click="saveStore">
        保存店铺
      </button></view
    >
    <view class="card">
      <text class="title">消费者联系微信</text>
      <text class="hint">消费者确认风险提示并创建购买意向后，才会看到这里保存的可信联系方式。</text>
      <text class="label">官方微信号</text>
      <input v-model="wechatId" class="input" maxlength="64" placeholder="请输入店铺官方微信号" />
      <text class="label">官方微信二维码</text>
      <view class="qr-box" @click="chooseQr">
        <image v-if="qrImageUrl" :src="qrImageUrl" mode="aspectFit" />
        <text v-else>{{ busy ? '上传中…' : '点击上传二维码' }}</text>
      </view>
      <view class="switch-row"
        ><text>允许消费者查看</text
        ><switch :checked="enabled" color="var(--theme-accent)" @change="toggleEnabled"
      /></view>
      <button class="save" :loading="busy" :disabled="busy" @click="save">保存官方联系方式</button>
    </view>
  </view>
</template>

<style scoped lang="scss">
@import '../../styles/tokens.scss';
.page {
  min-height: 100vh;
  padding: 32rpx;
  background: var(--theme-bg);
  box-sizing: border-box;
}
.card {
  display: flex;
  flex-direction: column;
  padding: 36rpx;
  border-radius: $radius-card;
  background: var(--theme-surface);
  box-shadow: $shadow-luxury;
}
.title {
  font-family: $font-display;
  font-size: 38rpx;
  font-weight: 700;
}
.hint {
  margin: 16rpx 0 28rpx;
  color: var(--theme-text-muted);
  font-size: 24rpx;
  line-height: 1.7;
}
.label {
  margin: 20rpx 0 12rpx;
  font-size: 25rpx;
  font-weight: 600;
}
.input {
  height: 82rpx;
  padding: 0 24rpx;
  border: 1rpx solid var(--theme-border);
  border-radius: 12rpx;
  background: var(--theme-bg);
}
.qr-box {
  display: flex;
  width: 300rpx;
  height: 300rpx;
  align-items: center;
  justify-content: center;
  border: 1rpx dashed var(--theme-accent);
  border-radius: 12rpx;
  color: var(--theme-text-muted);
  background: var(--theme-bg);
}
.qr-box image {
  width: 100%;
  height: 100%;
}
.switch-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 30rpx;
}
.save {
  width: 100%;
  height: 84rpx;
  margin-top: 36rpx;
  border: 0;
  border-radius: 8rpx;
  color: var(--theme-on-accent);
  background: var(--theme-accent);
  line-height: 84rpx;
}
.save::after {
  border: 0;
}
</style>
