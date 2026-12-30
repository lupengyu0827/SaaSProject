<script setup lang="ts">
import { onShareAppMessage } from '@dcloudio/uni-app';
import { useStorefront } from '../../composables/use-storefront';
import { shareStore } from '../../composables/use-storefront';
import { visit } from '../../api/modules/store.api';
import { isLoggedIn } from '../../composables/use-auth';
const config = useStorefront();
import AppIcon from '../../components/AppIcon.vue';
import { usePalette } from '../../theme';

import { ref, computed } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import type { PublicProductResponse } from '@saas/contracts';
import { getProductDetail } from '../../api/modules/product.api';
import { addCartItem } from '../../api/modules/cart.api';
import { requireLogin } from '../../composables/use-auth';
import { formatCurrency, getVariantSpecText } from '../../utils/product-view';
import { demoImage } from '../../utils/catalog';
const loading = ref(true);
const saving = ref(false);
const error = ref('');
const product = ref<PublicProductResponse>();
onShareAppMessage(() => shareStore(config, product));
const failedMedia = ref<Record<string, boolean>>({});
const images = ref<string[]>([]);
const currentImage = ref(0);
const selectedSkuIndex = ref(-1);
const skus = computed(
  () => product.value?.variants.map((v) => ({ ...v, name: getVariantSpecText(v) })) || [],
);
const selected = computed(() => skus.value[selectedSkuIndex.value]);
const available = computed(() => (selected.value?.availableStockQty || 0) > 0);
function selectSku(index: number) {
  if (!saving.value && skus.value[index]?.availableStockQty) selectedSkuIndex.value = index;
}
function onSwiperChange(e: { detail: { current: number } }) {
  currentImage.value = e.detail.current;
}
function onImageError(index: number) {
  images.value[index] = '';
}
function cart() {
  void uni.switchTab({ url: '/pages/cart/index' });
}
function goBack() {
  void uni.navigateBack({ fail: () => uni.switchTab({ url: '/pages/index/index' }) });
}
onLoad((query) => {
  void loadProduct(query);
});
async function loadProduct(query?: Record<string, unknown>) {
  try {
    const id = typeof query?.id === 'string' ? query.id : '';
    if (!id) throw new Error('商品编号无效');
    const data = await getProductDetail(id);
    product.value = data;
    if (isLoggedIn()) void visit(data.id).catch(() => console.warn('足迹上报失败'));
    images.value = [
      ...new Set(
        [data.primaryImage, ...data.images.map((i) => i.url)].filter((url): url is string =>
          Boolean(url),
        ),
      ),
    ];
    if (!images.value.length && import.meta.env.VITE_USE_MOCK_DATA === 'true')
      images.value = [demoImage(id)];
    selectedSkuIndex.value = data.variants.findIndex(
      (v) => v.id === query?.variant && v.availableStockQty > 0,
    );
    if (selectedSkuIndex.value < 0)
      selectedSkuIndex.value = data.variants.findIndex((v) => v.availableStockQty > 0);
  } catch (e) {
    error.value = e instanceof Error ? e.message : '商品加载失败';
  } finally {
    loading.value = false;
  }
}
async function addToCart() {
  const sku = selected.value;
  if (saving.value || !sku || !available.value || !product.value) return;
  saving.value = true;
  try {
    const redirect =
      '/pages/product/detail?id=' +
      encodeURIComponent(product.value.id) +
      '&variant=' +
      encodeURIComponent(sku.id);
    if (!(await requireLogin({ redirect }))) return;
    await addCartItem({ variantId: sku.id, quantity: 1 });
    void uni.showToast({ title: '已加入购物车' });
  } catch (e) {
    void uni.showToast({ title: e instanceof Error ? e.message : '加购失败', icon: 'none' });
  } finally {
    saving.value = false;
  }
}

