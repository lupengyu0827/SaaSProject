<!--
  仓库 · 商品列表
  ─────────────────────────
  - 数据源：GET /api/commerce/products（keyword / categoryId / status / 扩展筛选）
  - 分类切换用 u-tabs（商品分类）
  - 筛选：u-popup 左侧分类栏 + 右侧选项（参照示例图 2-9）
  - 卡片展开「更多信息」展示系统编码、入库时间等经营字段；「显示全部信息」全局展开
  - 操作：更改鉴定人员 / 补充公价信息 / 查看操作日志
-->
<script setup lang="ts">
import type {
  CategoryResponse,
  IntakeEmployeeResponse,
  ProductListQuery,
  ProductOwnershipType,
  ProductResponse,
  ProductStatus,
} from '@saas/contracts';
import { computed, getCurrentInstance, nextTick, onUnmounted, reactive, ref } from 'vue';
import { onLoad, onPullDownRefresh, onShow } from '@dcloudio/uni-app';

import { updateProductAppraiser, getIntakeBrands, getRecyclingTypes } from '../../api/modules/intake.api';
import { listCategories, listProducts } from '../../api/modules/product.api';
import EmployeeMultiPicker from '../../components/common/EmployeeMultiPicker.vue';
import EmployeePicker from '../../components/common/EmployeePicker.vue';
import ListPicker from '../../components/common/ListPicker.vue';
import type { ListPickerOption } from '../../components/common/list-picker.types';
import StatePanel from '../../components/common/StatePanel.vue';
import { STATUS_TEXT } from '../../constants/product-display';
import { formatLocalDate, formatLocalDateTime } from '../../utils/datetime';
import { useAppTheme } from '../../composables/use-app-theme';
import { useMediaResolver } from '../../composables/use-media-resolver';

const { themeClass } = useAppTheme();
/** 私有媒体下载兜底（新上传资产为私有路径，<image> 无法带鉴权头）。 */
const { resolve: resolveMedia, fallback: onMediaError, srcOf } = useMediaResolver();

const products = ref<ProductResponse[]>([]);
const categories = ref<CategoryResponse[]>([]);
const keyword = ref('');
const categoryId = ref('');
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

/** 分类 tabs（u-tabs 数据）。 */
const categoryTabs = computed(() => [
  { name: '全部', id: '' },
  ...categories.value.map((category) => ({ name: category.name, id: category.id })),
]);
const categoryIndex = computed(() =>
  Math.max(
    categoryTabs.value.findIndex((tab) => tab.id === categoryId.value),
    0,
  ),
);

/** 筛选状态（与后端 ProductListQuery 扩展参数对齐；多平台同步/送检状态后端待接入）。 */
const filter = reactive<{
  status: 'all' | 'stock' | ProductStatus;
  ownership: '' | ProductOwnershipType;
  minPrice: string;
  maxPrice: string;
  brandId: string;
  brandName: string;
  usageCondition: '' | 'unused' | 'preowned';
  reservedState: '' | 'unlocked' | 'locked';
  storageLocation: string;
  audience: string;
  recycledStartDate: string;
  recycledEndDate: string;
  recyclingEmployeeIds: string[];
  recyclingTypeId: string;
  recyclingTypeName: string;
  appraiserIds: string[];
  warrantyCard: '' | 'with' | 'without';
  officialPriceLinked: '' | 'yes' | 'no';
  platformSync: string[];
  inspectionStatus: string;
}>({
  status: 'all',
  ownership: '',
  minPrice: '',
  maxPrice: '',
  brandId: '',
  brandName: '',
  usageCondition: '',
  reservedState: '',
  storageLocation: '',
  audience: '',
  recycledStartDate: '',
  recycledEndDate: '',
  recyclingEmployeeIds: [],
  recyclingTypeId: '',
  recyclingTypeName: '',
  appraiserIds: [],
  warrantyCard: '',
  officialPriceLinked: '',
  platformSync: [],
  inspectionStatus: '',
});

/** 快捷回收时间选中项。 */
const quickRecycledActive = ref('');

/** 筛选弹窗：左侧分类栏（u-cate-tab，mode=follow 全部平铺 + 点击定位）。 */
const FILTER_GROUPS = [
  { key: 'status', label: '上架状态' },
  { key: 'ownership', label: '商品属性' },
  { key: 'price', label: '销售价' },
  { key: 'brand', label: '品牌' },
  { key: 'condition', label: '成色' },
  { key: 'reserved', label: '锁单' },
  { key: 'warehouse', label: '临时仓' },
  { key: 'location', label: '商品位置' },
  { key: 'audience', label: '适用人群' },
  { key: 'recycledTime', label: '回收时间' },
  { key: 'recycler', label: '回收人员' },
  { key: 'recyclingType', label: '回收类型' },
  { key: 'appraiser', label: '鉴定人员' },
  { key: 'warrantyCard', label: '商品保卡' },
  { key: 'officialPrice', label: '关联公价' },
  { key: 'platformSync', label: '多平台同步' },
  { key: 'inspection', label: '送检状态' },
] as const;

