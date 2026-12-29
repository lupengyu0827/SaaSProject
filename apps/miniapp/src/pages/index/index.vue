<!--
  消费者首页：按 L'ARCHIVE「Atelier Curated Luxury」设计规范还原（DESIGN.md + code.html）。
  静态部分（主图文案、四个品类、信任条、页脚）照搬设计稿；商品区接公开商品接口。
  顶栏只保留左侧 Logo + L'ARCHIVE/HOME 品牌字，右侧一律留空让位微信胶囊；
  窄屏放不下品牌字时自动隐藏（胶囊不可被遮挡）。
-->
<script setup lang="ts">
import { onLoad, onPullDownRefresh } from '@dcloudio/uni-app';
import type { PublicProductResponse } from '@saas/contracts';
import { computed, ref, shallowRef } from 'vue';

import { listActiveProducts } from '../../api/modules/product.api';
import { addPublicProductToCart } from '../../api/modules/cart.api';
import ArchiveFeaturedCard from '../../components/product/ArchiveFeaturedCard.vue';
import ArchiveProductCard from '../../components/product/ArchiveProductCard.vue';
import { useAppTheme } from '../../composables/use-app-theme';
import { useSafeArea } from '../../composables/use-safe-area';

const PAGE_SIZE = 10;
const { themeClass } = useAppTheme();
const { statusBarHeight, screenWidth, capsuleWidth, capsuleRightGap } = useSafeArea();

const products = shallowRef<PublicProductResponse[]>([]);
const totalCount = ref(0);
const isLoading = ref(false);
const errorMessage = ref<string | null>(null);

/**
 * 顶栏右侧必须让出微信胶囊：胶囊左侧即顶栏内容右边界。
 * 剩余宽度容不下「Logo + 品牌字」时隐藏品牌字（Logo 本身已含品牌名）。
 */
const topbarRightInset = computed(() => capsuleWidth + capsuleRightGap + 4);
const showBrandText = computed(() => {
  const brandTextWidth = 96 + 8 + 90;
  return screenWidth - 40 - topbarRightInset.value >= brandTextWidth;
});

/** 设计稿的四个品类入口；点击按关键词进入甄选页浏览。 */
const categories = [
  { label: '经典手袋', caption: 'Bags', icon: '/static/archive/icons/shopping-bag.png' },
  { label: '古董腕表', caption: 'Watches', icon: '/static/archive/icons/watch.png' },
  { label: '中古珠宝', caption: 'Jewelry', icon: '/static/archive/icons/diamond.png' },
  { label: '配饰箱包', caption: 'Travel', icon: '/static/archive/icons/luggage.png' },
] as const;

/** 设计稿的三条信任承诺，移动端竖排居中展示。 */
const trustItems = [
  { label: '100% 正品保障', icon: '/static/archive/icons/verified-user.png' },
  { label: '顺丰保价特快空运', icon: '/static/archive/icons/local-shipping.png' },
  { label: '一物一拍真实呈现', icon: '/static/archive/icons/photo-camera.png' },
] as const;

/** 「今日重器推荐」取列表首件；在库臻选取其后四件。 */
const featuredProduct = computed(() => products.value[0] ?? null);
const stockProducts = computed(() => products.value.slice(1, 5));
const stateText = computed(() => {
  if (errorMessage.value) return errorMessage.value;
  return isLoading.value ? '正在整理臻品陈列…' : '暂无在售藏品';
});

/** 加载当前租户公开商品；页面不使用示例假数据替代业务结果。 */
async function loadProducts(): Promise<void> {
  if (isLoading.value) return;
  isLoading.value = true;
  errorMessage.value = null;
  try {
    const page = await listActiveProducts({ pageSize: PAGE_SIZE });
    products.value = page.list;
    totalCount.value = page.total;
  } catch (error: unknown) {
    errorMessage.value = error instanceof Error ? error.message : '加载藏品失败，请稍后重试';
  } finally {
    isLoading.value = false;
  }
}

