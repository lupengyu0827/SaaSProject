<template>
  <view class="as-detail">
    <!-- 加载状态 -->
    <view v-if="loading" class="as-skeleton">
      <view v-for="n in 4" :key="n" class="as-skeleton__card">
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

    <template v-else-if="order">
      <scroll-view scroll-y class="as-detail__scroll">
        <!-- 状态横幅 -->
        <view class="as-detail__banner" :style="{ backgroundColor: bannerBg }">
          <text class="as-detail__banner-status">{{ statusLabel(order.status) }}</text>
          <text class="as-detail__banner-desc">{{ bannerDesc }}</text>
        </view>

        <!-- 商品信息 -->
        <view class="as-section">
          <view class="as-section__title">商品信息</view>
          <view class="as-goods">
            <image class="as-goods__img" :src="order.goods.image" mode="aspectFill" />
            <view class="as-goods__info">
              <text class="as-goods__title">{{ order.goods.title }}</text>
              <text class="as-goods__sku">{{ order.goods.sku }}</text>
              <view class="as-goods__price-row">
                <text class="as-goods__price">{{ formatAmount(order.goods.price) }}</text>
                <text class="as-goods__qty">× {{ order.goods.quantity }}</text>
              </view>
            </view>
          </view>
        </view>

        <!-- 客户诉求 -->
        <view class="as-section">
          <view class="as-section__title">客户诉求</view>
          <view class="as-field">
            <text class="as-field__label">售后类型</text>
            <text class="as-field__value">{{ typeLabelText }}</text>
          </view>
          <view class="as-field">
            <text class="as-field__label">售后原因</text>
            <text class="as-field__value">{{ order.reason }}</text>
          </view>
          <view class="as-field as-field--column">
            <text class="as-field__label">问题说明</text>
            <text class="as-field__desc">{{ order.description || '客户未填写补充说明' }}</text>
          </view>
        </view>

        <!-- 凭证图片（可预览） -->
        <view class="as-section">
          <view class="as-section__title">凭证图片</view>
          <view v-if="order.evidences.length" class="as-evidence">
            <image
              v-for="(url, index) in order.evidences"
              :key="index"
              class="as-evidence__img"
              :src="url"
              mode="aspectFill"
              @click="previewEvidence(index)"
            />
          </view>
          <view v-else class="as-evidence__empty">
            <text class="as-icon as-icon--photo as-evidence__empty-icon" />
            <text class="as-evidence__empty-text">客户未上传凭证图片</text>
          </view>
        </view>

        <!-- 退款信息（涉及退款时展示） -->
        <view v-if="order.refund" class="as-section">
          <view class="as-section__title">退款信息</view>
          <view class="as-field">
            <text class="as-field__label">退款金额</text>
            <text class="as-field__value as-field__value--amount">{{
              formatAmount(order.refund.amount)
            }}</text>
          </view>
          <view class="as-field">
            <text class="as-field__label">退款渠道</text>
            <text class="as-field__value">{{ order.refund.channelLabel }}</text>
          </view>
          <view class="as-field">
            <text class="as-field__label">退回账户</text>
            <text class="as-field__value">{{ order.refund.accountMasked }}</text>
          </view>
          <view class="as-field">
            <text class="as-field__label">预计到账</text>
            <text class="as-field__value">{{ order.refund.expectedArrival }}</text>
          </view>
        </view>

        <!-- 订单与售后信息 -->
        <view class="as-section">
          <view class="as-section__title">订单与售后信息</view>
          <view class="as-field">
            <text class="as-field__label">售后单号</text>
            <text class="as-field__value">{{ order.afterSalesNo }}</text>
          </view>
          <view class="as-field">
            <text class="as-field__label">关联订单号</text>
            <text class="as-field__value">{{ order.orderNo }}</text>
          </view>
          <view class="as-field">
            <text class="as-field__label">申请金额</text>
            <text class="as-field__value">{{
              order.applyAmount > 0 ? formatAmount(order.applyAmount) : '不涉及退款'
            }}</text>
          </view>
          <view class="as-field">
            <text class="as-field__label">申请时间</text>
            <text class="as-field__value">{{ formatTime(order.applyTime) }}</text>
          </view>
          <view class="as-field">
            <text class="as-field__label">申请客户</text>
            <text class="as-field__value">{{ order.customer.name }}（{{ order.customer.phone }}）</text>
          </view>
        </view>

        <!-- 处理结果（拒绝 / 退款驳回时展示） -->
        <view v-if="order.rejectReason || order.refundRejectReason" class="as-section">
          <view class="as-section__title">处理结果</view>
          <view v-if="order.rejectReason" class="as-result as-result--rejected">
            <text class="as-result__label">拒绝理由</text>
            <text class="as-result__text">{{ order.rejectReason }}</text>
          </view>
          <view v-if="order.refundRejectReason" class="as-result as-result--rejected">
            <text class="as-result__label">退款驳回理由</text>
            <text class="as-result__text">{{ order.refundRejectReason }}</text>
          </view>
        </view>

        <!-- 操作记录 -->
        <view class="as-section">
          <view class="as-section__title">操作记录</view>
          <view class="as-timeline">
            <view v-for="(record, index) in order.records" :key="index" class="as-timeline__item">
              <view class="as-timeline__dot" :class="{ 'is-first': index === 0 }" />
              <view class="as-timeline__content">
                <text class="as-timeline__text">{{ record.text }}</text>
                <text class="as-timeline__time">{{ formatTime(record.time) }}</text>
              </view>
            </view>
          </view>
        </view>

        <view class="as-detail__bottom-safe" />
      </scroll-view>

      <!-- 底部操作栏：待审核 -->
      <view v-if="order.status === AfterSalesStatus.Pending" class="as-actionbar">
        <view
          class="as-btn as-btn--danger-outline as-actionbar__btn"
          :class="{ 'is-disabled': actionLoading }"
          hover-class="as-hover"
          @click="openRejectModal"
        >
          <text>拒绝</text>
        </view>
        <view
          class="as-btn as-btn--primary as-actionbar__btn"
          :class="{ 'is-disabled': actionLoading }"
          hover-class="as-hover"
          @click="onApprove"
        >
          <text>{{ actionLoading ? '提交中' : '同意' }}</text>
        </view>
      </view>

      <!-- 底部操作栏：退款审核中 -> 前往退款审核 -->
      <view v-else-if="order.status === AfterSalesStatus.Refunding" class="as-actionbar">
        <view
          class="as-btn as-btn--primary as-actionbar__btn as-actionbar__btn--full"
          hover-class="as-hover"
          @click="goRefundReview"
        >
          <text class="as-icon as-icon--receipt as-btn__icon" />
          <text>前往退款审核</text>
        </view>
      </view>
    </template>

    <!-- 拒绝理由弹窗（必填校验） -->
    <view v-if="rejectVisible" class="as-modal">
      <view class="as-modal__mask" @click="closeRejectModal" />
      <view class="as-modal__panel">
        <view class="as-modal__header">
          <text class="as-modal__title">拒绝售后申请</text>
          <text class="as-icon as-icon--close as-modal__close" @click="closeRejectModal" />
        </view>
        <text class="as-modal__tip">请填写拒绝理由，将同步展示给客户（5-200 字）</text>
        <textarea
          v-model="rejectReason"
          class="as-modal__textarea"
          :class="{ 'has-error': !!rejectError }"
          placeholder="请输入拒绝理由"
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
            <text>{{ actionLoading ? '提交中' : '确认拒绝' }}</text>
          </view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad, onShow } from '@dcloudio/uni-app';
