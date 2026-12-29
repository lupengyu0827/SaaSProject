<!--
  锁单商品列表（人工预留库存）
  ─────────────────────────
  - 数据源：GET /api/commerce/product-reservations（契约见 product-reservation.ts）
  - 状态机：active=锁定中 / converted=已转成交 / canceled=已取消 / expired=已过期
  - 顶部工具栏：“我锁单数量”（Gateway actorId 口径）与“筛选”平级
  - 分类切换用 u-tabs；锁单人员筛选 = 员工选择弹窗（支持搜索）；锁单时间快捷+自定义起止
-->
<script setup lang="ts">
import type {
  CategoryResponse,
  IntakeEmployeeResponse,
  ProductReservationListQuery,
  ProductReservationResponse,
  ProductReservationStatus,
} from '@saas/contracts';
import { computed, reactive, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';

import { listProductReservations } from '../../api/modules/reservation.api';
import { listCategories } from '../../api/modules/product.api';
import { absoluteMediaUrl } from '../../utils/media-url';
import { formatLocalDateTime, formatLocalDate } from '../../utils/datetime';
import StatePanel from '../../components/common/StatePanel.vue';
import EmployeePicker from '../../components/common/EmployeePicker.vue';
import { useAppTheme } from '../../composables/use-app-theme';
import { useMediaResolver } from '../../composables/use-media-resolver';

const { themeClass } = useAppTheme();
/** 私有媒体下载兜底（新上传资产为私有路径，<image> 无法带鉴权头）。 */
const { resolve: resolveMedia, fallback: onMediaError, srcOf } = useMediaResolver();

const RESERVATION_TEXT: Record<ProductReservationStatus, string> = {
  active: '锁定中',
  converted: '已转成交',
  canceled: '已取消',
  expired: '已过期',
};

const list = ref<ProductReservationResponse[]>([]);
const categories = ref<CategoryResponse[]>([]);
const total = ref(0);
const myActiveCount = ref(0);
const keyword = ref('');
const categoryId = ref('');
const status = ref<ProductReservationStatus>('active');
const loading = ref(true);
const errorMessage = ref<string | null>(null);
const page = ref(1);
const pageSize = 10;
const finished = ref(false);
const showFilter = ref(false);
const showEmployeePicker = ref(false);

const filter = reactive<{
  lockedBy: string; // 员工 id
  lockedByName: string; // 显示名
  depositStatus: 'all' | 'paid' | 'unpaid';
  startDate: string;
  endDate: string;
}>({ lockedBy: '', lockedByName: '', depositStatus: 'all', startDate: '', endDate: '' });

/** u-tabs 数据源（分类）。 */
const categoryTabs = computed(() => [
  { name: '全部', id: '' },
  ...categories.value.map((c) => ({ name: c.name, id: c.id })),
]);
const categoryIndex = computed(() => Math.max(0, categoryTabs.value.findIndex((t) => t.id === categoryId.value)));

/** u-tabs change 回调：第一个参数为 item 对象（含 index），仅 index 有意义时刷新。 */
function onTabChange(payload: { index: number } | number): void {
  const index = typeof payload === 'number' ? payload : payload.index;
  const target = categoryTabs.value[index];
  if (target && target.id !== categoryId.value) {
    categoryId.value = target.id;
    void fetchReservations(true);
  }
}

async function fetchReservations(reset = false): Promise<void> {
  if (reset) {
    page.value = 1;
    finished.value = false;
  }
  if (finished.value && !reset) return;
  loading.value = true;
  errorMessage.value = null;
  try {
    const query: ProductReservationListQuery = {
      page: page.value,
      pageSize,
      keyword: keyword.value.trim() || undefined,
      categoryId: categoryId.value || undefined,
      status: status.value,
      lockedBy: filter.lockedBy || undefined,
      depositStatus: filter.depositStatus === 'all' ? undefined : filter.depositStatus,
      lockedStartAt: filter.startDate ? new Date(`${filter.startDate}T00:00:00`).toISOString() : undefined,
      lockedEndAt: filter.endDate ? new Date(`${filter.endDate}T23:59:59`).toISOString() : undefined,
      sortBy: 'lockedAt',
      sortOrder: 'desc',
    };
    const result = await listProductReservations(query);
    const items = result.list ?? [];
    list.value = reset ? items : [...list.value, ...items];
    total.value = result.total ?? 0;
    myActiveCount.value = result.summary?.myActiveCount ?? 0;
    finished.value = items.length < pageSize;
    page.value += 1;
    void resolveMedia(items.map((reservation) => reservation.product?.primaryImage));
  } catch (error: unknown) {
    errorMessage.value = error instanceof Error ? error.message : '锁单列表加载失败';
  } finally {
    loading.value = false;
  }
}

async function loadCategories(): Promise<void> {
  try {
    categories.value = await listCategories();
  } catch {
    // 分类加载失败不阻塞列表。
  }
}

let keywordTimer: ReturnType<typeof setTimeout> | undefined;
function onKeywordInput(): void {
  if (keywordTimer) clearTimeout(keywordTimer);
  keywordTimer = setTimeout(() => void fetchReservations(true), 350);
}

function handleRetry(): void {
  void fetchReservations(true);
}
function loadMore(): void {
  void fetchReservations();
}

/** 锁单人员：员工弹窗确认（null = 清除）。 */
function onEmployeeConfirm(employee: IntakeEmployeeResponse | null): void {
  if (employee) {
    filter.lockedBy = employee.id;
    filter.lockedByName = employee.displayName;
  } else {
    filter.lockedBy = '';
    filter.lockedByName = '';
  }
}

/** 当前生效的快捷时间项（决定 quick-chip 选中态）。 */
const quickActive = ref<'today' | 'yesterday' | 'week' | 'month' | 'lastMonth' | ''>('');

/** 快捷时间范围：今日 / 昨日 / 本周 / 本月 / 上月（自动补齐结束日期）。 */
function applyQuickRange(kind: 'today' | 'yesterday' | 'week' | 'month' | 'lastMonth'): void {
  quickActive.value = kind;
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (kind === 'today') {
    filter.startDate = formatLocalDate(start.toISOString());
    filter.endDate = filter.startDate;
    return;
  }
  if (kind === 'yesterday') {
    const yesterday = new Date(start.getTime() - 86_400_000);
    filter.startDate = formatLocalDate(yesterday.toISOString());
    filter.endDate = formatLocalDate(new Date(start.getTime() - 1).toISOString());
    return;
  }
  if (kind === 'week') {
    const day = (start.getDay() + 6) % 7; // 周一为一周起点
    filter.startDate = formatLocalDate(new Date(start.getTime() - day * 86_400_000).toISOString());
    filter.endDate = formatLocalDate(new Date(start.getTime() + (6 - day) * 86_400_000).toISOString());
    return;
  }
  if (kind === 'month') {
    filter.startDate = formatLocalDate(new Date(now.getFullYear(), now.getMonth(), 1).toISOString());
    filter.endDate = formatLocalDate(new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString());
    return;
  }
  const firstOfThisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const lastOfLastMonth = new Date(firstOfThisMonth.getTime() - 1);
  filter.startDate = formatLocalDate(new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString());
  filter.endDate = formatLocalDate(lastOfLastMonth.toISOString());
}

function resetFilter(): void {
  filter.lockedBy = '';
  filter.lockedByName = '';
  filter.depositStatus = 'all';
  filter.startDate = '';
  filter.endDate = '';
  quickActive.value = '';
  void fetchReservations(true);
}
function applyFilter(): void {
  showFilter.value = false;
  void fetchReservations(true);
}

function primaryImage(item: ProductReservationResponse): string {
  return item.product?.primaryImage ? absoluteMediaUrl(item.product.primaryImage) : '';
}
function depositText(item: ProductReservationResponse): string {
  if (item.depositDeclaredAmount == null) return '未登记';
  return `¥ ${item.depositDeclaredAmount}`;
}

function openDetail(item: ProductReservationResponse): void {
  uni.setStorageSync('reservation-preview', item);
  void uni.navigateTo({ url: `/pages/lock/detail?id=${encodeURIComponent(item.id)}` });
}

function onStartDateChange(e: { detail: { value: string } }): void {
  filter.startDate = e.detail.value;
}
function onEndDateChange(e: { detail: { value: string } }): void {
  filter.endDate = e.detail.value;
}

onLoad(() => {
  void loadCategories();
  void fetchReservations(true);
});
</script>

<template>
  <view class="page" :class="themeClass">
    <view class="search-bar">
      <u-search
v-model="keyword" placeholder="搜索商品名称/描述/独立编码/系统编码" shape="round" :clearabled="true"
        :show-action="false" bg-color="#FFFFFF" border-color="#E7E3DC" @change="onKeywordInput"
        @clear="onKeywordInput" />
    </view>

    <view class="toolbar">
      <view class="toolbar-stats">
        <text class="stats-label">我锁单数量</text>
        <text class="stats-value">{{ myActiveCount }}</text>
      </view>
      <view class="toolbar-spacer" />
      <view class="toolbar-filter" @click="showFilter = true">
        <image class="filter-icon" src="/static/icons/filter.png" mode="aspectFit" />
        <text class="filter-text">筛选</text>
      </view>
    </view>

    <u-tabs
class="category-tabs" :list="categoryTabs" :current="categoryIndex" :scrollable="true" line-color="#D4A359"
      :active-style="{ color: '#8B5E2A', fontWeight: 700 }" :inactive-style="{ color: '#9e9a96' }" :line-width="36"
      :line-height="4" @change="onTabChange" />

    <view v-if="errorMessage" class="state">
      <StatePanel
eyebrow="LOAD ERROR" title="锁单列表加载失败" :description="errorMessage" action-label="重新加载"
        @action="handleRetry" />
    </view>
    <view v-else-if="!loading && !list.length" class="state">
      <StatePanel eyebrow="EMPTY" title="暂无锁单~" description="锁定商品后会出现在这里" />
    </view>
    <scroll-view v-else class="list" scroll-y @scrolltolower="loadMore">
      <view v-for="item in list" :key="item.id" class="card" @click="openDetail(item)">
        <view class="card-main">
          <image
v-if="primaryImage(item)" class="thumb" :src="srcOf(primaryImage(item))" mode="aspectFill"
            @error="onMediaError(primaryImage(item))" />
          <view v-else class="thumb thumb--empty">
            <text class="thumb-letter">{{ (item.product?.name || '?').slice(0, 1) }}</text>
          </view>
          <view class="card-copy">
            <view class="card-line">
              <text class="status-tag" :class="`status-tag--${item.status}`">{{ RESERVATION_TEXT[item.status] }}</text>
              <text class="name">{{ item.product?.name || '商品已删除' }}</text>
            </view>
            <view class="card-meta">
              <text class="meta-item">锁单人：{{ item.lockedByName || '—' }}</text>
              <text class="meta-item">锁单时间：{{ formatLocalDateTime(item.lockedAt) }}</text>
            </view>
            <view class="card-meta">
              <text class="meta-item">数量 {{ item.quantity }}</text>
              <text class="meta-item">定金 {{ depositText(item) }}</text>
              <text class="meta-item deposit-badge" :class="{ 'deposit-badge--unpaid': item.depositStatus !== 'paid' }">
                {{ item.depositStatus === 'paid' ? '已收' : item.depositStatus === 'unpaid' ? '未收' : '未登记' }}
              </text>
            </view>
            <view class="card-meta">
              <text class="meta-item">预计成交：{{ item.expectedDealAmount == null ? '¥ 0' : `¥ ${item.expectedDealAmount}`
              }}</text>
            </view>
          </view>
        </view>
        <view v-if="item.status !== 'active'" class="card-foot">
          <text class="expand">{{ item.cancelReason || (item.status === 'converted' ? '已转为成交' : '') }}</text>
        </view>
      </view>
      <view v-if="loading" class="list-foot">加载中…</view>
      <view v-else-if="finished" class="list-foot">— 已到底，共 {{ total }} 条 —</view>
    </scroll-view>

    <!-- 筛选弹窗（底部抽屉） -->
    <u-popup :show="showFilter" mode="bottom" round="16" @close="showFilter = false">
      <view class="filter-panel">
        <text class="filter-title">筛选</text>
        <view class="filter-group">
          <text class="filter-label">锁单人员</text>
          <view class="select-row" @click="showEmployeePicker = true">
            <text :class="['select-value', { 'select-value--placeholder': !filter.lockedByName }]">
              {{ filter.lockedByName || '不限' }}
            </text>
            <text class="select-arrow">›</text>
          </view>
        </view>
        <view class="filter-group">
          <text class="filter-label">定金</text>
          <view class="filter-options">
            <text
v-for="option in [
              { label: '全部', value: 'all' },
              { label: '已收', value: 'paid' },
              { label: '未收', value: 'unpaid' },
            ]" :key="option.value" class="filter-option"
              :class="{ 'filter-option--active': filter.depositStatus === option.value }"
              @click="filter.depositStatus = option.value as 'all' | 'paid' | 'unpaid'">{{ option.label }}</text>
          </view>
        </view>
        <view class="filter-group">
          <text class="filter-label">锁单时间</text>
          <view class="quick-row">
            <text
