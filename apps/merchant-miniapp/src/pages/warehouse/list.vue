<!--
  仓库 · 商品列表
  ─────────────────────────
  - 数据源：GET /api/commerce/products（keyword / categoryId / status / sortBy）
  - 分类标签来自 GET /api/commerce/categories
  - 卡片展开「更多信息」展示系统编码、入库时间、编码等经营字段
  - 操作：更改 / 补充公价信息 / 查看操作日志
-->
<script setup lang="ts">
import type {
  CategoryResponse,
  IntakeEmployeeResponse,
  ProductResponse,
  ProductStatus,
} from '@saas/contracts';
import { computed, onUnmounted, ref } from 'vue';
import { onLoad, onPullDownRefresh } from '@dcloudio/uni-app';

import { updateProductAppraiser } from '../../api/modules/intake.api';
import { listCategories, listProducts } from '../../api/modules/product.api';
import EmployeePicker from '../../components/common/EmployeePicker.vue';
import { absoluteMediaUrl } from '../../utils/media-url';
import { STATUS_TEXT } from '../../constants/product-display';
import { formatLocalDateTime } from '../../utils/datetime';
import StatePanel from '../../components/common/StatePanel.vue';
import { useAppTheme } from '../../composables/use-app-theme';

const { themeClass } = useAppTheme();

const products = ref<ProductResponse[]>([]);
const categories = ref<CategoryResponse[]>([]);
const keyword = ref('');
const categoryId = ref('');
const status = ref<'all' | ProductStatus>('all');
/** 工具栏「显示全部信息」开关（全局展开）。 */
const showAll = ref(false);
/** 当前单独展开详情的商品 id（卡片「展开更多」仅展开当前一条）。 */
const expandedId = ref('');
const loading = ref(true);
const errorMessage = ref<string | null>(null);
const page = ref(1);
const pageSize = 10;
const finished = ref(false);
const showFilter = ref(false);

const STATUS_FILTERS: Array<{ label: string; value: 'all' | ProductStatus }> = [
  { label: '全部', value: 'all' },
  { label: '已上架', value: 'active' },
  { label: '未上架', value: 'archived' },
  { label: '草稿', value: 'draft' },
];

async function fetchProducts(reset = false): Promise<void> {
  if (reset) {
    page.value = 1;
    finished.value = false;
  }
  if (finished.value && !reset) return;
  loading.value = true;
  errorMessage.value = null;
  try {
    const result = await listProducts({
      page: page.value,
      pageSize,
      keyword: keyword.value.trim() || undefined,
      categoryId: categoryId.value || undefined,
      status: status.value === 'all' ? undefined : status.value,
      sortBy: 'updatedAt',
      sortOrder: 'desc',
    });
    const list = result.list ?? [];
    products.value = reset ? list : [...products.value, ...list];
    finished.value = list.length < pageSize;
    page.value += 1;
  } catch (error: unknown) {
    errorMessage.value = error instanceof Error ? error.message : '商品列表加载失败';
  } finally {
    loading.value = false;
  }
}

async function loadCategories(): Promise<void> {
  try {
    categories.value = await listCategories();
  } catch {
    // 分类加载失败不阻塞列表，仅回退到「全部」。
  }
}

let keywordTimer: ReturnType<typeof setTimeout> | undefined;
function onKeywordInput(): void {
  if (keywordTimer) clearTimeout(keywordTimer);
  keywordTimer = setTimeout(() => void fetchProducts(true), 350);
}
onUnmounted(() => {
  if (keywordTimer) clearTimeout(keywordTimer);
});

function changeCategory(id: string): void {
  categoryId.value = id;
  void fetchProducts(true);
}
function changeStatus(value: 'all' | ProductStatus): void {
  status.value = value;
  showFilter.value = false;
  void fetchProducts(true);
}
function handleRetry(): void {
  void fetchProducts(true);
}
function loadMore(): void {
  void fetchProducts();
}

/** 主图地址；无图时显示占位字母。 */
function primaryImage(product: ProductResponse): string {
  const image = product.images.find((item) => item.isPrimary) ?? product.images[0];
  return image ? absoluteMediaUrl(image.url) : '';
}
function priceText(product: ProductResponse): string {
  if (product.minimumPrice === product.maximumPrice) return product.minimumPrice;
  return `${product.minimumPrice} ~ ${product.maximumPrice}`;
}
function costText(product: ProductResponse): string {
  return product.variants[0]?.costPrice ?? '0.00';
}
function formatTime(iso: string | null): string {
  return iso ? formatLocalDateTime(iso) : '—';
}

