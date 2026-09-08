<!--
  补充公价信息
  ─────────────────────────
  - 公价图：三段式媒体上传（创建会话 → 上传 → 确认），存 assetId/url 到 attributes
  - 品牌/系列/型号：复用 brand-directory / brand-series / brand-models 选择页回写
  - 保存：PATCH /commerce/products/:id，attributes 整体合并后提交（乐观锁 version）
-->
<script setup lang="ts">
import type { ProductResponse } from '@saas/contracts';
import { computed, reactive, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';

import { getProduct, updateProduct } from '../../api/modules/product.api';
import { createMediaUploadSession, confirmMediaUpload, uploadMediaFile } from '../../api/modules/media.api';
import { absoluteMediaUrl } from '../../utils/media-url';
import { useAppTheme } from '../../composables/use-app-theme';

const { themeClass } = useAppTheme();

interface PublicPricePayload {
  id: string;
  name: string;
  englishName: string | null;
  initial: string;
}

const product = ref<ProductResponse | null>(null);
const loading = ref(true);
const errorMessage = ref<string | null>(null);
const saving = ref(false);

const priceImage = reactive<{
  path: string;
  url: string;
  assetId: string;
  uploading: boolean;
  progress: number;
  error: boolean;
}>({ path: '', url: '', assetId: '', uploading: false, progress: 0, error: false });

const form = reactive<{
  brandId: string;
  brandName: string;
  seriesId: string;
  seriesName: string;
  modelId: string;
  modelName: string;
  officialGuidePrice: string;
}>({
  brandId: '',
  brandName: '',
  seriesId: '',
  seriesName: '',
  modelId: '',
  modelName: '',
  officialGuidePrice: '',
});


async function loadProduct(id: string): Promise<void> {
  loading.value = true;
  errorMessage.value = null;
  try {
    product.value = await getProduct(id);
    const attributes = product.value.attributes;
    form.brandId = product.value.brandId ?? '';
    form.brandName = product.value.brandId ? '已选品牌' : '';
    form.seriesId = attributes.seriesId ?? '';
    form.seriesName = attributes.seriesName ?? '';
    form.modelId = attributes.modelId ?? '';
    form.modelName = attributes.modelName ?? '';
    form.officialGuidePrice = attributes.officialGuidePrice ?? '';
    if (attributes.officialPriceImageUrl) priceImage.url = attributes.officialPriceImageUrl;
  } catch (error: unknown) {
    errorMessage.value = error instanceof Error ? error.message : '商品加载失败';
  } finally {
    loading.value = false;
  }
}

/** 上传公价图：会话 → 上传 → 确认，进度/失败可见。 */
function pickPriceImage(): void {
  if (priceImage.uploading) return;
  uni.chooseImage({
    count: 1,
    sizeType: ['compressed'],
    success: (res) => {
      const path = res.tempFilePaths[0];
      if (!path) return;
      priceImage.path = path;
      priceImage.url = path;
      priceImage.assetId = '';
      priceImage.error = false;
      void uploadPriceImage(path);
    },
  });
}

async function uploadPriceImage(path: string): Promise<void> {
  priceImage.uploading = true;
  priceImage.progress = 0;
  try {
    const fileName = path.split('/').pop() ?? `public-price-${Date.now()}.jpg`;
    const session = await createMediaUploadSession({
      purpose: 'product',
      fileName,
      mimeType: 'image/jpeg',
      sizeBytes: await new Promise<number>((resolve) => {
        uni.getFileInfo({ filePath: path, success: (r) => resolve(r.size ?? 0), fail: () => resolve(0) });
      }),
    });
    await uploadMediaFile(session, path, (progress) => {
      priceImage.progress = progress;
    }).result;
    const asset = await confirmMediaUpload(session.id);
    priceImage.assetId = asset.id;
    priceImage.url = asset.url;
  } catch {
    priceImage.error = true;
    void uni.showToast({ title: '公价图上传失败，请重试', icon: 'none' });
  } finally {
    priceImage.uploading = false;
  }
}

function chooseBrand(): void {
  void uni.navigateTo({
    url: '/pages/intake/brand-directory',
    events: {
      select: (data: PublicPricePayload) => {
        form.brandId = data.id;
        form.brandName = data.name;
        form.seriesId = '';
        form.seriesName = '';
        form.modelId = '';
        form.modelName = '';
      },
    },
  });
}
function chooseSeries(): void {
  if (!form.brandId) {
    void uni.showToast({ title: '请先选择品牌', icon: 'none' });
    return;
  }
  void uni.navigateTo({
    url: `/pages/intake/brand-series?brandId=${encodeURIComponent(form.brandId)}&brandName=${encodeURIComponent(form.brandName)}`,
    events: {
      selectSeries: (data: { id: string; name: string; brandId: string }) => {
        form.seriesId = data.id;
        form.seriesName = data.name;
        form.modelId = '';
        form.modelName = '';
      },
    },
  });
}
function chooseModel(): void {
  if (!form.seriesId) {
    void uni.showToast({ title: '请先选择系列', icon: 'none' });
    return;
  }
  void uni.navigateTo({
    url: `/pages/intake/brand-models?brandId=${encodeURIComponent(form.brandId)}&seriesId=${encodeURIComponent(form.seriesId)}`,
    events: {
      selectModel: (data: { id: string; name: string; seriesId: string | null }) => {
        form.modelId = data.id;
        form.modelName = data.name;
      },
    },
  });
}

const canSave = computed(() => Boolean(product.value) && !priceImage.uploading && !saving.value);

async function handleSave(): Promise<void> {
  const current = product.value;
  if (!current) return;
  if (!form.brandId) {
    void uni.showToast({ title: '请选择品牌', icon: 'none' });
    return;
  }
  if (priceImage.uploading) {
    void uni.showToast({ title: '公价图上传中，请稍候', icon: 'none' });
    return;
  }
  saving.value = true;
  try {
    const merged = {
      ...current.attributes,
      seriesId: form.seriesId || undefined,
      seriesName: form.seriesName || undefined,
      modelId: form.modelId || undefined,
      modelName: form.modelName || undefined,
      officialGuidePrice: form.officialGuidePrice.trim() || undefined,
      officialPriceImageUrl: priceImage.assetId ? priceImage.url : current.attributes.officialPriceImageUrl,
    };
    await updateProduct(current.id, {
      version: current.version,
      brandId: form.brandId || current.brandId,
      attributes: merged,
    });
    void uni.showToast({ title: '已保存', icon: 'success' });
    setTimeout(() => {
      void uni.navigateBack();
    }, 600);
  } catch (error: unknown) {
    void uni.showToast({
      title: error instanceof Error ? error.message : '保存失败，请重试',
      icon: 'none',
    });
  } finally {
    saving.value = false;
  }
}

onLoad((query) => {
  const id = typeof query?.id === 'string' ? query.id : '';
  if (!id) {
    errorMessage.value = '缺少商品参数';
    loading.value = false;
    return;
  }
  void loadProduct(id);
});
</script>

<template>
  <view class="page" :class="themeClass">
    <StatePanel
      v-if="loading"
      eyebrow="PREPARING"
      title="正在读取商品"
      description="正在读取商品资料，请稍候。"
    />
    <StatePanel
      v-else-if="errorMessage || !product"
      eyebrow="LOAD ERROR"
      title="商品加载失败"
      :description="errorMessage ?? '商品资料暂不可用'"
    />
    <template v-else>
      <view class="body">
        <view class="field field--stack">
          <text class="label">商品公价图</text>
          <view v-if="priceImage.url" class="price-image" @click="pickPriceImage">
            <image class="price-image-preview" :src="absoluteMediaUrl(priceImage.url)" mode="aspectFill" />
            <view v-if="priceImage.uploading" class="img-mask">
              <text class="img-mask-text">{{ priceImage.progress > 0 && priceImage.progress < 100 ? priceImage.progress + '%' : '上传中' }}</text>
            </view>
            <view v-else-if="priceImage.error" class="img-mask img-mask--error">
              <text class="img-mask-text">上传失败·点此重试</text>
            </view>
            <view class="img-remove" @click.stop="priceImage.url = ''; priceImage.assetId = ''; priceImage.path = ''">×</view>
          </view>
          <view v-else class="price-image price-image--empty" @click="pickPriceImage">
            <text class="plus">＋</text>
            <text class="empty-label">选择公价图</text>
          </view>
        </view>

        <view class="field">
          <text class="label">品牌 <text class="star">*</text></text>
          <view class="field-control">
            <view class="picker-value" :class="{ 'picker-value--empty': !form.brandId }" @click="chooseBrand">
              {{ form.brandName || '请选择品牌' }}
            </view>
          </view>
        </view>
        <view class="field">
          <text class="label">系列</text>
          <view class="field-control">
            <view class="picker-value" :class="{ 'picker-value--empty': !form.seriesId }" @click="chooseSeries">
              {{ form.seriesName || '请选择系列' }}
            </view>
          </view>
        </view>
        <view class="field">
          <text class="label">型号</text>
          <view class="field-control">
            <view class="picker-value" :class="{ 'picker-value--empty': !form.modelId }" @click="chooseModel">
              {{ form.modelName || '请选择型号' }}
            </view>
          </view>
        </view>
        <view class="field">
          <text class="label">官方指导价</text>
          <view class="field-control">
            <u-input
              v-model="form.officialGuidePrice"
              type="digit"
              placeholder="0.00"
              inputAlign="right"
              :border="false"
              placeholder-style="color:#9e9a96;"
              :custom-style="{ width: '100%', height: '80rpx', background: '#faf8f5', borderRadius: '12rpx', padding: '0 24rpx' }"
            />
          </view>
        </view>

        <view class="tips">
          <text class="tips-title">请补充完善商品品牌信息</text>
          <text class="tips-item">1、完善后将会提升商品在同行市场的曝光</text>
          <text class="tips-item">2、完善的商品信息会让商品更具有竞争力</text>
        </view>
      </view>

      <view class="footer">
        <button class="save-btn" :disabled="!canSave" :loading="saving" @click="handleSave">保存</button>
      </view>
    </template>
  </view>
</template>

<style scoped lang="scss">
@import '../../styles/tokens.scss';

.page {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  box-sizing: border-box;
  color: var(--theme-text);
  background: var(--theme-bg);
}
.body {
  flex: 1;
  padding: 24rpx 32rpx;
}
.field {
  display: flex;
  align-items: center;
  min-height: 88rpx;
  gap: 24rpx;
}
.field--stack {
  flex-direction: column;
  align-items: stretch;
  gap: 12rpx;
  padding: 16rpx 0;
}
.label {
  width: 200rpx;
  flex-shrink: 0;
  color: var(--theme-text);
  font-size: 28rpx;
}
.star {
  color: #be123c;
}
.field-control {
  flex: 1;
  min-width: 0;
}
.picker-value {
  display: block;
  min-height: 80rpx;
  box-sizing: border-box;
  padding: 0 24rpx;
  border: 1rpx solid transparent;
  border-radius: 12rpx;
  background: var(--theme-bg);
  color: var(--theme-text);
  font-size: 26rpx;
  line-height: 80rpx;
  text-align: right;
}
.picker-value::after {
  content: '›';
  margin-left: 8rpx;
  color: var(--theme-accent);
  font-size: 34rpx;
  line-height: 1;
}
.picker-value--empty {
  color: var(--theme-text-muted);
}
.price-image {
  position: relative;
  width: 200rpx;
  height: 200rpx;
  overflow: hidden;
  border-radius: 12rpx;
}
.price-image--empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border: 1rpx dashed rgba(180, 83, 9, 0.4);
  background: var(--theme-accent-soft);
}
.plus {
  color: var(--theme-accent);
  font-size: 56rpx;
  line-height: 1;
}
.empty-label {
  margin-top: 10rpx;
  color: #b45309;
  font-size: 22rpx;
}
.price-image-preview {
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
.tips {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
  margin-top: 32rpx;
  padding: 24rpx;
  border-radius: 12rpx;
  background: #fdecea;
}
.tips-title {
  color: #be123c;
  font-size: 26rpx;
  font-weight: 600;
}
.tips-item {
  color: #be123c;
  font-size: 24rpx;
  opacity: 0.85;
}
.footer {
  padding: 20rpx 32rpx calc(20rpx + env(safe-area-inset-bottom));
  border-top: 1rpx solid var(--theme-border-soft);
  background: var(--theme-surface);
}
.save-btn {
  height: 88rpx;
  border-radius: 12rpx;
  background: var(--theme-accent);
  color: #ffffff;
  font-size: 28rpx;
  font-weight: 600;
  line-height: 88rpx;
}
.save-btn::after {
  border: 0;
}
</style>