function handleRetry(): void {
  void loadProducts();
}
function handleOpenCollection(): void {
  void uni.navigateTo({ url: '/pages/collection/index' });
}
function handleSelectCategory(label: string): void {
  void uni.navigateTo({ url: `/pages/search/index?keyword=${encodeURIComponent(label)}` });
}
function handleOpenProduct(product: PublicProductResponse): void {
  openProductDetail(product.id);
}
/** 重器位取列表首件，可能为空，单独走一次判空。 */
function handleOpenFeatured(): void {
  const product = featuredProduct.value;
  if (product) openProductDetail(product.id);
}
function openProductDetail(productId: string): void {
  void uni.navigateTo({ url: `/pages/product/detail?id=${encodeURIComponent(productId)}` });
}
function handleFavorite(): void {
  void uni.showToast({ title: '收藏功能开发中', icon: 'none' });
}
async function handleAddToCart(product: PublicProductResponse): Promise<void> {
  try {
    await addPublicProductToCart(product);
    void uni.showToast({ title: '已加入购物车', icon: 'success' });
  } catch (error: unknown) {
    void uni.showToast({ title: error instanceof Error ? error.message : '加购失败，请重试', icon: 'none' });
  }
}

onLoad(() => {
  void loadProducts();
});
onPullDownRefresh(async () => {
  await loadProducts();
  uni.stopPullDownRefresh();
});
</script>

<template>
  <view class="page" :class="themeClass">
    <view class="topbar" :style="{ paddingRight: `${topbarRightInset}px` }">
      <view class="status-bar" :style="{ height: `${statusBarHeight}px` }" />
      <view class="topbar-row">
        <view class="topbar-brand">
          <image class="topbar-logo" src="/static/archive/logo.png" mode="aspectFit" />
          <view v-if="showBrandText" class="topbar-lockup">
            <text class="topbar-lockup-name">L'ARCHIVE</text>
            <text class="topbar-lockup-sub">Home</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 本周上新主图卡 -->
    <view class="hero">
      <view class="hero-card">
        <view class="hero-media">
          <image class="hero-image" src="/static/archive/hero.jpg" mode="aspectFill" />
          <view class="hero-scrim" />
          <text class="hero-badge">Volume 42 · In Stock</text>
        </view>
        <view class="hero-body">
          <view class="hero-meta">
            <text class="hero-kicker">Arrivals of the week</text>
            <text class="hero-count">共 {{ totalCount }} 件孤品</text>
          </view>
          <text class="hero-title">本周上新 · 孤品现货</text>
          <text class="hero-copy">精选 90 年代经典法国工坊皮具与瑞士古董腕表，状态经多重精密复检。</text>
          <view class="hero-action-wrap">
            <view class="hero-action" hover-class="hero-action--pressed" @click="handleOpenCollection">
              <text class="hero-action-text">查看全部新入藏 ({{ totalCount }}件)</text>
              <image
                class="hero-action-icon"
                src="/static/archive/icons/arrow-forward.png"
                mode="aspectFit"
              />
            </view>
          </view>
        </view>
      </view>
    </view>

    <!-- 品类快捷入口 -->
    <view class="categories">
      <view
        v-for="category in categories"
        :key="category.label"
        class="category"
        hover-class="category--pressed"
        @click="handleSelectCategory(category.label)"
      >
        <view class="category-icon-shell">
          <image class="category-icon" :src="category.icon" mode="aspectFit" />
        </view>
        <text class="category-label">{{ category.label }}</text>
        <text class="category-caption">{{ category.caption }}</text>
      </view>
    </view>

    <!-- 今日重器推荐 -->
    <view v-if="featuredProduct" class="section">
      <view class="section-head">
        <view class="section-title">
          <view class="section-dot section-dot--secondary" />
          <text class="section-title-text">今日重器推荐</text>
        </view>
        <text class="section-aside">Masterpiece Vault</text>
      </view>
      <ArchiveFeaturedCard
        :product="featuredProduct"
        @open="handleOpenFeatured"
        @favorite="handleFavorite"
        @add="handleAddToCart(featuredProduct)"
      />
    </view>

    <!-- 在库现货臻选 -->
    <view v-if="stockProducts.length" class="section section--wide">
      <view class="section-head">
        <view class="section-title">
          <view class="section-dot" />
          <text class="section-title-text">在库现货臻选</text>
        </view>
        <view class="section-link" @click="handleOpenCollection">
          <text class="section-link-text">全部 ({{ totalCount }})</text>
          <image
            class="section-link-icon"
            src="/static/archive/icons/chevron-right.png"
            mode="aspectFit"
          />
        </view>
      </view>
      <view class="product-grid">
        <ArchiveProductCard
          v-for="product in stockProducts"
          :key="product.id"
          :product="product"
          @open="handleOpenProduct(product)"
          @favorite="handleFavorite"
          @add="handleAddToCart(product)"
        />
      </view>
    </view>

    <!-- 空态 / 错误态 -->
    <view v-if="!featuredProduct" class="state">
      <text class="state-text">{{ stateText }}</text>
      <text v-if="errorMessage" class="state-action" @click="handleRetry">重新加载</text>
    </view>

    <!-- 信任承诺 -->
    <view class="trust">
      <view class="trust-panel">
        <view v-for="item in trustItems" :key="item.label" class="trust-item">
          <image class="trust-icon" :src="item.icon" mode="aspectFit" />
          <text class="trust-text">{{ item.label }}</text>
        </view>
      </view>
    </view>

    <!-- 品牌页脚 -->
    <view class="footer">
      <view class="footer-rule" />
      <text class="footer-title">L'ARCHIVE CURATORIAL VAULT</text>
      <text class="footer-caption">Paris · Geneva · Tokyo · Shanghai</text>
    </view>
  </view>