v-for="quick in [
              { label: '今日', value: 'today' },
              { label: '昨日', value: 'yesterday' },
              { label: '本周', value: 'week' },
              { label: '本月', value: 'month' },
              { label: '上月', value: 'lastMonth' },
            ]" :key="quick.value" class="quick-chip"
              :class="{ 'quick-chip--active': quickActive === quick.value }"
              @click="applyQuickRange(quick.value as 'today' | 'yesterday' | 'week' | 'month' | 'lastMonth')">{{
                quick.label }}</text>
          </view>
          <view class="date-row">
            <picker class="date-picker" mode="date" :value="filter.startDate" @change="onStartDateChange">
              <view class="date-box" :class="{ 'date-box--empty': !filter.startDate }">
                {{ filter.startDate || '开始时间' }}
              </view>
            </picker>
            <text class="date-sep">至</text>
            <picker class="date-picker" mode="date" :value="filter.endDate" @change="onEndDateChange">
              <view class="date-box" :class="{ 'date-box--empty': !filter.endDate }">
                {{ filter.endDate || '结束时间' }}
              </view>
            </picker>
          </view>
        </view>
        <view class="filter-actions">
          <button class="btn btn--ghost" @click="resetFilter">重置</button>
          <button class="btn btn--primary" @click="applyFilter">确定</button>
        </view>
      </view>
    </u-popup>

    <EmployeePicker
      v-model="showEmployeePicker"
      title="锁单人员"
      searchable
      allow-clear
      :selected-id="filter.lockedBy"
      @confirm="onEmployeeConfirm"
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