import {
  AfterSalesOrder,
  AfterSalesStatus,
  STATUS_COLOR,
  TYPE_LABEL,
} from '../../types/after-sales';
import { auditAfterSales, fetchAfterSalesDetail } from '../../mock/after-sales';
import { formatAmount, formatTime, statusLabel } from '../../utils/format';

const order = ref<AfterSalesOrder | null>(null);
const orderId = ref('');
const loading = ref(true);
const loadError = ref('');
const actionLoading = ref(false);

const rejectVisible = ref(false);
const rejectReason = ref('');
const rejectError = ref('');

/** 状态横幅底色：状态色 + 透明度 */
const bannerBg = computed(() =>
  order.value ? `${STATUS_COLOR[order.value.status]}1a` : 'transparent',
);

const bannerDesc = computed(() => {
  if (!order.value) return '';
  switch (order.value.status) {
    case AfterSalesStatus.Pending:
      return '客户已提交申请，请在承诺时效内完成审核';
    case AfterSalesStatus.Refunding:
      return '已同意退款，等待退款审核';
    case AfterSalesStatus.Processing:
      return '售后处理中，请跟进后续流程';
    case AfterSalesStatus.Refunded:
      return '退款已完成，款项原路退回';
    case AfterSalesStatus.Completed:
      return '售后流程已结束';
    case AfterSalesStatus.Rejected:
      return '已拒绝该售后申请';
    default:
      return '';
  }
});

const typeLabelText = computed(() =>
  order.value ? TYPE_LABEL[order.value.type] ?? order.value.type : '',
);