/** 商品位置静态选项（与仓库字段文本匹配）。 */
const LOCATION_OPTIONS: ListPickerOption[] = [
  { id: 'none', name: '无' },
  { id: 'instore', name: '在店' },
  { id: 'dw', name: 'DW' },
];

/** 品牌 / 回收类型选项（接口拉取）。 */
const brandOptions = ref<ListPickerOption[]>([]);
const recyclingTypeOptions = ref<ListPickerOption[]>([]);

/** 子弹窗状态。 */
const pickers = reactive({
  brand: false,
  location: false,
  recyclingType: false,
  recycler: false,
  appraiser: false,
});

async function fetchProducts(reset = false): Promise<void> {
  if (reset) {
    page.value = 1;
    finished.value = false;
  }
  if (finished.value && !reset) return;
  loading.value = true;
  errorMessage.value = null;
  try {
    const query: ProductListQuery = {
      page: page.value,
      pageSize,
      keyword: keyword.value.trim() || undefined,
      categoryId: categoryId.value || undefined,
      stockState: filter.status === 'stock' ? 'in_stock' : undefined,
      status: filter.status === 'all' || filter.status === 'stock' ? undefined : filter.status,
      sortBy: 'updatedAt',
      sortOrder: 'desc',
      ownership: filter.ownership || undefined,
      minPrice: filter.minPrice || undefined,
      maxPrice: filter.maxPrice || undefined,
      brandId: filter.brandId || undefined,
      usageCondition: filter.usageCondition || undefined,
      reservedState: filter.reservedState || undefined,
      storageLocation: filter.storageLocation || undefined,
      audience: filter.audience || undefined,
      recycledStartAt: filter.recycledStartDate
        ? new Date(`${filter.recycledStartDate}T00:00:00`).toISOString()
        : undefined,
      recycledEndAt: filter.recycledEndDate
        ? new Date(`${filter.recycledEndDate}T23:59:59`).toISOString()
        : undefined,
      recyclingEmployeeIds: translateEmployeeIds(filter.recyclingEmployeeIds),
      recyclingTypeId: filter.recyclingTypeId || undefined,
      appraiserIds: translateEmployeeIds(filter.appraiserIds),
      warrantyCard: filter.warrantyCard || undefined,
      officialPriceLinked:
        filter.officialPriceLinked === 'yes'
          ? true
          : filter.officialPriceLinked === 'no'
            ? false
            : undefined,
    };
    const result = await listProducts(query);
    const list = result.list ?? [];
    products.value = reset ? list : [...products.value, ...list];
    finished.value = list.length < pageSize;
    page.value += 1;
    void resolveMedia(list.map((product) => primaryImage(product)));
  } catch (error: unknown) {
    errorMessage.value = error instanceof Error ? error.message : '商品列表加载失败';
  } finally {
    loading.value = false;
  }
}

/** 员工多选 id 翻译：'__none__'（未填写）→ 'none'（后端按 recyclingEmployeeId/appraiserEmployeeId 为空匹配）。 */
function translateEmployeeIds(ids: string[]): string[] | undefined {
  if (!ids.length) return undefined;
  return ids.map((id) => (id === '__none__' ? 'none' : id));
}