.stats-bar {
  display: flex;
  align-items: baseline;
  gap: 12rpx;
  padding: 20rpx 32rpx 8rpx;
}

.stats-label {
  color: var(--theme-text-muted);
  font-size: 26rpx;
}

.stats-value {
  color: var(--theme-accent);
  font-family: $font-display;
  font-size: 40rpx;
  font-weight: 700;
}

.search-bar {
  padding: 16rpx 32rpx 8rpx;
}

.category-tabs {
  margin: 4rpx 32rpx 24rpx;
}

.toolbar {
  display: flex;
  align-items: center;
  padding: 16rpx 32rpx 12rpx;
}

.toolbar-stats {
  display: flex;
  align-items: baseline;
  gap: 12rpx;
}

.toolbar-spacer {
  flex: 1;
}

.toolbar-filter {
  display: flex;
  align-items: center;
  gap: 10rpx;
  padding: 8rpx 0 8rpx 16rpx;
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
  padding: 20rpx 32rpx calc(32rpx + env(safe-area-inset-bottom));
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
  gap: 8rpx;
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
  color: #b45309;
  background: #f5ece1;
}

.status-tag--converted {
  color: #047857;
  background: #ecfdf5;
}

.status-tag--canceled,
.status-tag--expired {
  color: #706e6b;
  background: #f1f2f3;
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
  flex-wrap: wrap;
  gap: 20rpx;
  align-items: center;
}

