<!--
  商品操作日志（经营活动）
  ─────────────────────────
  - 数据源：GET /api/commerce/products/:id/activities（业务审计，非 HTTP 日志）
  - 标签：重要操作 / 特殊操作 / 员工行为（全部）
  - 支持关键字、时间范围、时间排序过滤
-->
<script setup lang="ts">
import type { ProductActivityResponse, ProductActivityType } from '@saas/contracts';
import { computed, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';

import { listProductActivities } from '../../api/modules/product.api';
import { formatLocalDateTime, formatLocalDate } from '../../utils/datetime';
import StatePanel from '../../components/common/StatePanel.vue';
import { useAppTheme } from '../../composables/use-app-theme';

const { themeClass } = useAppTheme();

const activities = ref<ProductActivityResponse[]>([]);
const loading = ref(true);
const errorMessage = ref<string | null>(null);
const keyword = ref('');
const startDate = ref('');
const endDate = ref('');
/** 时间排序：desc 最近在前 / asc 最早在前。 */
const order = ref<'desc' | 'asc'>('desc');
const activeTab = ref<'important' | 'special' | 'staff'>('important');

const TYPE_TEXT: Record<ProductActivityType, string> = {
  product_created: '创建商品',
  product_updated: '编辑商品',
  media_added: '上传媒体',
  price_changed: '调整价格',
  inventory_locked: '锁定库存',
  inventory_unlocked: '解锁库存',
  reservation_created: '创建锁单',
  reservation_canceled: '取消锁单',
  published: '发布上架',
  unlisted: '商品下架',
  relisted: '重新上架',
  sold: '商品售出',
  inventory_restocked: '商品重新入库',
};

const TYPE_TAG: Record<ProductActivityType, 'important' | 'special'> = {
  product_created: 'important',
  product_updated: 'special',
  media_added: 'special',
  price_changed: 'important',
  inventory_locked: 'special',
  inventory_unlocked: 'special',
  reservation_created: 'important',
  reservation_canceled: 'special',
  published: 'important',
  unlisted: 'special',
  relisted: 'special',
  sold: 'important',
  inventory_restocked: 'special',
};

const filteredActivities = computed<ProductActivityResponse[]>(() => {
  const kw = keyword.value.trim().toLowerCase();
  const from = startDate.value ? new Date(`${startDate.value}T00:00:00`).getTime() : null;
  const to = endDate.value ? new Date(`${endDate.value}T23:59:59`).getTime() : null;
  return [...activities.value]
    .filter((item) => {
      if (activeTab.value === 'important' && TYPE_TAG[item.type] !== 'important') return false;
      if (activeTab.value === 'special' && TYPE_TAG[item.type] !== 'special') return false;
      if (kw) {
        const haystack = `${TYPE_TEXT[item.type] ?? item.type} ${item.summary ?? ''} ${item.actor?.displayName ?? ''}`.toLowerCase();
        if (!haystack.includes(kw)) return false;
      }
      const time = new Date(item.occurredAt).getTime();
      if (from !== null && time < from) return false;
      if (to !== null && time > to) return false;
      return true;
    })
    .sort((a, b) => (order.value === 'desc'
      ? new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime()
      : new Date(a.occurredAt).getTime() - new Date(b.occurredAt).getTime()));
});

function pickStartDate(): void {
  uni.showActionSheet({
    itemList: ['近 7 天', '近 30 天', '全部'],
    success: (res) => {
      const now = new Date();
      if (res.tapIndex === 0) {
        startDate.value = formatLocalDate(new Date(now.getTime() - 7 * 86_400_000).toISOString());
        endDate.value = '';
      } else if (res.tapIndex === 1) {
        startDate.value = formatLocalDate(new Date(now.getTime() - 30 * 86_400_000).toISOString());
        endDate.value = '';
      } else {
        startDate.value = '';
        endDate.value = '';
      }
    },
  });
}

function toggleOrder(): void {
  order.value = order.value === 'desc' ? 'asc' : 'desc';
}


function retry(): void {
  const id = productId.value;
  if (id) void loadActivities(id);
}

let productId = ref('');

async function loadActivities(id: string): Promise<void> {
  loading.value = true;
  errorMessage.value = null;
  try {
    activities.value = await listProductActivities(id);
  } catch (error: unknown) {
    errorMessage.value = error instanceof Error ? error.message : '操作日志加载失败';
  } finally {
    loading.value = false;
  }
}

onLoad((query) => {
  const id = typeof query?.id === 'string' ? query.id : '';
  productId.value = id;
  if (!id) {
    errorMessage.value = '缺少商品参数';
    loading.value = false;
    return;
  }
  void loadActivities(id);
});
</script>

<template>
  <view class="page" :class="themeClass">
    <view class="search-bar">
      <u-search
        v-model="keyword"
        placeholder="搜索操作内容 / 操作人"
        shape="round"
        :clearabled="true"
        :show-action="false"
        bg-color="#FFFFFF"
        border-color="#E7E3DC"
      />
    </view>

    <view class="filter-row">
      <text class="filter-item" @click="pickStartDate">
        {{ startDate ? formatLocalDate(`${startDate}T00:00:00`) : '开始时间' }}
      </text>
      <text class="filter-sep">至</text>
      <text class="filter-item" @click="pickStartDate">
        {{ endDate ? formatLocalDate(`${endDate}T00:00:00`) : '结束时间' }}
      </text>
      <view class="filter-spacer" />
      <text class="filter-item" @click="toggleOrder">{{ order === 'desc' ? '最近优先' : '最早优先' }}</text>
    </view>

    <view class="tabs">
      <text
        class="tab"
        :class="{ 'tab--active': activeTab === 'important' }"
        @click="activeTab = 'important'"
      >重要操作</text>
      <text
        class="tab"
        :class="{ 'tab--active': activeTab === 'special' }"
        @click="activeTab = 'special'"
      >特殊操作</text>
      <text
        class="tab"
        :class="{ 'tab--active': activeTab === 'staff' }"
        @click="activeTab = 'staff'"
      >员工行为</text>
    </view>

    <StatePanel
      v-if="loading"
      eyebrow="PREPARING"
      title="正在读取日志"
      description="正在读取商品操作日志，请稍候。"
    />
    <StatePanel
      v-else-if="errorMessage"
      eyebrow="LOAD ERROR"
      title="日志加载失败"
      :description="errorMessage"
      action-label="重新加载"
      @action="retry"
    />
    <view v-else-if="!filteredActivities.length" class="empty">
      <text class="empty-text">暂无操作日志~</text>
    </view>
    <scroll-view v-else class="list" scroll-y>
      <view v-for="item in filteredActivities" :key="item.id" class="log-card">
        <view class="log-head">
          <text class="log-type" :class="`log-type--${TYPE_TAG[item.type] ?? 'special'}`">{{ TYPE_TEXT[item.type] ?? item.type }}</text>
          <text class="log-time">{{ formatLocalDateTime(item.occurredAt) }}</text>
        </view>
        <text class="log-summary">{{ item.summary }}</text>
        <text class="log-actor">操作人：{{ item.actor?.displayName || (item.actor?.id ? item.actor.id.slice(0, 8) : '系统') }}</text>
      </view>
    </scroll-view>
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
.filter-row {
  display: flex;
  align-items: center;
  gap: 12rpx;
  padding: 0 32rpx 16rpx;
}
.filter-item {
  padding: 8rpx 16rpx;
  border-radius: 8rpx;
  background: var(--theme-surface);
  color: var(--theme-text-muted);
  font-size: 24rpx;
}
.filter-sep {
  color: var(--theme-text-muted);
  font-size: 22rpx;
}
.filter-spacer {
  flex: 1;
}
.tabs {
  display: flex;
  gap: 40rpx;
  padding: 0 32rpx 12rpx;
}
.tab {
  padding-bottom: 8rpx;
  color: var(--theme-text-muted);
  font-size: 28rpx;
}
.tab--active {
  color: var(--theme-text);
  font-weight: 700;
  border-bottom: 4rpx solid var(--theme-accent);
}
.empty {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}
.empty-text {
  color: var(--theme-text-muted);
  font-size: 26rpx;
}
.list {
  flex: 1;
  min-height: 0;
  padding: 8rpx 32rpx calc(32rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
}
.log-card {
  margin-bottom: 16rpx;
  padding: 20rpx;
  border-radius: $radius-card;
  background: var(--theme-surface);
  box-shadow: $shadow-luxury;
}
.log-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.log-type {
  padding: 4rpx 14rpx;
  border-radius: 8rpx;
  font-size: 22rpx;
  font-weight: 600;
}
.log-type--important {
  color: #047857;
  background: #ecfdf5;
}
.log-type--special {
  color: #b45309;
  background: #f5ece1;
}
.log-time {
  color: var(--theme-text-muted);
  font-size: 22rpx;
}
.log-summary {
  display: block;
  margin-top: 14rpx;
  color: var(--theme-text);
  font-size: 26rpx;
  line-height: 1.5;
}
.log-actor {
  display: block;
  margin-top: 8rpx;
  color: var(--theme-text-muted);
  font-size: 22rpx;
}
</style>