async function loadCategories(): Promise<void> {
  try {
    categories.value = await listCategories();
  } catch {
    // 分类加载失败不阻塞列表，仅回退到「全部」。
  }
}
async function loadOptions(): Promise<void> {
  try {
    const [brands, types] = await Promise.all([getIntakeBrands(), getRecyclingTypes()]);
    brandOptions.value = brands.map((brand) => ({ id: brand.id, name: brand.name }));
    recyclingTypeOptions.value = types.map((type) => ({ id: type.id, name: type.name }));
  } catch {
    brandOptions.value = [];
    recyclingTypeOptions.value = [];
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

/** u-tabs change：参数为 item 对象（含 index）。 */
function onTabChange(payload: { index: number } | number): void {
  const index = typeof payload === 'number' ? payload : payload.index;
  const target = categoryTabs.value[index];
  if (target && target.id !== categoryId.value) {
    categoryId.value = target.id;
    void fetchProducts(true);
  }
}

/**
 * 排序下拉：自定义实现。
 * u-dropdown 的遮罩宽度跟随其父容器（工具栏仅 240rpx），导致遮罩只覆盖一条，
 * 故改为「fixed 全屏遮罩 + absolute 面板」，遮罩覆盖整个列表区域。
 */
const SORT_OPTIONS = [
  { label: '按最近更新', value: 'updatedAt' },
  { label: '按销售价', value: 'price' },
  { label: '按库存', value: 'stock' },
] as const;
type SortValue = (typeof SORT_OPTIONS)[number]['value'];
const sortBy = ref<SortValue>('updatedAt');
const sortOpen = ref(false);
/** 下拉标题默认值：跟随当前选中项。 */
const sortTitle = computed(
  () => SORT_OPTIONS.find((option) => option.value === sortBy.value)?.label ?? '排序',
);
function toggleSort(): void {
  sortOpen.value = !sortOpen.value;
}
function onSortSelect(value: SortValue): void {
  sortOpen.value = false;
  if (value === sortBy.value) return;
  sortBy.value = value;
  void fetchProducts(true);
}

/** 选择器型分组：标题与已选值同行展示（示例图中「品牌 请选择 ›」形态）。 */
const PICKER_GROUP_KEYS = [
  'brand',
  'warehouse',
  'location',
  'recycler',
  'recyclingType',
  'appraiser',
];
function isPickerGroup(key: string): boolean {
  return PICKER_GROUP_KEYS.includes(key);
}
/** 选择器型分组的已选值文本；空串表示未选择。 */
function pickerValue(key: string): string {
  if (key === 'brand') return filter.brandName;
  if (key === 'location') return filter.storageLocation;
  if (key === 'recycler') {
    return filter.recyclingEmployeeIds.length ? `已选 ${filter.recyclingEmployeeIds.length} 人` : '';
  }
  if (key === 'recyclingType') return filter.recyclingTypeName;
  if (key === 'appraiser') {
    return filter.appraiserIds.length ? `已选 ${filter.appraiserIds.length} 人` : '';
  }
  return '';
}
/** 打开选择器型分组对应的子弹窗；临时仓后端待接入，给出明确反馈而非静默。 */
function openPicker(key: string): void {
  if (key === 'brand') pickers.brand = true;
  else if (key === 'location') pickers.location = true;
  else if (key === 'recyclingType') pickers.recyclingType = true;
  else if (key === 'recycler') pickers.recycler = true;
  else if (key === 'appraiser') pickers.appraiser = true;
  else if (key === 'warehouse') void uni.showToast({ title: '临时仓数据待接入', icon: 'none' });
}
/** 分组行点击：仅选择器型分组响应（其余分组靠内部选项点击）。 */
function onFilterGroupTap(key: string): void {
  if (isPickerGroup(key)) openPicker(key);
}

/**
 * 筛选弹窗左右联动（自定义实现，替换 u-cate-tab）。
 * u-cate-tab 在 `mounted` 时测量各分组位置，此时弹窗尚未显示、所有 rect 相同，
 * 于是 `arr` 全为 0 并被永久缓存；后续任意滚动都会命中「第 0 项」，
 * 表现为「先选中点击项，又跳回上架状态」。这里改为每次打开弹窗重新测量。
 */
const pageInstance = getCurrentInstance();
const filterMenuIntoView = ref('');
const filterPaneIntoView = ref('');
/** 左侧分类当前高亮项。 */
const activeFilterGroup = ref(0);
/** 右侧各分组的滚动偏移（相对第一个分组，与滚动位置无关）。 */
const filterGroupTops = ref<number[]>([]);

/** 测量右侧分组位置；需在弹窗渲染完成后调用。布局未就绪时自动重试。 */
function measureFilterGroups(attempt = 0): void {
  const proxy = pageInstance?.proxy;
  if (!proxy) return;
  uni
    .createSelectorQuery()
    .in(proxy)
    .selectAll('.filter-group')
    .boundingClientRect((res) => {
      const rects = (res ?? []) as Array<{ top?: number }>;
      const base = rects[0]?.top ?? 0;
      const tops = rects.map((rect) => (rect.top ?? 0) - base);
      // 弹窗尚未完成布局时，所有分组 top 相同（差值全 0），此时结果不可用。
      const usable = tops.length > 0 && tops.some((value) => value > 0);
      if (!usable) {
        if (attempt < 8) setTimeout(() => measureFilterGroups(attempt + 1), 120);
        return;
      }
      filterGroupTops.value = tops;
    })
    .exec();
}

function openFilter(): void {
  showFilter.value = true;
  activeFilterGroup.value = 0;
  filterMenuIntoView.value = '';
  filterPaneIntoView.value = '';
  void nextTick(() => {
    // 等 u-popup 过渡与内容布局完成再测量，避免拿到全 0 的位置数组。
    setTimeout(measureFilterGroups, 320);
  });
}
function closeFilter(): void {
  showFilter.value = false;
}
/** 点击左侧分类：右栏滚动到对应分组（同值不触发，故先清空再置入）。 */
function selectFilterGroup(index: number): void {
  activeFilterGroup.value = index;
  filterMenuIntoView.value = `fmenu-${index}`;
  filterPaneIntoView.value = '';
  setTimeout(() => {
    filterPaneIntoView.value = `fg-${index}`;
  }, 30);
}
/** 右栏滚动：按分组偏移反推高亮项。 */
function onFilterPaneScroll(event: { detail: { scrollTop: number } }): void {
  const tops = filterGroupTops.value;
  if (!tops.length) return;
  const top = event.detail.scrollTop + 1;
  let index = 0;
  for (let i = 0; i < tops.length; i += 1) {
    if (top >= (tops[i] ?? 0)) index = i;
    else break;
  }
  if (index === activeFilterGroup.value) return;
  activeFilterGroup.value = index;
  filterMenuIntoView.value = `fmenu-${index}`;
}

function handleRetry(): void {
  void fetchProducts(true);
}
function loadMore(): void {
  void fetchProducts();
}

/** 主图地址（原始路径，渲染走 srcOf）；无图时显示占位字母。 */
function primaryImage(product: ProductResponse): string {
  const image = product.images.find((item) => item.isPrimary) ?? product.images[0];
  return image ? image.url : '';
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

/** 筛选-子弹窗确认。 */
function onBrandConfirm(option: ListPickerOption | null): void {
  filter.brandId = option?.id ?? '';
  filter.brandName = option?.name ?? '';
}
function onLocationConfirm(option: ListPickerOption | null): void {
  filter.storageLocation = option?.name ?? '';
}
function onRecyclingTypeConfirm(option: ListPickerOption | null): void {
  filter.recyclingTypeId = option?.id ?? '';
  filter.recyclingTypeName = option?.name ?? '';
}
function onRecyclerConfirm(ids: string[]): void {
  filter.recyclingEmployeeIds = ids;
}
function onAppraiserFilterConfirm(ids: string[]): void {
  filter.appraiserIds = ids;
}

/** 快捷回收时间：今日/昨日/本周/本月/上月（自动补齐结束日期）。 */
function applyQuickRecycled(kind: 'today' | 'yesterday' | 'week' | 'month' | 'lastMonth'): void {
  quickRecycledActive.value = kind;
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (kind === 'today') {
    filter.recycledStartDate = formatLocalDate(start.toISOString());
    filter.recycledEndDate = filter.recycledStartDate;
    return;
  }
  if (kind === 'yesterday') {
    const yesterday = new Date(start.getTime() - 86_400_000);
    filter.recycledStartDate = formatLocalDate(yesterday.toISOString());
    filter.recycledEndDate = formatLocalDate(new Date(start.getTime() - 1).toISOString());
    return;
  }
  if (kind === 'week') {
    const day = (start.getDay() + 6) % 7;
    filter.recycledStartDate = formatLocalDate(new Date(start.getTime() - day * 86_400_000).toISOString());
    filter.recycledEndDate = formatLocalDate(new Date(start.getTime() + (6 - day) * 86_400_000).toISOString());
    return;
  }
  if (kind === 'month') {
    filter.recycledStartDate = formatLocalDate(new Date(now.getFullYear(), now.getMonth(), 1).toISOString());
    filter.recycledEndDate = formatLocalDate(new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString());
    return;
  }
  filter.recycledStartDate = formatLocalDate(new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString());
  filter.recycledEndDate = formatLocalDate(new Date(now.getFullYear(), now.getMonth(), 0).toISOString());
}

/** 筛选面板：重置。 */
function resetFilter(): void {
  filter.status = 'all';
  filter.ownership = '';
  filter.minPrice = '';
  filter.maxPrice = '';
  filter.brandId = '';
  filter.brandName = '';
  filter.usageCondition = '';
  filter.reservedState = '';
  filter.storageLocation = '';
  filter.audience = '';
  filter.recycledStartDate = '';
  filter.recycledEndDate = '';
  filter.recyclingEmployeeIds = [];
  filter.recyclingTypeId = '';
  filter.recyclingTypeName = '';
  filter.appraiserIds = [];
  filter.warrantyCard = '';
  filter.officialPriceLinked = '';
  filter.platformSync = [];
  filter.inspectionStatus = '';
  quickRecycledActive.value = '';
  void fetchProducts(true);
}

/** 筛选面板：确定。 */
function applyFilter(): void {
  showFilter.value = false;
  void fetchProducts(true);
}

/** 多平台同步选项：按「平台已打开 / 平台未打开」成对铺开，形成 2 列网格（示例图形态）。 */
const PLATFORM_SYNC_PLATFORMS = ['归集透明仓', '同行市场', 'eBay', '闲鱼', '95分', '抖店'];
const PLATFORM_SYNC_OPTIONS = PLATFORM_SYNC_PLATFORMS.flatMap((platform) => [
  { key: `${platform}-on`, label: `${platform}已打开` },
  { key: `${platform}-off`, label: `${platform}未打开` },
]);

/** 多平台同步：同平台互斥单选。 */
function togglePlatform(current: string[], key: string): string[] {
  const group = key.slice(0, -3);
  return current.includes(key)
    ? current.filter((item) => !item.startsWith(group))
    : [...current.filter((item) => !item.startsWith(group)), key];
}

onLoad(() => {
  void loadCategories();
  void loadOptions();
  void fetchProducts(true);
});
/** 从商品详情返回时刷新第一页，保证上下架状态、鉴定人员等最新。 */
onShow(() => {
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

    <u-tabs
      class="category-tabs"
      :list="categoryTabs"
      :current="categoryIndex"
      :scrollable="true"
      line-color="#D4A359"
      :active-style="{ color: '#8B5E2A', fontWeight: 700 }"
      :inactive-style="{ color: '#9e9a96' }"
      :line-width="36"
      :line-height="4"
      @change="onTabChange"
    />

    <view class="toolbar">
      <view class="sort-entry" @click="toggleSort">
        <text class="sort-entry-text" :class="{ 'sort-entry-text--open': sortOpen }">
          {{ sortTitle }}
        </text>
        <view class="sort-entry-arrow" :class="{ 'sort-entry-arrow--open': sortOpen }" />
      </view>
      <view class="toolbar-switch" @click="showAll = !showAll">
        <text class="toolbar-switch-text">显示全部信息</text>
        <view class="switch-dot" :class="{ 'switch-dot--on': showAll }" />
      </view>
      <view class="toolbar-filter" @click="openFilter">
        <image class="filter-icon" src="/static/merchant/filter.png" mode="aspectFit" />
        <text class="filter-text">筛选</text>
      </view>

      <!-- 排序下拉面板：相对工具栏定位，遮罩覆盖列表区域 -->
      <view v-if="sortOpen" class="sort-panel">
        <view
          v-for="option in SORT_OPTIONS"
          :key="option.value"
          class="sort-option"
          :class="{ 'sort-option--active': sortBy === option.value }"
          @click="onSortSelect(option.value)"
        >
          <text class="sort-option-text">{{ option.label }}</text>
        </view>
      </view>
    </view>
    <view v-if="sortOpen" class="sort-mask" @click="sortOpen = false" />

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
          <image v-if="primaryImage(product)" class="thumb" :src="srcOf(primaryImage(product))" mode="aspectFill" @error="onMediaError(primaryImage(product))" />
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

    <!-- 筛选弹窗：底部弹出，左侧分类索引 + 右侧全部条件平铺（自定义左右联动，替换 u-cate-tab） -->
    <u-popup :show="showFilter" mode="bottom" round="16" @close="closeFilter">
      <view class="filter-wrap">
        <view class="filter-head">
          <text class="filter-title">筛选</text>
          <text class="filter-close" @click="closeFilter">×</text>
        </view>
        <view class="filter-body">
          <!-- 左侧分类索引 -->
          <scroll-view
            class="filter-menu"
            scroll-y
            scroll-with-animation
            :scroll-into-view="filterMenuIntoView"
          >
            <view
              v-for="(group, index) in FILTER_GROUPS"
              :id="`fmenu-${index}`"
              :key="group.key"
              class="filter-menu__item"
              :class="{ 'filter-menu__item--active': activeFilterGroup === index }"
              @click="selectFilterGroup(index)"
            >
              <text class="filter-menu__text">{{ group.label }}</text>
            </view>
            <view class="filter-menu__pad" />
          </scroll-view>
          <!-- 右侧全部条件 -->
          <scroll-view
            class="filter-pane"
            scroll-y
            scroll-with-animation
            :scroll-into-view="filterPaneIntoView"
            @scroll="onFilterPaneScroll"
          >
            <view
              v-for="(item, index) in FILTER_GROUPS"
              :id="`fg-${index}`"
              :key="item.key"
              class="filter-group"
              :class="{ 'filter-group--pick': isPickerGroup(item.key) }"
              @click="onFilterGroupTap(item.key)"
            >
              <!-- 选择器型：标题与已选值同行（品牌 / 临时仓 / 商品位置 / 回收人员 / 回收类型 / 鉴定人员） -->
              <template v-if="isPickerGroup(item.key)">
                <text class="filter-pick-label">{{ item.label }}</text>
                <view class="filter-pick-right">
                  <text
                    class="filter-pick-value"
                    :class="{ 'filter-pick-value--empty': !pickerValue(item.key) }"
                  >{{ pickerValue(item.key) || (item.key === 'warehouse' ? '待接入' : '请选择') }}</text>
                  <text class="filter-pick-arrow">›</text>
                </view>
              </template>
              <template v-else>
                <text class="filter-group-title">{{ item.label }}</text>
                <!-- 上架状态 -->
                <view v-if="item.key === 'status'" class="filter-options filter-options--2">
                  <text
                    v-for="option in [
                      { label: '全部', value: 'all' },
                      { label: '在库', value: 'stock' },
                      { label: '已售', value: 'sold' },
                      { label: '已上架', value: 'active' },
                      { label: '未上架', value: 'archived' },
                      { label: '草稿', value: 'draft' },
                    ]"
                    :key="option.value"
                    class="filter-option"
                    :class="{ 'filter-option--active': filter.status === option.value }"
                    @click="filter.status = option.value as 'all' | 'stock' | ProductStatus"
                  >{{ option.label }}</text>
                </view>
                <!-- 商品属性 -->
                <view v-else-if="item.key === 'ownership'" class="filter-options filter-options--3">
                  <text
                    v-for="option in [
                      { label: '自有商品', value: 'owned' },
                      { label: '寄卖商品', value: 'consigned' },
                      { label: '其它', value: 'other' },
                    ]"
                    :key="option.value"
                    class="filter-option"
                    :class="{ 'filter-option--active': filter.ownership === option.value }"
                    @click="filter.ownership = option.value as '' | ProductOwnershipType"
                  >{{ option.label }}</text>
                </view>
                <!-- 销售价 -->
                <view v-else-if="item.key === 'price'" class="price-row">
                  <input
                    v-model="filter.minPrice"
                    class="price-input"
                    type="digit"
                    placeholder="最低价格"
                    placeholder-class="price-placeholder"
                  />
                  <text class="price-sep">—</text>
                  <input
                    v-model="filter.maxPrice"
                    class="price-input"
                    type="digit"
                    placeholder="最高价格"
                    placeholder-class="price-placeholder"
                  />
                </view>
                <!-- 成色 -->
                <view v-else-if="item.key === 'condition'" class="filter-options filter-options--2">
                  <text
                    v-for="option in [
                      { label: '闲置未使用', value: 'unused' },
                      { label: '二手', value: 'preowned' },
                    ]"
                    :key="option.value"
                    class="filter-option"
                    :class="{ 'filter-option--active': filter.usageCondition === option.value }"
                    @click="filter.usageCondition = option.value as '' | 'unused' | 'preowned'"
                  >{{ option.label }}</text>
                </view>
                <!-- 锁单 -->
                <view v-else-if="item.key === 'reserved'" class="filter-options filter-options--2">
                  <text
                    v-for="option in [
                      { label: '未锁单', value: 'unlocked' },
                      { label: '锁单', value: 'locked' },
                    ]"
                    :key="option.value"
                    class="filter-option"
                    :class="{ 'filter-option--active': filter.reservedState === option.value }"
                    @click="filter.reservedState = option.value as '' | 'unlocked' | 'locked'"
                  >{{ option.label }}</text>
                </view>
                <!-- 适用人群 -->
                <view v-else-if="item.key === 'audience'" class="filter-options filter-options--3">
                  <text
                    v-for="option in ['男', '女', '通用']"
                    :key="option"
                    class="filter-option"
                    :class="{ 'filter-option--active': filter.audience === option }"
                    @click="filter.audience = filter.audience === option ? '' : option"
                  >{{ option }}</text>
                </view>
                <!-- 回收时间：日期区间 + 快捷区间 -->
                <template v-else-if="item.key === 'recycledTime'">
                  <view class="date-row">
                    <picker class="date-picker" mode="date" :value="filter.recycledStartDate" @change="(event: any) => { filter.recycledStartDate = event.detail.value; quickRecycledActive = ''; }">
                      <view class="date-box" :class="{ 'date-box--empty': !filter.recycledStartDate }">
                        {{ filter.recycledStartDate || '开始时间' }}
                      </view>
                    </picker>
                    <text class="date-sep">至</text>
                    <picker class="date-picker" mode="date" :value="filter.recycledEndDate" @change="(event: any) => { filter.recycledEndDate = event.detail.value; quickRecycledActive = ''; }">
                      <view class="date-box" :class="{ 'date-box--empty': !filter.recycledEndDate }">
                        {{ filter.recycledEndDate || '结束时间' }}
                      </view>
                    </picker>
                  </view>
                  <view class="filter-options filter-options--3">
                    <text
                      v-for="quick in [
                        { label: '今日', value: 'today' },
                        { label: '昨日', value: 'yesterday' },
                        { label: '本周', value: 'week' },
                        { label: '本月', value: 'month' },
                        { label: '上月', value: 'lastMonth' },
                      ]"
                      :key="quick.value"
                      class="filter-option"
                      :class="{ 'filter-option--active': quickRecycledActive === quick.value }"
                      @click="applyQuickRecycled(quick.value as 'today' | 'yesterday' | 'week' | 'month' | 'lastMonth')"
                    >{{ quick.label }}</text>
                  </view>
                </template>
                <!-- 商品保卡 -->
                <view v-else-if="item.key === 'warrantyCard'" class="filter-options filter-options--2">
                  <text
                    v-for="option in [
                      { label: '有', value: 'with' },
                      { label: '无', value: 'without' },
                    ]"
                    :key="option.value"
                    class="filter-option"
                    :class="{ 'filter-option--active': filter.warrantyCard === option.value }"
                    @click="filter.warrantyCard = option.value as '' | 'with' | 'without'"
                  >{{ option.label }}</text>
                </view>
                <!-- 关联公价 -->
                <view v-else-if="item.key === 'officialPrice'" class="filter-options filter-options--2">
                  <text
                    v-for="option in [
                      { label: '未关联', value: 'no' },
                      { label: '已关联', value: 'yes' },
                    ]"
                    :key="option.value"
                    class="filter-option"
                    :class="{ 'filter-option--active': filter.officialPriceLinked === option.value }"
                    @click="filter.officialPriceLinked = option.value as '' | 'yes' | 'no'"
                  >{{ option.label }}</text>
                </view>
                <!-- 多平台同步（预留）：每平台「已打开 / 未打开」成对，2 列网格 -->
                <view v-else-if="item.key === 'platformSync'" class="filter-options filter-options--2">
                  <text
                    v-for="option in PLATFORM_SYNC_OPTIONS"
                    :key="option.key"
                    class="filter-option"
                    :class="{ 'filter-option--active': filter.platformSync.includes(option.key) }"
                    @click="filter.platformSync = togglePlatform(filter.platformSync, option.key)"
                  >{{ option.label }}</text>
                </view>
                <!-- 送检状态（预留） -->
                <view v-else-if="item.key === 'inspection'" class="filter-options filter-options--3">
                  <text
                    v-for="option in ['未送检', '送检中', '已鉴别']"
                    :key="option"
                    class="filter-option"
                    :class="{ 'filter-option--active': filter.inspectionStatus === option }"
                    @click="filter.inspectionStatus = filter.inspectionStatus === option ? '' : option"
                  >{{ option }}</text>
                </view>
              </template>
            </view>
            <view class="filter-pane__pad" />
          </scroll-view>
        </view>
        <view class="filter-actions">
          <button class="btn btn--ghost" @click="resetFilter">重置</button>
          <button class="btn btn--primary" @click="applyFilter">确定</button>
        </view>
      </view>
    </u-popup>

    <!-- 子弹窗：品牌 / 商品位置 / 回收类型 / 回收人员 / 鉴定人员 -->
    <ListPicker
      v-model="pickers.brand"
      title="品牌"
      :options="brandOptions"
      :selected-id="filter.brandId"
      @confirm="onBrandConfirm"
    />
    <ListPicker
      v-model="pickers.location"
      title="商品位置"
      :options="LOCATION_OPTIONS"
      :selected-id="filter.storageLocation"
      @confirm="onLocationConfirm"
    />
    <ListPicker
      v-model="pickers.recyclingType"
      title="回收类型"
      :options="recyclingTypeOptions"
      :selected-id="filter.recyclingTypeId"
      @confirm="onRecyclingTypeConfirm"
    />
    <EmployeeMultiPicker
      v-model="pickers.recycler"
      title="回收人员"
      :selected-ids="filter.recyclingEmployeeIds"
      include-none
      @confirm="onRecyclerConfirm"
    />
    <EmployeeMultiPicker
      v-model="pickers.appraiser"
      title="鉴定人员"
      :selected-ids="filter.appraiserIds"
      @confirm="onAppraiserFilterConfirm"
    />

    <!-- 鉴定人员修改（卡片内"更改"） -->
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
/* 顶栏不设 z-index：让全屏遮罩可以盖住搜索框/开关，仅排序面板浮在遮罩之上 */
.search-bar {
  padding: 0 32rpx 16rpx;
}
.category-tabs {
  margin: 0 32rpx 12rpx;
}
.toolbar {
  position: relative;
  display: flex;
  align-items: center;
  gap: 20rpx;
  padding: 12rpx 32rpx 16rpx;
}
/* 排序入口 */
.sort-entry {
  display: flex;
  align-items: center;
  gap: 8rpx;
}
.sort-entry-text {
  color: var(--theme-text-muted);
  font-size: 24rpx;
}
.sort-entry-text--open {
  color: #8b5e2a;
  font-weight: 600;
}
.sort-entry-arrow {
  width: 0;
  height: 0;
  border-left: 8rpx solid transparent;
  border-right: 8rpx solid transparent;
  border-top: 10rpx solid var(--theme-text-muted);
  transition: transform 0.15s ease;
}
.sort-entry-arrow--open {
  transform: rotate(180deg);
  border-top-color: #8b5e2a;
}
/* 排序下拉面板：位于全屏遮罩之上（工具栏未建立层叠上下文，故 41 > 40 生效） */
.sort-panel {
  position: absolute;
  top: 100%;
  left: 32rpx;
  z-index: 41;
  min-width: 280rpx;
  padding: 8rpx 0;
  border: 1rpx solid var(--theme-border-soft);
  border-radius: 16rpx;
  background: var(--theme-surface);
  box-shadow: 0 12rpx 32rpx rgba(28, 25, 23, 0.12);
}
.sort-option {
  padding: 24rpx 28rpx;
}
.sort-option-text {
  color: var(--theme-text-secondary);
  font-size: 26rpx;
}
.sort-option--active {
  background: var(--theme-accent-soft);
}
.sort-option--active .sort-option-text {
  color: #b45309;
  font-weight: 700;
}
/* 遮罩：全屏覆盖（含搜索框/分类/工具栏），仅排序面板浮在其上 */
.sort-mask {
  position: fixed;
  left: 0;
  top: 0;
  z-index: 40;
  width: 100vw;
  height: 100vh;
  background: rgba(28, 25, 23, 0.3);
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
  display: flex;
  align-items: center;
  gap: 8rpx;
  padding: 4rpx 0 4rpx 8rpx;
}
.filter-icon {
  width: 36rpx;
  height: 36rpx;
  display: block;
}
.filter-text {
  color: var(--theme-text-muted);
  font-size: 26rpx;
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

/* ── 筛选弹窗 ── */
.filter-wrap {
  display: flex;
  flex-direction: column;
  max-height: 92vh;
  overflow: hidden;
  background: var(--theme-surface);
  box-sizing: border-box;
}
/* 筛选标题：居中，关闭按钮绝对定位在右 */
.filter-head {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 28rpx 32rpx 20rpx;
}
.filter-title {
  color: var(--theme-text);
  font-family: $font-display;
  font-size: 34rpx;
  font-weight: 700;
}
.filter-close {
  position: absolute;
  right: 24rpx;
  top: 50%;
  transform: translateY(-50%);
  padding: 8rpx 16rpx;
  color: var(--theme-text-muted);
  font-size: 40rpx;
  line-height: 1;
}
/* 左右两栏：左侧分类索引 + 右侧全部条件平铺 */
.filter-body {
  display: flex;
  height: 62vh;
  overflow: hidden;
}
.filter-menu {
  width: 180rpx;
  height: 100%;
  flex-shrink: 0;
  background: var(--theme-bg-muted);
}
.filter-menu__item {
  display: flex;
  align-items: center;
  height: 96rpx;
  padding: 0 20rpx;
  border-left: 6rpx solid transparent;
  color: var(--theme-text-muted);
  font-size: 25rpx;
}
.filter-menu__item--active {
  border-left-color: var(--theme-accent);
  background: var(--theme-surface);
  color: var(--theme-text);
  font-size: 26rpx;
  font-weight: 700;
}
.filter-menu__text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
/* 底部分类也可滚动到顶部（与右栏等高，保证最后一个分组能对齐到顶部） */
.filter-menu__pad {
  height: 62vh;
}
.filter-pane {
  flex: 1;
  min-width: 0;
  height: 100%;
  background: var(--theme-surface);
}
/* 末尾留白：与右栏等高，保证最后一个分组也能滚动到顶部 */
.filter-pane__pad {
  height: 62vh;
}
/* 分组：标题在上 + 内容在下 */
.filter-group {
  padding: 28rpx 32rpx 8rpx;
  border-bottom: 1rpx solid var(--theme-border-soft);
}
/* 选择器型分组：标题与已选值同行 */
.filter-group--pick {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 96rpx;
  padding-top: 0;
  padding-bottom: 0;
}
.filter-group-title {
  display: block;
  margin-bottom: 20rpx;
  color: var(--theme-text);
  font-size: 28rpx;
  font-weight: 700;
}
/* 选项网格：--2 / --3 控制每行列数（示例图为固定均分，非自适应） */
.filter-options {
  display: flex;
  flex-wrap: wrap;
  gap: 16rpx;
  padding-bottom: 20rpx;
}
.filter-options--2 .filter-option {
  width: calc((100% - 16rpx) / 2);
}
.filter-options--3 .filter-option {
  width: calc((100% - 32rpx) / 3);
}
.filter-option {
  box-sizing: border-box;
  min-height: 76rpx;
  padding: 0 16rpx;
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
.filter-option--active {
  background: var(--theme-accent-soft);
  color: #b45309;
  font-weight: 700;
}
/* 选择器型：标题 + 已选值 + 箭头 */
.filter-pick-label {
  color: var(--theme-text);
  font-size: 28rpx;
  font-weight: 700;
}
.filter-pick-right {
  display: flex;
  align-items: center;
  gap: 8rpx;
}
.filter-pick-value {
  color: var(--theme-text);
  font-size: 26rpx;
}
.filter-pick-value--empty {
  color: var(--theme-text-muted);
}
.filter-pick-arrow {
  color: var(--theme-text-muted);
  font-size: 32rpx;
}
/* 销售价 */
.price-row {
  display: flex;
  align-items: center;
  gap: 20rpx;
  padding-bottom: 20rpx;
}
.price-input {
  flex: 1;
  height: 88rpx;
  padding: 0 24rpx;
  border: 1rpx solid var(--theme-border);
  border-radius: 14rpx;
  background: var(--theme-surface);
  color: var(--theme-text);
  font-size: 28rpx;
  box-sizing: border-box;
}
.price-placeholder {
  color: var(--theme-text-muted);
}
.price-sep {
  color: var(--theme-text-muted);
  font-size: 28rpx;
}
/* 回收时间：日期区间 + 快捷区间 */
.date-row {
  display: flex;
  align-items: center;
  gap: 16rpx;
  margin-bottom: 20rpx;
}
.date-picker {
  flex: 1;
}
.date-box {
  height: 88rpx;
  border: 1rpx solid var(--theme-border);
  border-radius: 14rpx;
  background: var(--theme-surface);
  color: var(--theme-text);
  font-size: 28rpx;
  line-height: 88rpx;
  text-align: center;
}
.date-box--empty {
  color: var(--theme-text-muted);
}
.date-sep {
  color: var(--theme-text-muted);
  font-size: 28rpx;
}
.filter-actions {
  display: flex;
  gap: 20rpx;
  padding: 20rpx 32rpx;
  border-top: 1rpx solid var(--theme-border-soft);
}
.btn {
  flex: 1;
  height: 88rpx;
  border-radius: 999rpx;
  font-size: 28rpx;
  font-weight: 600;
  line-height: 88rpx;
  text-align: center;
}
.btn--ghost {
  border: 1rpx solid var(--theme-border);
  background: var(--theme-surface);
  color: var(--theme-text-secondary);
}
.btn--primary {
  background: var(--theme-accent);
  color: #ffffff;
}
</style>