.meta-item {
  color: var(--theme-text-muted);
  font-size: 22rpx;
}

.deposit-badge {
  padding: 2rpx 10rpx;
  border-radius: 8rpx;
  color: #047857;
  background: #ecfdf5;
  font-weight: 600;
}

.deposit-badge--unpaid {
  color: #b45309;
  background: #f5ece1;
}

.card-foot {
  display: flex;
  justify-content: flex-end;
  margin-top: 12rpx;
  padding-top: 12rpx;
  border-top: 1rpx solid var(--theme-border-soft);
}

.expand {
  color: var(--theme-accent);
  font-size: 22rpx;
}

.list-foot {
  padding: 24rpx 0;
  color: var(--theme-text-muted);
  font-size: 22rpx;
  text-align: center;
}

.filter-panel {
  max-height: 72vh;
  overflow-y: auto;
  /* 安全区由 u-popup 统一处理，避免按钮离底部过远 */
  padding: 32rpx 32rpx 40rpx;
}

.filter-title {
  display: block;
  margin-bottom: 24rpx;
  color: var(--theme-text);
  font-family: $font-display;
  font-size: 32rpx;
  font-weight: 700;
  text-align: center;
}

.filter-group {
  margin-bottom: 28rpx;
}

.filter-label {
  display: block;
  margin-bottom: 12rpx;
  color: var(--theme-text);
  font-size: 26rpx;
  font-weight: 600;
}