function openDetail(product: ProductResponse): void {
  void uni.navigateTo({ url: `/pages/products/detail?id=${encodeURIComponent(product.id)}` });
}
function openPublicPrice(product: ProductResponse): void {
  void uni.navigateTo({
    url: `/pages/warehouse/public-price?id=${encodeURIComponent(product.id)}`,
  });
}
function openOperationLog(product: ProductResponse): void {
  void uni.navigateTo({
    url: `/pages/warehouse/operation-log?id=${encodeURIComponent(product.id)}`,
  });
}
function openEdit(product: ProductResponse): void {
  if (product.status === 'draft') {
    void uni.navigateTo({ url: `/pages/products/editor?id=${encodeURIComponent(product.id)}` });
    return;
  }
  void openDetail(product);
}

/** 鉴定人员修改弹窗状态。 */
const appraiserPicker = ref<{
  show: boolean;
  product: ProductResponse | null;
  saving: boolean;
}>({
  show: false,
  product: null,
  saving: false,
});

function openAppraiserPicker(product: ProductResponse): void {
  appraiserPicker.value = { show: true, product, saving: false };
}

async function onAppraiserConfirm(employee: IntakeEmployeeResponse | null): Promise<void> {
  const target = appraiserPicker.value.product;
  if (!target || !employee || appraiserPicker.value.saving) return;
  appraiserPicker.value.saving = true;
  try {
    const updated = await updateProductAppraiser(target.id, {
      appraiserEmployeeId: employee.id,
      version: target.version,
    });
    // 本地同步：列表接口以扁平字段/快照展示，改完立即生效。
    target.version = updated.version;
    target.appraiserName = employee.displayName;
    if (target.intakeSummary) target.intakeSummary.appraiser.displayName = employee.displayName;
    else target.intakeSummary = { stockedAt: '', appraiser: { id: employee.id, displayName: employee.displayName }, recycler: null };
    void uni.showToast({ title: '鉴定人员已更新', icon: 'success' });
  } catch (error: unknown) {
    void uni.showToast({
      title: error instanceof Error ? error.message : '修改失败，请重试',
      icon: 'none',
    });
  } finally {
    appraiserPicker.value.saving = false;
  }
}

/** 卡片「展开更多」：只展开当前一条。 */
function toggleExpand(id: string): void {
  expandedId.value = expandedId.value === id ? '' : id;
}

/** 复制系统编码到剪贴板。 */
function copyCode(code: string): void {
  void uni.setClipboardData({ data: code });
}

/** 回收人员：优先 intakeSummary 快照，兼容后端扁平字段。 */
function recyclerName(product: ProductResponse): string {
  return product.intakeSummary?.recycler?.displayName || product.recyclingEmployeeName || '—';
}

/** 鉴定人员：优先 intakeSummary 快照，兼容后端扁平字段。 */
function appraiserName(product: ProductResponse): string {
  return product.intakeSummary?.appraiser?.displayName || product.appraiserName || '—';
}

onLoad(() => {
  void loadCategories();
  void fetchProducts(true);
});
onPullDownRefresh(async () => {
  await fetchProducts(true);
  uni.stopPullDownRefresh();
});
</script>

