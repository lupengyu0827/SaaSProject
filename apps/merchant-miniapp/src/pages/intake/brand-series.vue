<!--
  入库 · 系列选择
  ─────────────
  - 接收路由参数：brandId（必填）、brandName（展示用，选填）
  - 数据来源：GET /api/commerce/intake-options/brands/:brandId/series
  - 顶部关键词过滤
  - 选中后通过 getOpenerEventChannel().emit('selectSeries', ...) 回传 form 页
-->
<script setup lang="ts">
import { onLoad } from '@dcloudio/uni-app';
import type { BrandSeriesResponse } from '@saas/contracts';
import { computed, ref, shallowRef } from 'vue';

import { getBrandSeries } from '../../api/modules/intake.api';
import StatePanel from '../../components/common/StatePanel.vue';
import { useAppTheme } from '../../composables/use-app-theme';
import { emitToOpener } from '../../utils/event-channel';

const { themeClass } = useAppTheme();

const brandId = ref('');
const brandName = ref('');
const series = shallowRef<BrandSeriesResponse[]>([]);
const keyword = ref('');
const loading = ref(true);
const errorMessage = ref<string | null>(null);

const pageTitle = computed(() => (brandName.value ? `${brandName.value} · 系列` : '选择系列'));

const filtered = computed<BrandSeriesResponse[]>(() => {
  const kw = keyword.value.trim().toLowerCase();
  if (!kw) return series.value;
  return series.value.filter((item) => item.name.toLowerCase().includes(kw));
});

async function load(): Promise<void> {
  if (!brandId.value) {
    errorMessage.value = '缺少品牌信息，请返回重试';
    loading.value = false;
    return;
  }
  loading.value = true;
  errorMessage.value = null;
  try {
    series.value = await getBrandSeries(brandId.value);
  } catch (error: unknown) {
    errorMessage.value = error instanceof Error ? error.message : '系列列表加载失败';
  } finally {
    loading.value = false;
  }
}

function select(item: BrandSeriesResponse): void {
  emitToOpener('selectSeries', { id: item.id, name: item.name, brandId: brandId.value });
  void uni.navigateBack();
}

function handleRetry(): void {
  void load();
}

onLoad((query) => {
  brandId.value = typeof query?.brandId === 'string' ? query.brandId : '';
  brandName.value = typeof query?.brandName === 'string' ? query.brandName : '';
  void uni.setNavigationBarTitle({ title: pageTitle.value });
  void load();
});
</script>

<template>
  <view class="page" :class="themeClass">
    <view class="search-bar">
      <u-input
        v-model="keyword"
        placeholder="搜索系列名称"
        :border="false"
        placeholder-style="color:#9e9a96;"
        :custom-style="{ height: '72rpx', background: '#faf8f5', borderRadius: '12rpx', padding: '0 24rpx' }"
      />
    </view>

    <view v-if="errorMessage" class="state">
      <StatePanel
        eyebrow="LOAD ERROR"
        title="系列列表加载失败"
        :description="errorMessage"
        action-label="重新加载"
        @action="handleRetry"
      />
    </view>

    <scroll-view v-else class="list-scroll" scroll-y>
      <view v-if="filtered.length" class="list">
        <view
          v-for="item in filtered"
          :key="item.id"
          class="row"
          hover-class="row--active"
          @click="select(item)"
        >
          <text class="name">{{ item.name }}</text>
        </view>
        <view class="foot" />
      </view>
      <view v-else-if="!loading" class="empty">
        <text>该品牌暂无可选系列</text>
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
  box-sizing: border-box;
  color: var(--theme-text);
  background: var(--theme-bg);
}

.search-bar {
  padding: 20rpx 32rpx;
  background: var(--theme-surface);
}

.state {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}

.list-scroll {
  flex: 1;
  padding: 0 32rpx 32rpx;
  box-sizing: border-box;
}

.list {
  padding-top: 8rpx;
}

.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 28rpx 24rpx;
  border-radius: 16rpx;
  background: var(--theme-surface);
  & + .row {
    margin-top: 12rpx;
  }
}
.row--active {
  background: var(--theme-surface-muted, #f1ebde);
}
.name {
  flex: 1;
  color: var(--theme-text);
  font-size: 30rpx;
  font-weight: 600;
}
.foot {
  height: 40rpx;
}
.empty {
  padding-top: 200rpx;
  display: flex;
  justify-content: center;
  color: var(--theme-text-muted);
  font-size: 26rpx;
}
</style>