.filter-options {
  display: flex;
  gap: 20rpx;
}

.filter-option {
  flex: 1;
  padding: 16rpx 0;
  border-radius: 12rpx;
  background: var(--theme-bg);
  color: var(--theme-text-muted);
  font-size: 26rpx;
  text-align: center;
}

.filter-option--active {
  background: var(--theme-accent-soft);
  color: #b45309;
  font-weight: 700;
}

.quick-row {
  display: flex;
  gap: 16rpx;
  margin-bottom: 20rpx;
}

.quick-chip {
  flex: 1;
  padding: 16rpx 0;
  border-radius: 12rpx;
  background: var(--theme-bg);
  color: var(--theme-text-muted);
  font-size: 24rpx;
  text-align: center;
}
.quick-chip--active {
  background: var(--theme-accent-soft);
  color: #b45309;
  font-weight: 700;
}

.date-row {
  display: flex;
  align-items: center;
  gap: 16rpx;
}

.date-picker {
  display: inline-block;
  width: 40%;
}

.date-box {
  flex: 1;
  width: 100%;
  height: 70rpx;
  border-radius: 14rpx;
  background: var(--theme-surface);
  border: 1rpx solid var(--theme-border);
  color: var(--theme-text);
  font-size: 30rpx;
  line-height: 70rpx;
  text-align: center;
}

.date-box--empty {
  color: var(--theme-text-muted);
}

.date-sep {
  color: var(--theme-text-muted);
  font-size: 28rpx;
}

.select-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 88rpx;
  padding: 0 24rpx;
  border-radius: 12rpx;
  background: var(--theme-bg);
}

.select-value {
  flex: 1;
  color: var(--theme-text);
  font-size: 28rpx;
}

.select-value--placeholder {
  color: var(--theme-text-muted);
}

.select-arrow {
  color: var(--theme-text-muted);
  font-size: 32rpx;
}

.filter-actions {
  display: flex;
  gap: 24rpx;
}

.btn {
  flex: 1;
  height: 84rpx;
  border-radius: 12rpx;
  font-size: 28rpx;
  line-height: 84rpx;
}

.btn::after {
  border: 0;
}

.btn--ghost {
  background: var(--theme-bg);
  color: var(--theme-text);
}

.btn--primary {
  background: var(--theme-accent);
  color: #ffffff;
  font-weight: 600;
}
</style>
