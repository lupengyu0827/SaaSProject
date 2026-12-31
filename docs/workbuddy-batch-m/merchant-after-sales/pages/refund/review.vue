<template>
  <view class="as-review">
    <!-- 页面说明 -->
    <view class="as-review__header">
      <text class="as-icon as-icon--receipt as-review__header-icon" />
      <text class="as-review__header-text"
        >退款审核队列：处理状态为「退款审核中」的售后单，通过后款项原路退回</text
      >
    </view>

    <!-- 加载状态 -->
    <view v-if="loading" class="as-skeleton">
      <view v-for="n in 3" :key="n" class="as-skeleton__card">
        <view class="as-skeleton__line as-skeleton__line--short" />
        <view class="as-skeleton__line" />
        <view class="as-skeleton__line as-skeleton__line--mid" />
      </view>
    </view>

    <!-- 错误状态：含重试 -->
    <view v-else-if="loadError" class="as-state">
      <view class="as-icon as-icon--error as-state__icon as-state__icon--error" />
      <text class="as-state__text">{{ loadError }}</text>
      <view class="as-btn as-btn--primary as-btn--retry" hover-class="as-hover" @click="loadData">
        <text class="as-icon as-icon--refresh as-btn__icon" />
        <text>重新加载</text>
      </view>
    </view>

    <!-- 空状态 -->
    <view v-else-if="!queue.length" class="as-state">
      <view class="as-icon as-icon--empty as-state__icon" />
      <text class="as-state__text">暂无待审核的退款申请</text>
    </view>

    <!-- 审核队列 -->
    <scroll-view v-else scroll-y class="as-review__scroll">
      <view v-for="item in queue" :key="item.id" class="as-card">
        <!-- 关联售后单 -->
        <view class="as-card__header" hover-class="as-hover" @click="goAfterSalesDetail(item)">
          <view class="as-card__header-left">
            <text class="as-card__no">{{ item.afterSalesNo }}</text>
            <text class="as-card__type">{{ TYPE_LABEL[item.type] ?? item.type }}</text>
          </view>
          <view class="as-card__header-right">
            <text class="as-card__link">售后详情</text>
            <text class="as-icon as-icon--chevron as-card__link-icon" />
          </view>
        </view>

        <!-- 退款金额 -->
        <view class="as-card__amount">
          <text class="as-card__amount-label">退款金额</text>
          <text class="as-card__amount-value">{{
            item.refund ? formatAmount(item.refund.amount) : formatAmount(item.applyAmount)
          }}</text>
        </view>

        <!-- 原路退回信息 -->
        <view v-if="item.refund" class="as-refund">
          <view class="as-refund__row">
            <text class="as-refund__label">支付渠道</text>
            <text class="as-refund__value">{{ item.refund.channelLabel }}</text>
          </view>
          <view class="as-refund__row">
            <text class="as-refund__label">退回账户</text>
            <text class="as-refund__value">{{ item.refund.accountMasked }}</text>
          </view>
          <view class="as-refund__row">
            <text class="as-refund__label">预计到账</text>
            <text class="as-refund__value">{{ item.refund.expectedArrival }}</text>
          </view>
        </view>

        <!-- 商品摘要 -->
        <view class="as-card__goods">
          <image class="as-card__goods-img" :src="item.goods.image" mode="aspectFill" />
          <view class="as-card__goods-info">
            <text class="as-card__goods-title">{{ item.goods.title }}</text>
            <text class="as-card__goods-sku">订单号 {{ item.orderNo }}</text>
          </view>
        </view>

        <!-- 操作 -->
        <view class="as-card__actions">
          <view
            class="as-btn as-btn--danger-outline as-card__action-btn"
            :class="{ 'is-disabled': actionLoading }"
            hover-class="as-hover"
            @click="openRejectModal(item)"
          >
            <text>驳回</text>
          </view>
          <view
            class="as-btn as-btn--primary as-card__action-btn"
            :class="{ 'is-disabled': actionLoading }"
            hover-class="as-hover"
            @click="onApprove(item)"
          >
            <text>通过退款</text>
          </view>
        </view>
      </view>
      <view class="as-review__bottom-safe" />
    </scroll-view>

    <!-- 驳回理由弹窗（必填校验） -->
    <view v-if="rejectVisible" class="as-modal">
      <view class="as-modal__mask" @click="closeRejectModal" />
      <view class="as-modal__panel">
        <view class="as-modal__header">
          <text class="as-modal__title">驳回退款申请</text>
          <text class="as-icon as-icon--close as-modal__close" @click="closeRejectModal" />
        </view>
        <text class="as-modal__tip"
          >请填写驳回理由，售后单将回到「处理中」（5-200 字）</text
        >
        <textarea
          v-model="rejectReason"
          class="as-modal__textarea"
          :class="{ 'has-error': !!rejectError }"
          placeholder="请输入驳回理由"
          :maxlength="200"
        />
        <view class="as-modal__meta">
          <text v-if="rejectError" class="as-modal__error">{{ rejectError }}</text>
          <text v-else class="as-modal__error as-modal__error--placeholder" />
          <text class="as-modal__count">{{ rejectReason.length }}/200</text>
        </view>
        <view class="as-modal__footer">
          <view class="as-btn as-btn--ghost as-modal__btn" hover-class="as-hover" @click="closeRejectModal">
            <text>取消</text>
          </view>
          <view
            class="as-btn as-btn--primary as-modal__btn"
            :class="{ 'is-disabled': actionLoading }"
            hover-class="as-hover"
            @click="submitReject"
          >
            <text>{{ actionLoading ? '提交中' : '确认驳回' }}</text>
          </view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import { AfterSalesOrder, TYPE_LABEL } from '../../types/after-sales';
