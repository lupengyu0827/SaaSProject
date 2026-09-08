<!--
  入库 · 型号选择
  ─────────────
  - 接收路由参数：
      brandId（必填）、brandName（展示用，选填）
      seriesId（可选；提供时按系列过滤）、seriesName（展示用）
  - 数据来源：GET /api/commerce/intake-options/brands/:brandId/models?seriesId=...
  - 顶部关键词过滤（按 name/默认材质）
  - 选中后通过 getOpenerEventChannel().emit('selectModel', ...) 回传 form 页
-->
<script setup lang="ts">
import { onLoad } from '@dcloudio/uni-app';
import type { BrandModelResponse } from '@saas/contracts';
import { computed, ref, shallowRef } from 'vue';

import { getBrandModels } from '../../api/modules/intake.api';
import StatePanel from '../../components/common/StatePanel.vue';
import { useAppTheme } from '../../composables/use-app-theme';
import { emitToOpener } from '../../utils/event-channel';

const { themeClass } = useAppTheme();

const brandId = ref('');
const brandName = ref('');
const seriesId = ref('');
const seriesName = ref('');

const models = shallowRef<BrandModelResponse[]>([]);
const keyword = ref('');
const loading = ref(true);
const errorMessage = ref<string | null>(null);

const pageTitle = computed(() => {
  if (brandName.value && seriesName.value) return `${brandName.value} · ${seriesName.value} · 型号`;
  if (brandName.value) return `${brandName.value} · 型号`;
  return '选择型号';
});

const filtered = computed<BrandModelResponse[]>(() => {
  const kw = keyword.value.trim().toLowerCase();
  if (!kw) return models.value;
  return models.value.filter(
    (item) =>
      item.name.toLowerCase().includes(kw) ||
      (item.defaultMaterial?.toLowerCase().includes(kw) ?? false),
  );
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
    const options = seriesId.value ? { seriesId: seriesId.value } : {};
    models.value = await getBrandModels(brandId.value, options);
  } catch (error: unknown) {
    errorMessage.value = error instanceof Error ? error.message : '型号列表加载失败';
  } finally {
    loading.value = false;
  }
}

function select(item: BrandModelResponse): void {
  emitToOpener('selectModel', {
    id: item.id,
    name: item.name,
    seriesId: item.seriesId,
    seriesName: item.seriesName,
    officialGuidePrice: item.officialGuidePrice,
    defaultMaterial: item.defaultMaterial,
    brandId: brandId.value,
  });
  void uni.navigateBack();
}

function handleRetry(): void {
  void load();
}

onLoad((query) => {
  brandId.value = typeof query?.brandId === 'string' ? query.brandId : '';
  brandName.value = typeof query?.brandName === 'string' ? query.brandName : '';
  seriesId.value = typeof query?.seriesId === 'string' ? query.seriesId : '';
  seriesName.value = typeof query?.seriesName === 'string' ? query.seriesName : '';
  void uni.setNavigationBarTitle({ title: pageTitle.value });
  void load();
});
</script>

<template>
  <view class="page" :class="themeClass">
    <view class="search-bar">
      <u-input
        v-model="keyword"
        placeholder="搜索型号名称或材质"
        :border="false"
        placeholder-style="color:#9e9a96;"
        :custom-style="{ height: '72rpx', background: '#faf8f5', borderRadius: '12rpx', padding: '0 24rpx' }"
      />
    </view>

    <view v-if="errorMessage" class="state">
      <StatePanel
        eyebrow="LOAD ERROR"
        title="型号列表加载失败"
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
          <view class="row-main">
            <text class="name">{{ item.name }}</text>
            <view v-if="item.seriesName && !seriesId" class="tag">{{ item.seriesName }}</view>
            <text v-if="item.defaultMaterial" class="meta">默认材质 · {{ item.defaultMaterial }}</text>
          </view>
          <view class="row-side">
            <text v-if="item.officialGuidePrice" class="price">¥ {{ item.officialGuidePrice }}</text>
          </view>
        </view>
        <view class="foot" />
      </view>
      <view v-else-if="!loading" class="empty">
        <text>该{{ seriesId ? '系列' : '品牌' }}暂无可选型号</text>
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
  gap: 16rpx;
  padding: 24rpx;
  border-radius: 16rpx;
  background: var(--theme-surface);
  & + .row {
    margin-top: 12rpx;
  }
}
.row--active {
  background: var(--theme-surface-muted, #f1ebde);
}

.row-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 6rpx;
  min-width: 0;
}
.name {
  color: var(--theme-text);
  font-size: 30rpx;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.tag {
  align-self: flex-start;
  padding: 4rpx 14rpx;
  border-radius: 999rpx;
  background: var(--theme-accent-soft, #f3e6c5);
  color: var(--theme-accent);
  font-size: 22rpx;
  font-weight: 500;
}
.meta {
  color: var(--theme-text-muted);
  font-size: 22rpx;
}

.row-side {
  display: flex;
  align-items: center;
  gap: 12rpx;
  flex-shrink: 0;
}
.price {
  color: var(--theme-accent);
  font-family: $font-mono;
  font-size: 28rpx;
  font-weight: 700;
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