const palette = usePalette();
</script>
<template>
  <view :style="palette" class="page">
    <!-- 加载状态 -->
    <view v-if="loading" class="state-box">
      <view class="spinner"></view>
      <text class="state-text">正在加载商品详情...</text>
    </view>

    <!-- 空状态 -->
    <view v-else-if="!product" class="state-box">
      <AppIcon name="shopping-bag-3-line" size="76rpx" color="var(--theme-primary)" />
      <text class="state-text">{{ error }}</text>
      <view class="state-btn" @click="goBack">返回上一页</view>
    </view>

    <view v-else class="detail-body">
      <!-- 图片轮播 -->
      <view class="swiper-wrap">
        <swiper class="banner-swiper" @change="onSwiperChange">
          <swiper-item v-for="(img, idx) in images" :key="idx">
            <image
              v-if="img"
              class="banner-img"
              :src="img"
              mode="aspectFit"
              webp
              @error="onImageError(idx)"
            />
            <view v-else class="img-placeholder">{{ product.name[0] }}</view>
          </swiper-item>
          <swiper-item v-if="!images.length">
            <view class="img-placeholder">{{ product.name[0] }}</view>
          </swiper-item>
        </swiper>
        <view v-if="images.length > 1" class="dots">
          <view
            v-for="(img, idx) in images"
            :key="idx"
            class="dot"
            :class="{ active: idx === currentImage }"
          ></view>
        </view>
      </view>

      <!-- 价格与名称 -->
      <view class="info-card">
        <text class="eyebrow">The Collection</text>
        <text class="title">{{ product.name }}</text>
        <view class="price">{{ formatCurrency(selected?.price || product.minimumPrice) }}</view>
        <text class="spec-hint">已选规格：{{ selected?.name || '无可售规格' }}</text>
      </view>

      <!-- 规格选择 -->
      <view class="panel">
        <text class="panel-title">选择规格</text>
        <view v-if="!skus.length" class="spec-empty">暂无可选规格</view>
        <view v-else class="sku-list">
          <view
            v-for="(sku, index) in skus"
            :key="index"
            class="sku-item"
            :class="{ active: index === selectedSkuIndex }"
            @click="selectSku(index)"
          >
            {{ sku.name }}{{ sku.availableStockQty > 0 ? '' : ' · 售罄' }}
          </view>
        </view>
      </view>

      <!-- 图文详情 -->
      <view
        v-if="config?.showDescription !== false || config?.showMedia !== false"
        class="panel desc-panel"
      >
        <text class="panel-title">商品详情</text>
        <view v-if="config?.showDescription !== false && !product.description" class="spec-empty">
          暂无商品详情
        </view>
        <text v-else-if="config?.showDescription !== false" class="desc-content">
          {{ product.description }}
        </text>
        <view
          v-for="media in config?.showMedia === false ? [] : product.detailMedia"
          :key="media.assetId"
        >
          <video v-if="media.type === 'video'" class="media" :src="media.url" controls />
          <image
            v-else-if="!failedMedia[media.assetId]"
            class="media"
            :src="media.url"
            mode="widthFix"
            webp
            lazy-load
            @error="failedMedia[media.assetId] = true"
          />
          <view v-else class="media img-placeholder">图片暂不可用</view>
        </view>
      </view>
    </view>

    <!-- 底部操作栏（非 tab 导航） -->
    <view v-if="!loading && product" class="action-bar">
      <view class="action-icon" @click="cart">
        <AppIcon name="shopping-bag-3-line" />
        <text class="action-text">购物袋</text>
      </view>
      <button
        class="action-btn buy-btn"
        :disabled="!available || saving"
        :loading="saving"
        @click="addToCart"
      >
        {{ available ? '加入购物车' : '暂无库存' }}
      </button>
    </view>
  </view>
</template>
<style scoped>
.page {
  padding-top: 0;
}
.swiper-wrap {
  position: relative;
  margin: 0 -40rpx;
}
.banner-swiper {
  background: var(--theme-surface);
  height: 820rpx;
}
.banner-img {
  width: 100%;
  height: 100%;
}
.img-placeholder {
  font-size: 168rpx;
}
.dots {
  position: absolute;
  bottom: 36rpx;
  display: flex;
  width: 100%;
  justify-content: center;
  gap: 12rpx;
}
.dot {
  width: 42rpx;
  height: 4rpx;
  background: var(--theme-white);
}
.dot.active {
  background: var(--theme-ink);
}
.info-card {
  padding: 54rpx 0;
}
.title {
  margin: 16rpx 0;
}
.price {
  font-size: 42rpx;
  margin-bottom: 20rpx;
}
.sku-list {
  display: flex;
  flex-wrap: wrap;
  gap: 20rpx;
  margin-top: 28rpx;
}
.sku-item {
  padding: 16rpx 32rpx;
  border: 2rpx solid var(--line);
}
.sku-item.active {
  border-color: currentColor;
}
.desc-content {
  display: block;
  line-height: 2;
  margin-top: 28rpx;
}
.action-icon {
  text-align: center;
  width: 88rpx;
}
.action-text {
  display: block;
  font-size: 20rpx;
}
.action-btn {
  flex: 1;
  padding: 26rpx 0;
  border: 2rpx solid var(--theme-text);
}
.cart-btn {
  background: transparent;
  color: var(--theme-text);
}

.page {
  padding-bottom: 200rpx !important;
}
.media {
  height: 420rpx;
  background: var(--theme-surface);
  width: 100%;
}
.buy-btn {
  line-height: 1.6;
}
</style>