<template>
  <view class="page" :class="themeClass">
    <view class="search-bar">
      <u-search
        v-model="keyword"
        placeholder="搜索商品名称/描述/独立编码/系统编码"
        shape="round"
        :clearabled="true"
        :show-action="false"
        bg-color="#FFFFFF"
        border-color="#E7E3DC"
        @change="onKeywordInput"
        @clear="onKeywordInput"
      />
    </view>

    <scroll-view class="category-scroll" scroll-x :show-scrollbar="false">
      <view class="category-row">
        <text
          class="category-tab"
          :class="{ 'category-tab--active': !categoryId }"
          @click="changeCategory('')"
        >全部</text>
        <text
          v-for="category in categories"
          :key="category.id"
          class="category-tab"
          :class="{ 'category-tab--active': categoryId === category.id }"
          @click="changeCategory(category.id)"
        >{{ category.name }}</text>
      </view>
    </scroll-view>

    <view class="toolbar">
      <text class="toolbar-sort">按最近更新</text>
      <view class="toolbar-switch" @click="showAll = !showAll">
        <text class="toolbar-switch-text">显示全部信息</text>
        <view class="switch-dot" :class="{ 'switch-dot--on': showAll }" />
      </view>
      <text class="toolbar-filter" @click="showFilter = true">筛选</text>
    </view>

    <view v-if="showFilter" class="filter-bar">
      <text
        v-for="option in STATUS_FILTERS"
        :key="option.value"
        class="filter-tab"
        :class="{ 'filter-tab--active': status === option.value }"
        @click="changeStatus(option.value)"
      >{{ option.label }}</text>
    </view>

    <view v-if="errorMessage" class="state">
      <StatePanel
        eyebrow="LOAD ERROR"
        title="商品列表加载失败"
        :description="errorMessage"
        action-label="重新加载"
        @action="handleRetry"
      />
    </view>
    <view v-else-if="!loading && !products.length" class="state">
      <StatePanel eyebrow="EMPTY" title="仓库暂无商品" description="完成入库后商品会出现在这里" />
    </view>
    <scroll-view v-else class="list" scroll-y @scrolltolower="loadMore">
      <view
        v-for="product in products"
        :key="product.id"
        class="card"
        @click="openDetail(product)"
      >
        <view class="card-main">
          <image v-if="primaryImage(product)" class="thumb" :src="primaryImage(product)" mode="aspectFill" />
          <view v-else class="thumb thumb--empty">
            <text class="thumb-letter">{{ (product.name || '?').slice(0, 1) }}</text>
          </view>
          <view class="card-copy">
            <view class="card-line">
              <text class="status-tag" :class="`status-tag--${product.status}`">{{ STATUS_TEXT[product.status] }}</text>
              <text class="name">{{ product.name || '未命名商品' }}</text>
            </view>
            <view class="card-meta">
              <text class="meta-item">数量 {{ product.stockQty }}</text>
            </view>
            <view class="card-price">
              <text class="cost">¥{{ costText(product) }} 代理价</text>
              <text class="sale">¥{{ priceText(product) }} 销售价</text>
            </view>
          </view>
        </view>

        <view v-if="showAll || expandedId === product.id" class="card-detail">
          <view class="detail-row">
            <text class="detail-label">独立编码</text>
            <text class="detail-value">{{ product.attributes.serialNumber || '无' }}</text>
          </view>
          <view class="detail-row">
            <text class="detail-label">系统编码</text>
            <view class="detail-value detail-value--code" @click.stop="copyCode(product.code)">
              <text class="code-text">{{ product.code }}</text>
              <u-icon name="file-text" size="15" color="#D4A359" />
            </view>
          </view>
          <view class="detail-row">
            <text class="detail-label">入库时间</text>
            <text class="detail-value">{{ formatTime(product.createdAt) }}</text>
          </view>
          <view class="detail-row">
            <text class="detail-label">商品位置</text>
            <text class="detail-value">{{ product.storageLocation || '—' }}</text>
          </view>
          <view class="detail-row">
            <text class="detail-label">回收人员</text>
            <text class="detail-value">{{ recyclerName(product) }}</text>
          </view>
          <view class="detail-row">
            <text class="detail-label">鉴定人员</text>
            <view class="detail-value detail-value--appraiser">
              <text class="appraiser-name">{{ appraiserName(product) }}</text>
              <text class="appraiser-change" @click.stop="openAppraiserPicker(product)">更改</text>
            </view>
          </view>
          <view class="detail-row">
            <text class="detail-label">数据版本</text>
            <text class="detail-value">v{{ product.version }}</text>
          </view>
          <view class="detail-actions">
            <text class="action-link" @click.stop="openPublicPrice(product)">补充公价信息</text>
            <text class="action-link" @click.stop="openOperationLog(product)">查看操作日志</text>
          </view>
        </view>
        <view v-else class="card-foot">
          <text class="expand" @click.stop="toggleExpand(product.id)">展开更多</text>
        </view>
      </view>
      <view v-if="loading" class="list-foot">加载中…</view>
      <view v-else-if="finished" class="list-foot">— 已到底 —</view>
    </scroll-view>

    <!-- 鉴定人员选择（示例图 2） -->
    <EmployeePicker
      v-model="appraiserPicker.show"
      title="鉴定人员"
      :selected-id="appraiserPicker.product?.intakeSummary?.appraiser?.id ?? ''"
      @confirm="onAppraiserConfirm"
    />
  </view>
</template>

<style scoped lang="scss">
@import '../../styles/tokens.scss';