import { auditRefund, fetchRefundQueue } from '../../mock/after-sales';
import { formatAmount } from '../../utils/format';

const queue = ref<AfterSalesOrder[]>([]);
const loading = ref(true);
const loadError = ref('');
const actionLoading = ref(false);

const rejectVisible = ref(false);
const rejectReason = ref('');
const rejectError = ref('');
const rejectingItem = ref<AfterSalesOrder | null>(null);

async function loadData() {
  loading.value = true;
  loadError.value = '';
  try {
    // TODO(接口接入)：mock 实现，替换为 GET /api/merchant/refunds?status=refunding
    queue.value = await fetchRefundQueue();
  } catch (err) {
    loadError.value = err instanceof Error ? err.message : '加载失败，请稍后重试';
    queue.value = [];
  } finally {
    loading.value = false;
  }
}

/** 通过退款：二次确认后提交 */
function onApprove(item: AfterSalesOrder) {
  if (actionLoading.value) return;
  const amount = item.refund ? formatAmount(item.refund.amount) : formatAmount(item.applyAmount);
  uni.showModal({
    title: '确认通过退款',
    content: `退款金额 ${amount}，将原路退回客户支付账户，是否确认？`,
    confirmText: '确认通过',
    success: async (res) => {
      if (!res.confirm) return;
      actionLoading.value = true;
      try {
        // TODO(接口接入)：mock 实现，替换为 POST /api/merchant/refunds/:id/audit
        await auditRefund(item.id, 'approve');
        queue.value = queue.value.filter((q) => q.id !== item.id);
        uni.showToast({ title: '退款已通过', icon: 'success' });
      } catch (err) {
        uni.showToast({
          title: err instanceof Error ? err.message : '操作失败，请稍后重试',
          icon: 'none',
        });
      } finally {
        actionLoading.value = false;
      }
    },
  });
}

/** 驳回：打开理由弹窗 */
function openRejectModal(item: AfterSalesOrder) {
  if (actionLoading.value) return;
  rejectingItem.value = item;
  rejectReason.value = '';
  rejectError.value = '';
  rejectVisible.value = true;
}

function closeRejectModal() {
  if (actionLoading.value) return;
  rejectVisible.value = false;
  rejectingItem.value = null;
}

/** 驳回提交：理由必填校验（5-200 字） */
async function submitReject() {
  const item = rejectingItem.value;
  if (!item || actionLoading.value) return;
  const reason = rejectReason.value.trim();
  if (!reason) {
    rejectError.value = '请填写驳回理由';
    return;
  }
  if (reason.length < 5) {
    rejectError.value = '驳回理由至少 5 个字';
    return;
  }
  rejectError.value = '';
  actionLoading.value = true;
  try {
    // TODO(接口接入)：mock 实现，替换为 POST /api/merchant/refunds/:id/audit
    await auditRefund(item.id, 'reject', reason);
    queue.value = queue.value.filter((q) => q.id !== item.id);
    rejectVisible.value = false;
    rejectingItem.value = null;
    uni.showToast({ title: '已驳回，售后单回到处理中', icon: 'success' });
  } catch (err) {
    uni.showToast({
      title: err instanceof Error ? err.message : '操作失败，请稍后重试',
      icon: 'none',
    });
  } finally {
    actionLoading.value = false;
  }
}

function goAfterSalesDetail(item: AfterSalesOrder) {
  uni.navigateTo({
    url: `/pages/after-sales/detail?id=${item.id}`,
    fail: () => {
      uni.showToast({ title: '页面跳转失败', icon: 'none' });
    },
  });
}

onShow(() => {
  loadData();
});
</script>

<style>
@import '../../styles/after-sales.css';
</style>

<style scoped>
.as-hover {
  opacity: 0.75;
}

.as-review {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  background-color: var(--as-color-bg);
}

.as-review__header {
  display: flex;
  align-items: center;
  padding: 20rpx 24rpx;
  background-color: rgba(123, 97, 255, 0.08);
}

.as-review__header-icon {
  width: 32rpx;
  height: 32rpx;
  color: var(--as-color-purple);
  margin-right: 12rpx;
}

.as-review__header-text {
  flex: 1;
  font-size: var(--as-font-caption);
  color: var(--as-color-purple);
  line-height: 1.5;
}

