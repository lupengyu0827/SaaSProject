<!-- L'ARCHIVE 单品档案：按 Stitch「单品详情与立即购买」长页还原。 -->
<script setup lang="ts">
import { onLoad, onShow } from '@dcloudio/uni-app';
import { ProductLifecycleErrorCode, type PublicProductResponse } from '@saas/contracts';
import { computed, ref, shallowRef } from 'vue';
import { getProductDetail } from '../../api/modules/product.api';
import { addPublicProductToCart } from '../../api/modules/cart.api';
import { ApiClientError } from '../../api/errors';
import StatePanel from '../../components/common/StatePanel.vue';
import { useAppTheme } from '../../composables/use-app-theme';
import { useSafeArea } from '../../composables/use-safe-area';
import {
  formatCurrencyCompact,
  getPrimaryImage,
  productBrandLine,
  productConditionLabel,
} from '../../utils/product-view';
const { themeClass } = useAppTheme();
const { statusBarHeight, capsuleWidth, capsuleRightGap } = useSafeArea();
const product = shallowRef<PublicProductResponse | null>(null);
const isLoading = ref(true);
const errorMessage = ref<string | null>(null);
const activeImage = ref(0);
const productId = ref('');
const availability = ref<'available' | 'out_of_stock' | 'unlisted' | 'sold'>('available');
const refreshError = ref<string | null>(null);
const rightInset = computed(() => capsuleWidth + capsuleRightGap + 8);
const gallery = computed(() => {
  if (!product.value) return [];
  const media = product.value.detailMedia
    .filter((item) => item.type === 'image')
    .map((item) => item.url);
  const images = product.value.images.map((item) => item.url);
  return Array.from(
    new Set(
      [getPrimaryImage(product.value), ...images, ...media].filter((item): item is string =>
        Boolean(item),
      ),
    ),
  );
});
const price = computed(() =>
  product.value ? formatCurrencyCompact(product.value.minimumPrice) : '',
);
const isPurchasable = computed(() => Boolean(product.value) && availability.value === 'available');
const availabilityMessage = computed(() => {
  if (availability.value === 'sold') return '该藏品已经售出，无法再次购买';
  if (availability.value === 'unlisted') return '该藏品已由商家下架，暂不可购买';
  if (availability.value === 'out_of_stock') return '该藏品当前无可售库存';
  return '';
});
const unavailableTitle = computed(() =>
  availability.value === 'sold'
    ? '藏品已售出'
    : availability.value === 'unlisted'
      ? '藏品已下架'
      : '暂时无法查看藏品',
);
const params = computed(() => {
  const a = product.value?.attributes;
  if (!a) return [];
  return [
    ['工坊年刻', a.year ? `${a.year}年` : '以实物档案为准'],
    ['皮质材质', a.material ?? '以实物档案为准'],
    ['五金 / 颜色', a.color ?? '以实物档案为准'],
    ['尺寸', a.size ?? '以实物档案为准'],
    ['配件清单', a.accessories?.length ? a.accessories.join('、') : '以实物档案为准'],
    ['鉴定状态', a.authenticityStatus === 'authenticated' ? '已完成鉴定' : '待进一步核验'],
    ['鉴定证书', a.appraisalCertificateNo ?? '暂未登记'],
  ];
});
async function loadProduct(id: string, preserveCurrent = false): Promise<void> {
  if (!preserveCurrent) {
    isLoading.value = true;
    errorMessage.value = null;
  }
  refreshError.value = null;
  try {
    product.value = await getProductDetail(id);
    availability.value = product.value.availableStockQty > 0 ? 'available' : 'out_of_stock';
  } catch (error: unknown) {
    if (error instanceof ApiClientError && error.code === ProductLifecycleErrorCode.PUBLIC_SOLD) {
      availability.value = 'sold';
      if (!preserveCurrent) errorMessage.value = error.message;
    } else if (
      error instanceof ApiClientError &&
      error.code === ProductLifecycleErrorCode.PUBLIC_UNLISTED
    ) {
      availability.value = 'unlisted';
      if (!preserveCurrent) errorMessage.value = error.message;
    } else if (preserveCurrent && product.value) {
      refreshError.value = error instanceof Error ? error.message : '商品状态刷新失败';
    } else {
      errorMessage.value = error instanceof Error ? error.message : '加载商品详情失败';
    }
  } finally {
    if (!preserveCurrent) isLoading.value = false;
  }
}
function back(): void {
  if (getCurrentPages().length > 1) void uni.navigateBack();
  else void uni.switchTab({ url: '/pages/category/index' });
}
function openCart(): void {
  void uni.switchTab({ url: '/pages/cart/index' });
}
function unavailable(label: string): void {
  void uni.showToast({ title: `${label}待接入`, icon: 'none' });
}
async function handlePurchase(label: string): Promise<void> {
  if (!isPurchasable.value) {
    void uni.showToast({ title: availabilityMessage.value || '该藏品暂不可购买', icon: 'none' });
    return;
  }
  if (!product.value) return;
  try {
    await addPublicProductToCart(product.value);
    if (label === '立即购买') void uni.switchTab({ url: '/pages/cart/index' });
    else void uni.showToast({ title: '已加入购物车', icon: 'success' });
  } catch (error: unknown) {
    void uni.showToast({ title: error instanceof Error ? error.message : '加购失败，请重试', icon: 'none' });
  }
}
function retryAvailability(): void {
  if (productId.value) void loadProduct(productId.value, Boolean(product.value));
}
onLoad((query) => {
  const id = typeof query?.id === 'string' ? query.id : '';
  productId.value = id;
  if (id) void loadProduct(id);
  else {
    isLoading.value = false;
    errorMessage.value = '商品编号无效';
  }
});
onShow(() => {
  if (product.value && productId.value) void loadProduct(productId.value, true);
});
</script>
<template>
  <view class="page" :class="themeClass">
    <template v-if="product">
      <view class="status" :style="{ height: `${statusBarHeight}px` }" />
      <view class="header" :style="{ paddingRight: `${rightInset}px` }">
        <view class="icon-btn" @click="back">‹</view>
        <text class="header-title">商品详情</text>
        <view class="actions">
          <view class="icon-btn" @click="unavailable('分享')">↗</view>
          <view class="icon-btn cart" @click="openCart">
            <image src="/static/archive/icons/shopping-bag.png" mode="aspectFit" />
          </view>
        </view>
      </view>
      <swiper
        class="hero"
        :current="activeImage"
        circular
        @change="activeImage = $event.detail.current"
      >
        <swiper-item v-for="image in gallery" :key="image">
          <image class="hero-image" :src="image" mode="aspectFill" />
        </swiper-item>
        <swiper-item v-if="!gallery.length"><view class="hero-image empty">L</view></swiper-item>
      </swiper>
      <view class="counter">{{ activeImage + 1 }}/{{ Math.max(gallery.length, 1) }}</view>
      <scroll-view v-if="gallery.length > 1" class="thumb-scroll" scroll-x :show-scrollbar="false">
        <view class="thumb-row">
          <image
            v-for="(image, index) in gallery"
            :key="image"
            class="thumb"
            :class="{ active: index === activeImage }"
            :src="image"
            mode="aspectFill"
            @click="activeImage = index"
          />
        </view>
      </scroll-view>
      <view class="essential">
        <view class="price-line">
          <text class="price">{{ price }}</text>
          <text class="delivery">顺丰保价包邮</text>
        </view>
        <text class="brand">{{ productBrandLine(product) }}</text>
        <text class="name">{{ product.name }}</text>
        <view class="condition">
          <text class="grade">{{ productConditionLabel(product) }}</text>
          <text>· 成色以实物图片与鉴定报告为准</text>
        </view>
        <text v-if="product.attributes.size" class="size">
          ↔ 尺寸 {{ product.attributes.size }}
        </text>
      </view>
      <view v-if="availabilityMessage" class="availability-notice">
        <text class="availability-title">暂不可购买</text>
        <text class="availability-copy">{{ availabilityMessage }}</text>
      </view>
      <view v-if="refreshError" class="refresh-notice">
        <text>商品状态刷新失败：{{ refreshError }}</text>
        <text class="refresh-action" @click="retryAvailability">重新检查</text>
      </view>
      <view class="section">
        <text class="section-title">商品基础参数</text>
        <view class="rule" />
        <view v-for="row in params" :key="row[0]" class="param">
          <text>{{ row[0] }}</text>
          <text>{{ row[1] }}</text>
        </view>
      </view>
      <view class="section detail">
        <view class="section-head">
          <text class="section-title">实物图文详情</text>
          <text>一物一拍 · 真实呈现</text>
        </view>
        <view class="rule" />
        <template v-for="(image, index) in gallery.slice(1)" :key="image">
          <image class="detail-image" :src="image" mode="widthFix" />
          <text class="caption">
            {{
              index === 0
                ? '实物比例与轮廓，结构状态清晰可见。'
                : index === 1
                  ? '五金与材质细节均为本件藏品实拍。'
                  : '内衬、边角与使用痕迹真实呈现。'
            }}
          </text>
        </template>
        <text v-if="gallery.length < 2" class="description">
          {{ product.description ?? '更多实物细节请咨询专属顾问。' }}
        </text>
      </view>
      <view class="purchase">
        <view class="service" @click="unavailable('客服咨询')">
          <text>◌</text>
          <text>客服咨询</text>
        </view>
        <button
          class="add"
          :class="{ disabled: !isPurchasable }"
          :disabled="!isPurchasable"
          @click="handlePurchase('购物车链路')"
        >
          {{ isPurchasable ? '加入购物车' : '暂不可加购' }}
        </button>
        <button
          class="buy"
          :class="{ disabled: !isPurchasable }"
          :disabled="!isPurchasable"
          @click="handlePurchase('立即购买')"
        >
          <text>{{ isPurchasable ? '立即购买' : '暂不可购买' }}</text>
          <text>{{ price }}</text>
        </button>
      </view>
    </template>
    <StatePanel
      v-else-if="isLoading"
      eyebrow="PREPARING"
      title="正在开启藏品档案"
      description="商品资料正在安全读取中，请稍候。"
    />
    <StatePanel
      v-else
      eyebrow="SERVICE NOTICE"
      :title="unavailableTitle"
      :description="errorMessage ?? '商品资料暂不可用'"
      :action-label="
        availability === 'sold' || availability === 'unlisted' ? '返回选物' : '重新加载'
      "
      @action="
        availability === 'sold' || availability === 'unlisted' ? back() : retryAvailability()
      "
    />
  </view>