.page {
  display: flex;
  flex-direction: column;
  height: 100vh;
  overflow: hidden;
  box-sizing: border-box;
  color: var(--theme-text);
  background: var(--theme-bg);
}
.search-bar {
  padding: 0 32rpx 16rpx;
}
.category-scroll {
  width: 100%;
  white-space: nowrap;
}
.category-row {
  display: inline-flex;
  gap: 28rpx;
  padding: 0 32rpx 12rpx;
}
.category-tab {
  color: var(--theme-text-muted);
  font-size: 28rpx;
}
.category-tab--active {
  color: var(--theme-accent);
  font-weight: 700;
}
.toolbar {
  display: flex;
  align-items: center;
  gap: 20rpx;
  padding: 12rpx 32rpx;
}
.toolbar-sort {
  color: var(--theme-text-muted);
  font-size: 24rpx;
}
.toolbar-switch {
  display: flex;
  align-items: center;
  gap: 10rpx;
  margin-left: auto;
}
.toolbar-switch-text {
  color: var(--theme-text-muted);
  font-size: 24rpx;
}
.switch-dot {
  width: 56rpx;
  height: 30rpx;
  border-radius: 999rpx;
  background: var(--theme-border);
  transition: background-color 0.15s ease;
  position: relative;
}
.switch-dot::after {
  content: '';
  position: absolute;
  top: 3rpx;
  left: 3rpx;
  width: 24rpx;
  height: 24rpx;
  border-radius: 50%;
  background: #fff;
  transition: left 0.15s ease;
}
.switch-dot--on {
  background: var(--theme-accent);
}
.switch-dot--on::after {
  left: 29rpx;
}
.toolbar-filter {
  color: var(--theme-accent);
  font-size: 24rpx;
  font-weight: 600;
}
.filter-bar {
  display: flex;
  gap: 32rpx;
  padding: 4rpx 32rpx 16rpx;
}
.filter-tab {
  color: var(--theme-text-muted);
  font-size: 24rpx;
}
.filter-tab--active {
  color: var(--theme-accent);
  font-weight: 700;
}
.state {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}
.list {
  flex: 1;
  min-height: 0;
  padding: 0 32rpx calc(32rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
}
.card {
  margin-bottom: 20rpx;
  padding: 20rpx;
  border-radius: $radius-card;
  background: var(--theme-surface);
  box-shadow: $shadow-luxury;
}
.card-main {
  display: flex;
  gap: 20rpx;
}
.thumb {
  width: 160rpx;
  height: 160rpx;
  flex-shrink: 0;
  border-radius: 12rpx;
  background: var(--theme-accent-soft);
}
.thumb--empty {
  display: flex;
  align-items: center;
  justify-content: center;
}
.thumb-letter {
  color: var(--theme-accent);
  font-family: $font-display;
  font-size: 48rpx;
  font-weight: 700;
}
.card-copy {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}
.card-line {
  display: flex;
  align-items: center;
  gap: 12rpx;
}
.status-tag {
  flex-shrink: 0;
  padding: 4rpx 12rpx;
  border-radius: 8rpx;
  font-size: 20rpx;
  font-weight: 600;
}
.status-tag--active {
  color: #047857;
  background: #ecfdf5;
}
.status-tag--archived {
  color: #b45309;
  background: #f5ece1;
}
.status-tag--draft {
  color: #706e6b;
  background: #f1f2f3;
}
.status-tag--sold {
  color: #be123c;
  background: #fdecea;
}
.name {
  flex: 1;
  min-width: 0;
  color: var(--theme-text);
  font-size: 28rpx;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.card-meta {
  display: flex;
}
.meta-item {
  color: var(--theme-text-muted);
  font-size: 24rpx;
}
.card-price {
  display: flex;
  gap: 24rpx;
  align-items: baseline;
}
.cost {
  color: var(--theme-text-muted);
  font-family: $font-mono;
  font-size: 24rpx;
}
.sale {
  color: var(--theme-accent);
  font-family: $font-mono;
  font-size: 28rpx;
  font-weight: 700;
}
.card-detail {
  margin-top: 16rpx;
  padding-top: 16rpx;
  border-top: 1rpx solid var(--theme-border-soft);
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}
.detail-row {
  display: flex;
  align-items: center;
}
.detail-label {
  width: 160rpx;
  color: var(--theme-text-muted);
  font-size: 22rpx;
}
.detail-value {
  flex: 1;
  min-width: 0;
  color: var(--theme-text);
  font-size: 22rpx;
}
.detail-value--code {
  display: flex;
  align-items: center;
  gap: 10rpx;
}
.code-text {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.detail-value--appraiser {
  display: flex;
  align-items: center;
  gap: 16rpx;
}
.appraiser-name {
  flex: 1;
  min-width: 0;
}
.appraiser-change {
  flex-shrink: 0;
  padding: 4rpx 20rpx;
  border: 1rpx solid rgba(212, 163, 89, 0.6);
  border-radius: 999rpx;
  color: var(--theme-accent);
  font-size: 22rpx;
}
.detail-actions {
  display: flex;
  justify-content: flex-end;
  gap: 28rpx;
  margin-top: 8rpx;
}
.action-link {
  color: var(--theme-accent);
  font-size: 24rpx;
  font-weight: 600;
}
.card-foot {
  display: flex;
  justify-content: flex-end;
  margin-top: 12rpx;
}
.expand {
  color: var(--theme-accent);
  font-size: 24rpx;
}
.list-foot {
  padding: 24rpx 0;
  color: var(--theme-text-muted);
  font-size: 22rpx;
  text-align: center;
}
</style>