.as-review__scroll {
  flex: 1;
  height: 100vh;
}

.as-review__bottom-safe {
  height: calc(24rpx + env(safe-area-inset-bottom));
}

/* 卡片 */
.as-card {
  margin: 24rpx 24rpx 0;
  padding: 28rpx;
  background-color: var(--as-color-card);
  border-radius: var(--as-radius-card);
}

.as-card__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 20rpx;
  border-bottom: 2rpx solid var(--as-color-divider);
}

.as-card__header-left {
  display: flex;
  align-items: center;
  overflow: hidden;
}

.as-card__no {
  font-size: var(--as-font-title);
  font-weight: 600;
  color: var(--as-color-text);
}

.as-card__type {
  margin-left: 12rpx;
  padding: 2rpx 12rpx;
  border-radius: var(--as-radius-tag);
  font-size: 20rpx;
  color: var(--as-color-processing);
  background-color: rgba(47, 107, 255, 0.1);
}

.as-card__header-right {
  display: flex;
  align-items: center;
  flex-shrink: 0;
}

.as-card__link {
  font-size: var(--as-font-caption);
  color: var(--as-color-text-placeholder);
}

.as-card__link-icon {
  width: 24rpx;
  height: 24rpx;
  margin-left: 6rpx;
  color: var(--as-color-text-placeholder);
}

/* 退款金额 */
.as-card__amount {
  display: flex;
  align-items: baseline;
  padding: 24rpx 0;
  border-bottom: 2rpx solid var(--as-color-divider);
}

.as-card__amount-label {
  font-size: var(--as-font-caption);
  color: var(--as-color-text-secondary);
}

.as-card__amount-value {
  margin-left: 20rpx;
  font-size: 44rpx;
  font-weight: 700;
  color: var(--as-color-danger);
}

/* 原路退回信息 */
.as-refund {
  padding: 16rpx 20rpx;
  margin-top: 20rpx;
  border-radius: 12rpx;
  background-color: var(--as-color-bg);
}

.as-refund__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10rpx 0;
}

.as-refund__label {
  font-size: var(--as-font-caption);
  color: var(--as-color-text-secondary);
}

.as-refund__value {
  font-size: var(--as-font-caption);
  color: var(--as-color-text);
  max-width: 440rpx;
  text-align: right;
}

/* 商品摘要 */
.as-card__goods {
  display: flex;
  align-items: center;
  padding: 20rpx 0;
}

.as-card__goods-img {
  width: 96rpx;
  height: 96rpx;
  border-radius: 12rpx;
  background-color: var(--as-color-divider);
  flex-shrink: 0;
}

.as-card__goods-info {
  display: flex;
  flex-direction: column;
  margin-left: 20rpx;
  overflow: hidden;
}

.as-card__goods-title {
  font-size: var(--as-font-caption);
  color: var(--as-color-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.as-card__goods-sku {
  margin-top: 8rpx;
  font-size: var(--as-font-caption);
  color: var(--as-color-text-placeholder);
}

/* 操作 */
.as-card__actions {
  display: flex;
  padding-top: 20rpx;
  border-top: 2rpx solid var(--as-color-divider);
}

.as-card__action-btn {
  flex: 1;
  margin: 0 12rpx;
}

/* 弹窗 */
.as-modal {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: flex;
  align-items: flex-end;
}

.as-modal__mask {
  position: absolute;
  inset: 0;
  background-color: var(--as-color-mask);
}

.as-modal__panel {
  position: relative;
  width: 100%;
  padding: 32rpx 32rpx calc(32rpx + env(safe-area-inset-bottom));
  background-color: var(--as-color-card);
  border-radius: 24rpx 24rpx 0 0;
}

.as-modal__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.as-modal__title {
  font-size: var(--as-font-title);
  font-weight: 600;
  color: var(--as-color-text);
}

.as-modal__close {
  width: 40rpx;
  height: 40rpx;
  color: var(--as-color-text-placeholder);
}

.as-modal__tip {
  margin-top: 12rpx;
  font-size: var(--as-font-caption);
  color: var(--as-color-text-secondary);
}

.as-modal__textarea {
  margin-top: 20rpx;
  width: 100%;
  height: 200rpx;
  padding: 20rpx;
  box-sizing: border-box;
  border: 2rpx solid var(--as-color-border);
  border-radius: 12rpx;
  font-size: var(--as-font-body);
  color: var(--as-color-text);
  background-color: var(--as-color-bg);
}

.as-modal__textarea.has-error {
  border-color: var(--as-color-danger);
}

.as-modal__meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 10rpx;
}

.as-modal__error {
  font-size: var(--as-font-caption);
  color: var(--as-color-danger);
}

.as-modal__error--placeholder {
  visibility: hidden;
}

.as-modal__count {
  font-size: var(--as-font-caption);
  color: var(--as-color-text-placeholder);
}

.as-modal__footer {
  display: flex;
  margin-top: 24rpx;
}

.as-modal__btn {
  flex: 1;
  margin: 0 12rpx;
}
</style>