async function loadData() {
  loading.value = true;
  loadError.value = '';
  try {
    // TODO(接口接入)：mock 实现，替换为 GET /api/merchant/after-sales/:id
    order.value = await fetchAfterSalesDetail(orderId.value);
  } catch (err) {
    loadError.value = err instanceof Error ? err.message : '加载失败，请稍后重试';
    order.value = null;
  } finally {
    loading.value = false;
  }
}

function previewEvidence(index: number) {
  if (!order.value) return;
  uni.previewImage({
    urls: order.value.evidences,
    current: index,
  });
}

/** 同意：二次确认后提交 */
function onApprove() {
  if (!order.value || actionLoading.value) return;
  const isExchange = order.value.type === 'exchange';
  uni.showModal({
    title: '确认同意',
    content: isExchange
      ? '同意后将进入换货处理流程，是否确认？'
      : '同意后将进入退款审核流程，是否确认？',
    confirmText: '确认同意',
    success: (res) => {
      if (res.confirm) doApprove();
    },
  });
}

async function doApprove() {
  if (!order.value) return;
  actionLoading.value = true;
  try {
    // TODO(接口接入)：mock 实现，替换为 POST /api/merchant/after-sales/:id/audit
    const updated = await auditAfterSales(order.value.id, 'approve');
    order.value = updated;
    uni.showToast({
      title:
        updated.status === AfterSalesStatus.Refunding ? '已同意，进入退款审核' : '已同意，进入处理中',
      icon: 'success',
    });
  } catch (err) {
    uni.showToast({
      title: err instanceof Error ? err.message : '操作失败，请稍后重试',
      icon: 'none',
    });
  } finally {
    actionLoading.value = false;
  }
}

/** 拒绝：打开理由弹窗 */
function openRejectModal() {
  if (actionLoading.value) return;
  rejectReason.value = '';
  rejectError.value = '';
  rejectVisible.value = true;
}

function closeRejectModal() {
  if (actionLoading.value) return;
  rejectVisible.value = false;
}

/** 拒绝提交：理由必填校验（5-200 字） */
async function submitReject() {
  if (!order.value || actionLoading.value) return;
  const reason = rejectReason.value.trim();
  if (!reason) {
    rejectError.value = '请填写拒绝理由';
    return;
  }
  if (reason.length < 5) {
    rejectError.value = '拒绝理由至少 5 个字';
    return;
  }
  rejectError.value = '';
  actionLoading.value = true;
  try {
    // TODO(接口接入)：mock 实现，替换为 POST /api/merchant/after-sales/:id/audit
    const updated = await auditAfterSales(order.value.id, 'reject', reason);
    order.value = updated;
    rejectVisible.value = false;
    uni.showToast({ title: '已拒绝该申请', icon: 'success' });
  } catch (err) {
    uni.showToast({
      title: err instanceof Error ? err.message : '操作失败，请稍后重试',
      icon: 'none',
    });
  } finally {
    actionLoading.value = false;
  }
}

function goRefundReview() {
  uni.navigateTo({
    url: '/pages/refund/review',
    fail: () => {
      uni.showToast({ title: '页面跳转失败', icon: 'none' });
    },
  });
}

onLoad((options) => {
  const id = options?.id ?? '';
  if (!id) {
    loading.value = false;
    loadError.value = '缺少售后单参数，无法加载详情';
    return;
  }
  orderId.value = id;
  loadData();
});

// 从退款审核页返回时刷新，保证状态同步
onShow(() => {
  if (orderId.value && !loading.value && order.value) {
    loadData();
  }
});
</script>

<style>
@import '../../styles/after-sales.css';
</style>

<style scoped>
.as-hover {
  opacity: 0.75;
}

.as-detail {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  background-color: var(--as-color-bg);
}

.as-detail__scroll {
  flex: 1;
  height: 100vh;
}

.as-detail__bottom-safe {
  height: calc(140rpx + env(safe-area-inset-bottom));
}

/* 状态横幅 */
.as-detail__banner {
  display: flex;
  flex-direction: column;
  padding: 36rpx 32rpx;
}

.as-detail__banner-status {
  font-size: 36rpx;
  font-weight: 600;
  color: var(--as-color-text);
}

.as-detail__banner-desc {
  margin-top: 10rpx;
  font-size: var(--as-font-caption);
  color: var(--as-color-text-secondary);
}

/* 区块 */
.as-section {
  margin: 24rpx 24rpx 0;
  padding: 28rpx;
  background-color: var(--as-color-card);
  border-radius: var(--as-radius-card);
}