</template>
<style scoped lang="scss">
@use '../../styles/tokens.scss' as *;
.page {
  min-height: 100vh;
  padding-bottom: calc(128rpx + env(safe-area-inset-bottom));
  color: var(--archive-on-surface);
  background: var(--archive-surface);
}
.status {
  width: 100%;
}
.header {
  display: flex;
  height: 88rpx;
  align-items: center;
  box-sizing: border-box;
  padding-left: 24rpx;
  border-bottom: 1rpx solid var(--archive-outline-variant);
}
.icon-btn {
  display: flex;
  width: 64rpx;
  height: 64rpx;
  align-items: center;
  justify-content: center;
  font-size: 42rpx;
}
.header-title {
  flex: 1;
  font-family: $font-display;
  font-size: 28rpx;
  font-weight: 600;
  text-align: center;
}
.actions {
  display: flex;
}
.cart image {
  width: 36rpx;
  height: 36rpx;
}
.hero {
  height: 650rpx;
  background: var(--archive-surface-container-high);
}
.hero-image {
  display: flex;
  width: 100%;
  height: 100%;
  align-items: center;
  justify-content: center;
}
.empty {
  color: var(--archive-secondary);
  font-family: $font-display;
  font-size: 100rpx;
}
.counter {
  position: absolute;
  top: calc(var(--status-bar-height, 44px) + 680rpx);
  right: 28rpx;
  padding: 6rpx 12rpx;
  color: var(--archive-on-primary);
  background: rgba(0, 0, 0, 0.65);
  font-size: 18rpx;
}
.thumb-scroll {
  width: 100%;
  white-space: nowrap;
}
.thumb-row {
  display: inline-flex;
  gap: 12rpx;
  padding: 16rpx 24rpx;
}
.thumb {
  width: 82rpx;
  height: 82rpx;
  border: 2rpx solid transparent;
}
.thumb.active {
  border-color: var(--archive-primary);
}
.essential {
  display: flex;
  flex-direction: column;
  padding: 28rpx 40rpx;
}
.price-line {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
}
.price {
  font-family: $font-display;
  font-size: 48rpx;
  font-weight: 600;
}
.delivery {
  padding: 8rpx 12rpx;
  color: var(--archive-secondary);
  background: var(--archive-surface-container);
  font-size: 18rpx;
}
.brand {
  margin-top: 18rpx;
  color: var(--archive-secondary);
  font-size: 20rpx;
  letter-spacing: 3rpx;
}
.name {
  margin-top: 6rpx;
  font-family: $font-display;
  font-size: 34rpx;
  font-weight: 600;
  line-height: 1.35;
}
.condition {
  display: flex;
  gap: 8rpx;
  margin-top: 14rpx;
  color: var(--archive-on-surface-variant);
  font-size: 21rpx;
}
.grade {
  color: var(--archive-secondary);
  font-weight: 600;
}
.size {
  margin-top: 16rpx;
  color: var(--archive-on-surface-variant);
  font-size: 21rpx;
}
.availability-notice,
.refresh-notice {
  display: flex;
  margin: 0 40rpx 24rpx;
  padding: 20rpx 24rpx;
  border: 1rpx solid var(--archive-outline-variant);
  border-radius: 8rpx;
  background: var(--archive-surface-container);
}
.availability-notice {
  flex-direction: column;
  gap: 8rpx;
}
.availability-title {
  color: var(--archive-secondary);
  font-size: 24rpx;
  font-weight: 600;
}
.availability-copy,
.refresh-notice {
  color: var(--archive-on-surface-variant);
  font-size: 21rpx;
  line-height: 1.5;
}
.refresh-notice {
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}
.refresh-action {
  flex: none;
  color: var(--archive-secondary);
  font-weight: 600;
}
.section {
  padding: 20rpx 40rpx 32rpx;
}
.section-title {
  font-family: $font-display;
  font-size: 28rpx;
  font-weight: 600;
}
.rule {
  height: 1rpx;
  margin: 18rpx 0;
  background: var(--archive-outline-variant);
}
.param {
  display: grid;
  grid-template-columns: 150rpx 1fr;
  gap: 18rpx;
  padding: 14rpx 0;
  font-size: 21rpx;
  line-height: 1.5;
}
.param text:first-child {
  color: var(--archive-on-surface-variant);
}
.section-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
}
.section-head > text:last-child {
  color: var(--archive-secondary);
  font-size: 18rpx;
}
.detail-image {
  display: block;
  width: 100%;
  margin-top: 24rpx;
  background: var(--archive-surface-container-high);
}
.caption,
.description {
  display: block;
  padding: 14rpx 4rpx;
  color: var(--archive-on-surface-variant);
  font-size: 21rpx;
  line-height: 1.65;
}
.purchase {
  position: fixed;
  z-index: 30;
  right: 0;
  bottom: 0;
  left: 0;
  display: grid;
  grid-template-columns: 120rpx 1fr 1.35fr;
  gap: 10rpx;
  padding: 14rpx 20rpx calc(14rpx + env(safe-area-inset-bottom));
  border-top: 1rpx solid var(--archive-outline-variant);
  background: var(--archive-surface-container-lowest);
}
.service {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3rpx;
  font-size: 18rpx;
}
.service > text:first-child {
  font-size: 28rpx;
}
.purchase button {
  display: flex;
  height: 82rpx;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  margin: 0;
  border-radius: 4rpx;
  font-size: 21rpx;
  line-height: 1.25;
}
.purchase button::after {
  border: 0;
}
.add {
  border: 1rpx solid var(--archive-primary) !important;
  color: var(--archive-primary);
  background: var(--archive-surface-container-lowest);
}
.buy {
  color: var(--archive-on-primary);
  background: var(--archive-primary);
}
.buy text:last-child {
  font-size: 18rpx;
}
.purchase button.disabled {
  border-color: var(--archive-outline-variant) !important;
  color: var(--archive-on-surface-variant);
  background: var(--archive-surface-container-high);
}
</style>
