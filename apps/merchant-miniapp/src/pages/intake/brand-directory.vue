<!--
  入库 · 品牌选择（通讯录式）
  ─────────────────────────
  - 数据来源：GET /api/commerce/intake-options/brand-directory（已按 A-Z 分组）
  - 右侧字母索引条：仅展示当前结果里实际存在的首字母，点击滚动到对应分组
  - 顶部关键词过滤：按 name/englishName 模糊匹配
  - 选中后通过 getOpenerEventChannel().emit('select', ...) 回传 form 页
-->
<script setup lang="ts">
import { onLoad } from '@dcloudio/uni-app';
import type { BrandDirectoryGroupResponse, IntakeBrandResponse } from '@saas/contracts';
import { computed, ref, shallowRef } from 'vue';

import { getIntakeBrandDirectory } from '../../api/modules/intake.api';
import StatePanel from '../../components/common/StatePanel.vue';
import { useAppTheme } from '../../composables/use-app-theme';
import { emitToOpener } from '../../utils/event-channel';

const { themeClass } = useAppTheme();

const groups = shallowRef<BrandDirectoryGroupResponse[]>([]);
const keyword = ref('');
const loading = ref(true);
const errorMessage = ref<string | null>(null);
/** scroll-view 滚动目标 id（指向分组容器 :id，值为字母分组元素 id「g-<letter>」）。 */
const anchor = ref('');

onLoad(() => {
  void loadDirectory();
});

async function loadDirectory(): Promise<void> {
  loading.value = true;
  errorMessage.value = null;
  try {
    groups.value = await getIntakeBrandDirectory();
  } catch (error: unknown) {
    errorMessage.value = error instanceof Error ? error.message : '品牌库加载失败';
  } finally {
    loading.value = false;
  }
}

/** 关键词过滤：name/englishName 不区分大小写包含。空关键词时返回原数据。 */
const filteredGroups = computed<BrandDirectoryGroupResponse[]>(() => {
  const kw = keyword.value.trim().toLowerCase();
  if (!kw) return groups.value;
  return groups.value
    .map((group) => ({
      initial: group.initial,
      brands: group.brands.filter(
        (brand) =>
          brand.name.toLowerCase().includes(kw) ||
          (brand.englishName?.toLowerCase().includes(kw) ?? false),
      ),
    }))
    .filter((group) => group.brands.length > 0);
});

/** 字母索引条：仅展示过滤后实际存在的首字母。 */
const letterSet = computed<string[]>(() => filteredGroups.value.map((group) => group.initial));

function scrollTo(letter: string): void {
  // scroll-into-view 的 id 必须真实存在：分组容器 id 为「g-<letter>」，直接定位到该元素。
  anchor.value = `g-${letter}`;
}

function select(brand: IntakeBrandResponse): void {
  emitToOpener('select', {
    id: brand.id,
    name: brand.name,
    englishName: brand.englishName,
    initial: brand.initial,
  });
  void uni.navigateBack();
}

function handleRetry(): void {
  void loadDirectory();
}
</script>

<template>
  <view class="page" :class="themeClass">
    <view class="search-bar">
      <u-input
        v-model="keyword"
        placeholder="搜索品牌名称（中/英）"
        :border="false"
        placeholder-style="color:#9e9a96;"
        :custom-style="{ height: '72rpx', background: '#faf8f5', borderRadius: '12rpx', padding: '0 24rpx' }"
      />
    </view>

    <view v-if="errorMessage" class="state">
      <StatePanel
        eyebrow="LOAD ERROR"
        title="品牌库加载失败"
        :description="errorMessage"
        action-label="重新加载"
        @action="handleRetry"
      />
    </view>
    <view v-else class="body">
      <scroll-view
        v-if="filteredGroups.length"
        class="list-scroll"
        scroll-y
        :scroll-into-view="anchor"
        :throttle="false"
      >
        <view
          v-for="group in filteredGroups"
          :id="`g-${group.initial}`"
          :key="group.initial"
          class="group"
        >
          <view class="group-title">{{ group.initial }}</view>
          <view
            v-for="brand in group.brands"
            :key="brand.id"
            class="brand-item"
            hover-class="brand-item--active"
            @click="select(brand)"
          >
            <image
              v-if="brand.logoUrl"
              class="logo"
              :src="brand.logoUrl"
              mode="aspectFit"
            />
            <view v-else class="logo logo--empty">
              <text class="logo-text">{{ brand.initial }}</text>
            </view>
            <view class="brand-info">
              <text class="name">{{ brand.name }}</text>
              <text v-if="brand.englishName" class="en">{{ brand.englishName }}</text>
            </view>
          </view>
        </view>
        <view class="list-foot" />
      </scroll-view>

      <view v-else-if="!loading" class="empty">
        <text>未找到匹配品牌</text>
      </view>

      <view v-if="letterSet.length" class="alphabet-rail">
        <text
          v-for="letter in letterSet"
          :key="letter"
          class="rail-letter"
          hover-class="rail-letter--active"
          @click="scrollTo(letter)"
        >{{ letter }}</text>
      </view>
    </view>

    <view v-if="loading" class="loading">
      <text>加载中…</text>
    </view>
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

.body {
  position: relative;
  flex: 1;
  overflow: hidden;
}

.list-scroll {
  position: absolute;
  inset: 0;
  padding: 0 32rpx 32rpx;
  box-sizing: border-box;
}

.list-foot {
  height: 40rpx;
}

.group-title {
  padding: 20rpx 8rpx 12rpx;
  color: var(--theme-text-muted);
  font-family: $font-mono;
  font-size: 24rpx;
  font-weight: 700;
}

.brand-item {
  display: flex;
  align-items: center;
  gap: 24rpx;
  padding: 20rpx 16rpx;
  border-radius: 16rpx;
  background: var(--theme-surface);
  transition: background-color 0.15s ease;
  & + .brand-item {
    margin-top: 12rpx;
  }
}
.brand-item--active {
  background: var(--theme-surface-muted, #f1ebde);
}

.logo {
  width: 72rpx;
  height: 72rpx;
  flex-shrink: 0;
  border-radius: 16rpx;
  background: var(--theme-bg);
  object-fit: contain;
}
.logo--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--theme-accent-soft, #f3e6c5);
}
.logo-text {
  color: var(--theme-accent);
  font-family: $font-display;
  font-size: 32rpx;
  font-weight: 700;
}

.brand-info {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4rpx;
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
.en {
  color: var(--theme-text-muted);
  font-family: $font-mono;
  font-size: 22rpx;
}

.empty {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--theme-text-muted);
  font-size: 26rpx;
}

.alphabet-rail {
  position: absolute;
  right: 8rpx;
  top: 50%;
  transform: translateY(-50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2rpx;
  padding: 8rpx 6rpx;
  border-radius: 16rpx;
  background: rgba(255, 255, 255, 0.6);
}
.rail-letter {
  display: flex;
  width: 36rpx;
  height: 36rpx;
  align-items: center;
  justify-content: center;
  color: var(--theme-accent);
  font-family: $font-mono;
  font-size: 22rpx;
  font-weight: 600;
}
.rail-letter--active {
  color: #ffffff;
  background: var(--theme-accent);
  border-radius: 8rpx;
}

.loading {
  position: absolute;
  bottom: 32rpx;
  left: 0;
  right: 0;
  display: flex;
  justify-content: center;
  color: var(--theme-text-muted);
  font-size: 24rpx;
}
</style>