.as-section__title {
  font-size: var(--as-font-title);
  font-weight: 600;
  color: var(--as-color-text);
  padding-bottom: 20rpx;
  border-bottom: 2rpx solid var(--as-color-divider);
  margin-bottom: 8rpx;
}

/* 商品 */
.as-goods {
  display: flex;
  padding-top: 20rpx;
}

.as-goods__img {
  width: 144rpx;
  height: 144rpx;
  border-radius: 12rpx;
  background-color: var(--as-color-divider);
  flex-shrink: 0;
}

.as-goods__info {
  display: flex;
  flex-direction: column;
  margin-left: 20rpx;
  flex: 1;
  overflow: hidden;
}

.as-goods__title {
  font-size: var(--as-font-body);
  color: var(--as-color-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.as-goods__sku {
  margin-top: 8rpx;
  font-size: var(--as-font-caption);
  color: var(--as-color-text-secondary);
}

.as-goods__price-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 16rpx;
}

.as-goods__price {
  font-size: var(--as-font-body);
  color: var(--as-color-danger);
  font-weight: 600;
}

.as-goods__qty {
  font-size: var(--as-font-caption);
  color: var(--as-color-text-secondary);
}

/* 字段行 */
.as-field {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16rpx 0 0;
}

.as-field--column {
  flex-direction: column;
  align-items: flex-start;
}

.as-field__label {
  font-size: var(--as-font-body);
  color: var(--as-color-text-secondary);
  flex-shrink: 0;
}

.as-field__value {
  font-size: var(--as-font-body);
  color: var(--as-color-text);
  max-width: 460rpx;
  text-align: right;
}

.as-field__value--amount {
  color: var(--as-color-danger);
  font-weight: 600;
}

.as-field__desc {
  margin-top: 12rpx;
  font-size: var(--as-font-body);
  color: var(--as-color-text);
  line-height: 1.6;
}

/* 凭证图片 */
.as-evidence {
  display: flex;
  flex-wrap: wrap;
  padding-top: 20rpx;
}

.as-evidence__img {
  width: 200rpx;
  height: 200rpx;
  border-radius: 12rpx;
  background-color: var(--as-color-divider);
  margin: 0 20rpx 20rpx 0;
}

.as-evidence__empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 48rpx 0 24rpx;
}

.as-evidence__empty-icon {
  width: 72rpx;
  height: 72rpx;
  color: var(--as-color-text-placeholder);
}

.as-evidence__empty-text {
  margin-top: 16rpx;
  font-size: var(--as-font-caption);
  color: var(--as-color-text-placeholder);
}

/* 处理结果 */
.as-result {
  display: flex;
  flex-direction: column;
  margin-top: 16rpx;
  padding: 20rpx;
  border-radius: 12rpx;
  background-color: var(--as-color-divider);
}

.as-result--rejected {
  background-color: rgba(245, 63, 63, 0.08);
}

.as-result__label {
  font-size: var(--as-font-caption);
  color: var(--as-color-danger);
  font-weight: 600;
}

.as-result__text {
  margin-top: 10rpx;
  font-size: var(--as-font-body);
  color: var(--as-color-text);
  line-height: 1.6;
}

/* 时间线 */
.as-timeline {
  padding-top: 20rpx;
}

.as-timeline__item {
  display: flex;
  position: relative;
  padding-left: 32rpx;
  padding-bottom: 28rpx;
}

.as-timeline__item:not(:last-child)::before {
  content: '';
  position: absolute;
  left: 9rpx;
  top: 24rpx;
  bottom: 0;
  width: 2rpx;
  background-color: var(--as-color-border);
}

.as-timeline__dot {
  position: absolute;
  left: 0;
  top: 8rpx;
  width: 20rpx;
  height: 20rpx;
  border-radius: 50%;
  border: 4rpx solid var(--as-color-border);
  background-color: var(--as-color-card);
}

.as-timeline__dot.is-first {
  border-color: var(--as-color-primary);
}

.as-timeline__content {
  display: flex;
  flex-direction: column;
}

.as-timeline__text {
  font-size: var(--as-font-body);
  color: var(--as-color-text);
  line-height: 1.5;
}

.as-timeline__time {
  margin-top: 6rpx;
  font-size: var(--as-font-caption);
  color: var(--as-color-text-placeholder);
}

/* 底部操作栏 */
.as-actionbar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  padding: 20rpx 24rpx calc(20rpx + env(safe-area-inset-bottom));
  background-color: var(--as-color-card);
  border-top: 2rpx solid var(--as-color-divider);
  z-index: 20;
}

.as-actionbar__btn {
  flex: 1;
  margin: 0 12rpx;
}

.as-actionbar__btn--full {
  margin: 0;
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