</template>

<style scoped lang="scss">
@use '../../styles/tokens.scss' as *;
.page {
  min-height: 100vh;
  padding-bottom: 32rpx;
  color: var(--archive-on-surface);
  background: var(--archive-surface);
}
.status-bar {
  width: 100%;
}
.topbar {
  width: 100%;
  background: var(--archive-surface);
}
.topbar-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 128rpx;
  padding-left: 40rpx;
}
.topbar-brand {
  display: flex;
  flex: 1 1 auto;
  min-width: 0;
  align-items: center;
  gap: 16rpx;
  overflow: hidden;
}
.topbar-logo {
  flex: none;
  width: 192rpx;
  height: 64rpx;
}
.topbar-lockup {
  display: flex;
  flex-direction: column;
  justify-content: center;
}
.topbar-lockup-name {
  color: var(--archive-on-surface);
  font-family: $font-display;
  font-size: 34rpx;
  line-height: 1;
}
.topbar-lockup-sub {
  margin-top: 6rpx;
  color: var(--archive-secondary);
  font-size: 20rpx;
  letter-spacing: 2rpx;
  line-height: 1;
  text-transform: uppercase;
}
/* ---- 主图卡 ---- */
.hero {
  padding: 0 40rpx 48rpx;
}
.hero-card {
  overflow: hidden;
  border-radius: 16rpx;
  background: var(--archive-surface-container);
}
.hero-media {
  position: relative;
  width: 100%;
  /* 4:3 主图 */
  padding-bottom: 75%;
  overflow: hidden;
}
.hero-image,
.hero-scrim {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
}
.hero-scrim {
  background: linear-gradient(
    to top,
    rgba(0, 0, 0, 0.8) 0%,
    rgba(0, 0, 0, 0.2) 50%,
    rgba(0, 0, 0, 0) 100%
  );
}
.hero-badge {
  position: absolute;
  top: 24rpx;
  left: 24rpx;
  padding: 8rpx 20rpx;
  border-radius: 4rpx;
  color: var(--archive-primary);
  background: var(--archive-glass-strong);
  font-size: 20rpx;
  letter-spacing: 3rpx;
  text-transform: uppercase;
}
.hero-body {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
  padding: 32rpx;
  background: var(--archive-surface-container);
}
.hero-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.hero-kicker {
  color: var(--archive-secondary);
  font-size: 20rpx;
  letter-spacing: 3rpx;
  text-transform: uppercase;
}
.hero-count {
  color: var(--archive-on-surface-variant);
  font-size: 20rpx;
}
.hero-title {
  color: var(--archive-on-surface);
  font-family: $font-display;
  font-size: 40rpx;
  font-weight: 500;
  letter-spacing: -1rpx;
}
.hero-copy {
  color: var(--archive-on-surface-variant);
  font-size: 26rpx;
  line-height: 1.55;
}
.hero-action-wrap {
  padding-top: 8rpx;
}
.hero-action {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  height: 88rpx;
  border-radius: 16rpx;
  background: var(--archive-primary);
}
.hero-action--pressed {
  opacity: 0.9;
}
.hero-action-text {
  color: var(--archive-on-primary);
  font-size: 26rpx;
  font-weight: 600;
  letter-spacing: 1rpx;
}
.hero-action-icon {
  width: 36rpx;
  height: 36rpx;
}

/* ---- 品类入口 ---- */
.categories {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8rpx;
  padding: 0 40rpx 48rpx;
}
.category {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 16rpx 8rpx;
  border-radius: 16rpx;
  background: var(--archive-surface-container-low);
}
.category--pressed {
  background: var(--archive-surface-container);
}
.category-icon-shell {
  display: flex;
  width: 80rpx;
  height: 80rpx;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: var(--archive-surface-container-highest);
}
.category-icon {
  width: 40rpx;
  height: 40rpx;
}
.category-label {
  margin-top: 12rpx;
  color: var(--archive-on-surface);
  font-size: 20rpx;
  white-space: nowrap;
}
.category-caption {
  color: var(--archive-on-surface-variant);
  font-size: 18rpx;
  white-space: nowrap;
}

/* ---- 区块通用 ---- */
.section {
  padding: 0 40rpx 64rpx;
}
.section--wide {
  padding-bottom: 64rpx;
}
.section-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 16rpx;
}
.section-title {
  display: flex;
  align-items: center;
  gap: 8rpx;
}
.section-dot {
  width: 12rpx;
  height: 12rpx;
  border-radius: 50%;
  background: var(--archive-primary);
}
.section-dot--secondary {
  background: var(--archive-secondary);
}
.section-title-text {
  color: var(--archive-on-surface);
  font-family: $font-display;
  font-size: 34rpx;
  font-weight: 500;
}
.section-aside {
  color: var(--archive-secondary);
  font-size: 20rpx;
  letter-spacing: 3rpx;
  text-transform: uppercase;
}
.section-link {
  display: flex;
  align-items: center;
}
.section-link-text {
  color: var(--archive-on-surface-variant);
  font-size: 20rpx;
}
.section-link-icon {
  width: 28rpx;
  height: 28rpx;
}
.product-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 24rpx;
}

/* ---- 空态 ---- */
.state {
  display: flex;
  min-height: 240rpx;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 20rpx;
  padding: 0 40rpx 48rpx;
  color: var(--archive-on-surface-variant);
  font-size: 26rpx;
}
.state-action {
  color: var(--archive-secondary);
  font-weight: 600;
}

/* ---- 信任条 ---- */
.trust {
  padding: 0 40rpx 48rpx;
}
.trust-panel {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16rpx;
  padding: 24rpx 32rpx;
  border-radius: 16rpx;
  background: var(--archive-surface-container);
}
.trust-item {
  display: flex;
  align-items: center;
  gap: 8rpx;
}
.trust-icon {
  width: 40rpx;
  height: 40rpx;
}
.trust-text {
  color: var(--archive-on-surface);
  font-size: 22rpx;
  letter-spacing: 1rpx;
}

/* ---- 页脚 ---- */
.footer {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 0 40rpx 32rpx;
  text-align: center;
}
.footer-rule {
  width: 96rpx;
  height: 4rpx;
  margin-bottom: 16rpx;
  background: var(--archive-surface-container-highest);
}
.footer-title {
  color: var(--archive-on-surface-variant);
  font-family: $font-display;
  font-size: 28rpx;
  font-weight: 400;
}
.footer-caption {
  margin-top: 4rpx;
  color: var(--archive-on-surface-variant);
  font-size: 20rpx;
  letter-spacing: 3rpx;
  text-transform: uppercase;
}
</style>
