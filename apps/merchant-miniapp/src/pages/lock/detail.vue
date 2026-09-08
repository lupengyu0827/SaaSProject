<!--
  锁单详情（示例图 3/4/5）
  - 商品图轮播 + 商品信息（销售价可显示/隐藏）
  - 锁单记录：定金支付 / 凭证 / 预计成交 / 更新时间 / 备注 / 回收部门 / 销售人员 / 锁单人员 / 锁单时间 / 数量 / 收货地址
  - 底部：修改（弹窗预填提交）/ 开单（跳转开单页）
  - 数据：GET /product-reservations/:id（未落地回退列表页预览数据）+ GET /products/:id 补商品图
-->
<script setup lang="ts">
import type {
  IntakeEmployeeResponse,
  ProductReservationResponse,
  ProductReservationStatus,
  ProductResponse,
} from '@saas/contracts';
import { computed, reactive, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';

import { getProduct } from '../../api/modules/product.api';
import { confirmMediaUpload, createMediaUploadSession, uploadMediaFile } from '../../api/modules/media.api';
import {
  cancelProductReservation,
  getProductReservation,
  updateProductReservation,
} from '../../api/modules/reservation.api';
import EmployeePicker from '../../components/common/EmployeePicker.vue';
import StatePanel from '../../components/common/StatePanel.vue';
import { useAppTheme } from '../../composables/use-app-theme';
import { absoluteMediaUrl } from '../../utils/media-url';
import { formatLocalDateTime } from '../../utils/datetime';

const { themeClass } = useAppTheme();

const RESERVATION_TEXT: Record<ProductReservationStatus, string> = {
  active: '锁定中',
  converted: '已转成交',
  canceled: '已取消',
  expired: '已过期',
};

/** 凭证上传上限（与创建弹窗一致）。 */
const RECEIPT_LIMIT = 9;

const item = ref<ProductReservationResponse | null>(null);
const productDetail = ref<ProductResponse | null>(null);
const loading = ref(true);
const errorMessage = ref<string | null>(null);
const reservationId = ref('');

/** 销售价是否可见（图 3 显示/隐藏）。 */
const priceVisible = ref(true);

/** 商品图：优先商品详情图，回退锁单快照主图。 */
const galleryImages = computed<string[]>(() => {
  const detail = productDetail.value;
  if (detail?.images.length) {
    return detail.images
      .slice()
      .sort((a, b) => (a.isPrimary === b.isPrimary ? a.sortOrder - b.sortOrder : a.isPrimary ? -1 : 1))
      .map((image) => absoluteMediaUrl(image.url))
      .filter(Boolean);
  }
  const primary = item.value?.product?.primaryImage;
  return primary ? [absoluteMediaUrl(primary)] : [];
});

/** 凭证图片 URL（assetId → 媒体内容地址）。 */
const receiptImages = computed<string[]>(() =>
  (item.value?.receiptMediaIds ?? []).map((id) => absoluteMediaUrl(`/api/media/assets/${id}/content`)),
);

const receiptImagesFull = computed(() =>
  (item.value?.receiptMediaIds ?? []).map((id) => ({
    id,
    url: absoluteMediaUrl(`/api/media/assets/${id}/content`),
  })),
);

const canCancel = computed(
  () => item.value?.status === 'active' && !canceling.value,
);

const canceling = ref(false);

/** 修改弹窗状态（图 5，预填当前值）。 */
const editSheet = reactive<{
  show: boolean;
  salesperson: IntakeEmployeeResponse | null;
  showEmployeePicker: boolean;
  depositAmount: string;
  receiptMediaIds: string[];
  uploadingReceipt: boolean;
  expectedDealAmount: string;
  deliveryAddress: string;
  reason: string;
  busy: boolean;
}>({
  show: false,
  salesperson: null,
  showEmployeePicker: false,
  depositAmount: '',
  receiptMediaIds: [],
  uploadingReceipt: false,
  expectedDealAmount: '',
  deliveryAddress: '',
  reason: '',
  busy: false,
});

/** 复制到剪贴板。 */
function copyText(text: string): void {
  void uni.setClipboardData({ data: text });
}

/** 预览商品图。 */
function previewGallery(current: number): void {
  void uni.previewImage({ urls: galleryImages.value, current });
}

/** 预览凭证图。 */
function previewReceipt(current: number): void {
  void uni.previewImage({ urls: receiptImages.value, current });
}

function openEditSheet(): void {
  const current = item.value;
  if (!current) return;
  editSheet.salesperson = current.salespersonName ? { id: current.salespersonId ?? '', displayName: current.salespersonName, email: '' } : null;
  editSheet.depositAmount = current.depositDeclaredAmount ?? '';
  editSheet.receiptMediaIds = [...(current.receiptMediaIds ?? [])];
  editSheet.expectedDealAmount = current.expectedDealAmount ?? '';
  editSheet.deliveryAddress = current.deliveryAddress ?? '';
  editSheet.reason = current.reason ?? '';
  editSheet.show = true;
}

function onEmployeeConfirm(employee: IntakeEmployeeResponse | null): void {
  editSheet.salesperson = employee;
}

async function uploadEditReceipts(filePaths: string[]): Promise<void> {
  if (editSheet.uploadingReceipt) return;
  editSheet.uploadingReceipt = true;
  try {
    for (const filePath of filePaths) {
      if (editSheet.receiptMediaIds.length >= RECEIPT_LIMIT) break;
      try {
        const info = await new Promise<{ size: number; name: string; type: 'image/jpeg' | 'image/png' | 'image/webp' }>((resolve) => {
          uni.getFileInfo({
            filePath,
            success: (res) =>
              resolve({ size: res.size ?? 0, name: filePath.split('/').pop() ?? 'receipt.jpg', type: 'image/jpeg' }),
            fail: () => resolve({ size: 0, name: 'receipt.jpg', type: 'image/jpeg' }),
          });
        });
        const session = await createMediaUploadSession({
          purpose: 'receipt',
          fileName: info.name,
          mimeType: info.type,
          sizeBytes: info.size,
        });
        await uploadMediaFile(session, filePath, () => undefined).result;
        const asset = await confirmMediaUpload(session.id);
        editSheet.receiptMediaIds.push(asset.id);
      } catch {
        void uni.showToast({ title: '凭证图片上传失败', icon: 'none' });
      }
    }
  } finally {
    editSheet.uploadingReceipt = false;
  }
}

function chooseEditReceipts(): void {
  const remain = RECEIPT_LIMIT - editSheet.receiptMediaIds.length;
  if (remain <= 0) return;
  uni.chooseImage({
    count: remain,
    sizeType: ['compressed'],
    success: (res) => {
      const paths = Array.isArray(res.tempFilePaths) ? res.tempFilePaths : [];
      void uploadEditReceipts(paths);
    },
  });
}

function removeEditReceipt(index: number): void {
  editSheet.receiptMediaIds.splice(index, 1);
}

function clearEditField(field: 'deliveryAddress' | 'reason'): void {
  editSheet[field] = '';
}

/** 提交修改（乐观锁 version；后端 PATCH 未落地前会失败并提示）。 */
async function submitEdit(): Promise<void> {
  const current = item.value;
  if (!current || editSheet.busy) return;
  if (editSheet.uploadingReceipt) {
    void uni.showToast({ title: '凭证上传中，请稍候', icon: 'none' });
    return;
  }
  editSheet.busy = true;
  try {
    const updated = await updateProductReservation(current.id, {
      version: current.version,
      salespersonId: editSheet.salesperson?.id,
      salespersonName: editSheet.salesperson?.displayName,
      depositDeclaredAmount: editSheet.depositAmount.trim() || undefined,
      expectedDealAmount: editSheet.expectedDealAmount.trim() || undefined,
      deliveryAddress: editSheet.deliveryAddress.trim() || undefined,
      receiptMediaIds: [...editSheet.receiptMediaIds],
      reason: editSheet.reason.trim() || undefined,
    });
    item.value = updated;
    editSheet.show = false;
    void uni.showToast({ title: '锁单已修改', icon: 'success' });
  } catch (error: unknown) {
    void uni.showToast({
      title: error instanceof Error ? error.message : '修改失败，请重试',
      icon: 'none',
    });
  } finally {
    editSheet.busy = false;
  }
}

/** 开单：跳转开单页（携带商品与规格）。 */
function openOrder(): void {
  const current = item.value;
  if (!current) return;
  const params = [
    `productId=${encodeURIComponent(current.productId)}`,
    `variantId=${encodeURIComponent(current.variantId)}`,
    `quantity=${current.quantity}`,
  ].join('&');
  void uni.navigateTo({ url: `/pages/order/index?${params}` });
}

function openProductDetail(): void {
  const current = item.value;
  if (!current) return;
  void uni.navigateTo({ url: `/pages/products/detail?id=${encodeURIComponent(current.productId)}` });
}

function cancelReservation(): void {
  const current = item.value;
  if (!current || current.status !== 'active') return;
  uni.showModal({
    title: '取消锁单',
    editable: true,
    placeholderText: '请输入取消原因（1-200 字）',
    success: async (res) => {
      if (!res.confirm) return;
      const reason = (res.content ?? '').trim();
      if (!reason) {
        void uni.showToast({ title: '请填写取消原因', icon: 'none' });
        return;
      }
      canceling.value = true;
      try {
        const updated = await cancelProductReservation(current.id, {
          version: current.version,
          reason,
        });
        item.value = updated;
        void uni.showToast({ title: '已取消锁单', icon: 'success' });
      } catch (error: unknown) {
        void uni.showToast({
          title: error instanceof Error ? error.message : '取消失败，请重试',
          icon: 'none',
        });
      } finally {
        canceling.value = false;
      }
    },
  });
}

async function loadDetail(id: string): Promise<void> {
  loading.value = true;
  errorMessage.value = null;
  try {
    item.value = await getProductReservation(id);
  } catch {
    const preview: ProductReservationResponse | undefined = uni.getStorageSync('reservation-preview');
    if (preview && preview.id === id) {
      item.value = preview;
    } else {
      errorMessage.value = '锁单详情暂不可用，请稍后重试';
      loading.value = false;
      return;
    }
  }
  // 补商品详情图与属性（锁单快照只有主图）。
  const current = item.value;
  if (current) {
    try {
      productDetail.value = await getProduct(current.productId);
    } catch {
      productDetail.value = null;
    }
  }
  loading.value = false;
}

onLoad((query) => {
  const id = typeof query?.id === 'string' ? query.id : '';
  reservationId.value = id;
  if (!id) {
    errorMessage.value = '缺少锁单参数';
    loading.value = false;
    return;
  }
  void loadDetail(id);
});
</script>

<template>
  <view class="page" :class="themeClass">
    <StatePanel
      v-if="loading"
      eyebrow="PREPARING"
      title="正在读取锁单"
      description="正在安全读取锁单资料，请稍候。"
    />
    <StatePanel
      v-else-if="errorMessage || !item"
      eyebrow="LOAD ERROR"
      title="锁单详情不可用"
      :description="errorMessage ?? '锁单资料暂不可用'"
    />
    <template v-else>
      <scroll-view class="body" scroll-y>
        <!-- 商品图（横向滚动缩略图，图 3） -->
        <scroll-view v-if="galleryImages.length" class="gallery-scroll" scroll-x :show-scrollbar="false">
          <view class="gallery-row">
            <image
              v-for="(image, index) in galleryImages"
              :key="`${image}-${index}`"
              class="gallery-thumb"
              :src="image"
              mode="aspectFill"
              @click="uni.previewImage({ urls: galleryImages, current: index })"
            />
          </view>
        </scroll-view>

        <!-- 商品信息 -->
        <view class="card">
          <text class="product-name">{{ productDetail?.name || item.product?.name || '商品已删除' }}</text>
          <view class="price-row">
            <text class="price">{{ priceVisible ? `¥ ${item.product?.minimumPrice ?? '0.00'}` : '¥ ****' }}</text>
            <text class="price-toggle" @click="priceVisible = !priceVisible">
              {{ priceVisible ? '隐藏' : '显示' }}
            </text>
          </view>
          <text class="view-detail" @click="openProductDetail">查看商品详情 ›</text>
        </view>

        <!-- 锁单记录（图 4） -->
        <view class="card">
          <view class="record-title-row">
            <text class="record-title">锁单记录</text>
            <text class="status-tag" :class="`status-tag--${item.status}`">{{ RESERVATION_TEXT[item.status] }}</text>
          </view>

          <view class="record-row">
            <text class="record-label">定金支付</text>
            <text class="record-value record-value--deposit">
              {{ item.depositDeclaredAmount == null ? '—' : `¥ ${item.depositDeclaredAmount}` }}
            </text>
          </view>

          <view class="record-row">
            <text class="record-label">凭证</text>
            <view v-if="receiptImages.length" class="record-value receipt-thumbs">
              <image
                v-for="(image, index) in receiptImages"
                :key="index"
                class="receipt-thumb"
                :src="image"
                mode="aspectFill"
                @click="uni.previewImage({ urls: receiptImages, current: index })"
              />
            </view>
            <text v-else class="record-value">—</text>
          </view>

          <view class="record-row">
            <text class="record-label">预计成交</text>
            <text class="record-value">{{ item.expectedDealAmount == null ? '¥ 0' : `¥ ${item.expectedDealAmount}` }}</text>
          </view>
          <view class="record-row">
            <text class="record-label">最近更新时间</text>
            <text class="record-value">{{ formatLocalDateTime(item.updatedAt) }}</text>
          </view>
          <view class="record-row">
            <text class="record-label">锁单备注</text>
            <view class="record-value record-value--copy">
              <text class="copy-text">{{ item.reason || '无' }}</text>
              <text v-if="item.reason" class="copy-btn" @click="copyText(item.reason)">复制</text>
            </view>
          </view>
          <view class="record-row">
            <text class="record-label">回收部门</text>
            <text class="record-value">—</text>
          </view>
          <view class="record-row">
            <text class="record-label">销售人员</text>
            <text class="record-value">{{ item.salespersonName || '—' }}</text>
          </view>
          <view class="record-row">
            <text class="record-label">锁单人员</text>
            <text class="record-value">{{ item.lockedByName || item.lockedBy.slice(0, 8) }}</text>
          </view>
          <view class="record-row">
            <text class="record-label">锁单时间</text>
            <text class="record-value">{{ formatLocalDateTime(item.lockedAt) }}</text>
          </view>
          <view class="record-row">
            <text class="record-label">锁单数量</text>
            <text class="record-value">{{ item.quantity }}</text>
          </view>
          <view class="record-row">
            <text class="record-label">收货地址</text>
            <view class="record-value record-value--copy">
              <text class="copy-text">{{ item.deliveryAddress || '无' }}</text>
              <text v-if="item.deliveryAddress" class="copy-btn" @click="copyText(item.deliveryAddress)">复制</text>
            </view>
          </view>

          <view v-if="item.status !== 'active'" class="record-row">
            <text class="record-label">{{ item.status === 'canceled' ? '取消原因' : '状态说明' }}</text>
            <text class="record-value">{{ item.cancelReason || (item.status === 'converted' ? '已转为成交' : '') }}</text>
          </view>
        </view>

        <view v-if="canCancel" class="inline-cancel">
          <text class="inline-cancel-btn" @click="cancelReservation">取消锁单</text>
        </view>
      </scroll-view>

      <!-- 底部操作：修改 / 开单（图 3/4） -->
      <view class="footer">
        <button class="foot-btn foot-btn--ghost" @click="openEditSheet">修改</button>
        <button class="foot-btn foot-btn--primary" @click="openOrder">开单</button>
      </view>

      <!-- 修改锁单弹窗（图 5） -->
      <view v-if="editSheet.show" class="sheet-mask" @click.self="editSheet.show = false">
        <view class="sheet">
          <view class="sheet-head">
            <text class="sheet-title">修改锁单商品</text>
            <text class="sheet-done" @click="editSheet.show = false">×</text>
          </view>
          <view class="sheet-body">
            <view class="sheet-field">
              <view class="sheet-field-head">
                <text class="sheet-field-label">销售人员</text>
                <text class="sheet-field-tip">(选填)</text>
              </view>
              <view class="select-row" @click="editSheet.showEmployeePicker = true">
                <text :class="['select-value', { 'select-value--placeholder': !editSheet.salesperson }]">
                  {{ editSheet.salesperson?.displayName || '请选择' }}
                </text>
                <text class="select-arrow">›</text>
              </view>
            </view>
            <view class="sheet-field">
              <view class="sheet-field-head">
                <text class="sheet-field-label">定金</text>
                <text class="sheet-field-tip">(选填)</text>
              </view>
              <u-input
                v-model="editSheet.depositAmount"
                type="digit"
                placeholder="不填默认为 0"
                :border="false"
                placeholder-style="color:#9e9a96;"
                :custom-style="{ height: '68rpx', background: '#faf8f5', borderRadius: '10rpx', padding: '0 20rpx' }"
              />
            </view>
            <view class="sheet-field">
              <view class="sheet-field-head">
                <text class="sheet-field-label">凭证</text>
                <text class="sheet-field-required">*</text>
                <text class="sheet-field-tip">{{ editSheet.receiptMediaIds.length }}/{{ RECEIPT_LIMIT }}</text>
              </view>
              <view class="receipt-grid">
                <view
                  v-for="(assetId, index) in editSheet.receiptMediaIds"
                  :key="assetId"
                  class="receipt-item"
                >
                  <image class="receipt-image" :src="absoluteMediaUrl(`/api/media/assets/${assetId}/content`)" mode="aspectFill" />
                  <text class="receipt-remove" @click="removeEditReceipt(index)">×</text>
                </view>
                <view v-if="editSheet.receiptMediaIds.length < RECEIPT_LIMIT" class="receipt-add" @click="chooseEditReceipts">
                  <text class="receipt-add-plus">＋</text>
                  <text class="receipt-add-text">{{ editSheet.uploadingReceipt ? '上传中…' : '添加' }}</text>
                </view>
              </view>
            </view>
            <view class="sheet-field">
              <view class="sheet-field-head">
                <text class="sheet-field-label">预计成交</text>
                <text class="sheet-field-tip">(选填)</text>
              </view>
              <u-input
                v-model="editSheet.expectedDealAmount"
                type="digit"
                placeholder="不填默认为 0"
                :border="false"
                placeholder-style="color:#9e9a96;"
                :custom-style="{ height: '68rpx', background: '#faf8f5', borderRadius: '10rpx', padding: '0 20rpx' }"
              />
            </view>
            <view class="sheet-field">
              <view class="sheet-field-head">
                <text class="sheet-field-label">收货地址</text>
                <text class="sheet-field-tip">(选填)</text>
              </view>
              <view class="clear-row">
                <u-input
                  v-model="editSheet.deliveryAddress"
                  placeholder="请输入收货地址"
                  :border="false"
                  placeholder-style="color:#9e9a96;"
                  :custom-style="{ height: '68rpx', background: '#faf8f5', borderRadius: '10rpx', padding: '0 20rpx' }"
                />
                <text v-if="editSheet.deliveryAddress" class="clear-btn" @click="clearEditField('deliveryAddress')">一键清除</text>
              </view>
            </view>
            <view class="sheet-field">
              <view class="sheet-field-head">
                <text class="sheet-field-label">锁单备注</text>
                <text class="sheet-field-tip">(选填)</text>
              </view>
              <view class="clear-row">
                <u-input
                  v-model="editSheet.reason"
                  placeholder="请输入锁单备注"
                  :border="false"
                  placeholder-style="color:#9e9a96;"
                  :custom-style="{ height: '68rpx', background: '#faf8f5', borderRadius: '10rpx', padding: '0 20rpx' }"
                />
                <text v-if="editSheet.reason" class="clear-btn" @click="clearEditField('reason')">一键清除</text>
              </view>
            </view>
          </view>
          <view class="sheet-foot">
            <button class="sheet-btn sheet-btn--ghost" :disabled="editSheet.busy" @click="editSheet.show = false">
              取消
            </button>
            <button
              class="sheet-btn sheet-btn--primary"
              :loading="editSheet.busy"
              :disabled="editSheet.busy"
              @click="submitEdit"
            >
              确定
            </button>
          </view>
        </view>
      </view>

      <!-- 销售人员选择 -->
      <EmployeePicker
        v-model="editSheet.showEmployeePicker"
        title="销售人员"
        :selected-id="editSheet.salesperson?.id ?? ''"
        @confirm="onEmployeeConfirm"
      />
    </template>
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
.body {
  flex: 1;
  min-height: 0;
  padding: 8rpx 32rpx 32rpx;
  box-sizing: border-box;
}
.gallery-scroll {
  width: 100%;
  white-space: nowrap;
  margin-bottom: 20rpx;
}
.gallery-row {
  display: inline-flex;
  gap: 12rpx;
  padding: 20rpx 0;
}
.gallery-thumb {
  width: 320rpx;
  height: 320rpx;
  border-radius: 16rpx;
  background: var(--theme-accent-soft);
}
.card {
  margin-bottom: 20rpx;
  padding: 24rpx;
  border-radius: $radius-card;
  background: var(--theme-surface);
  box-shadow: $shadow-luxury;
}
.product-name {
  display: block;
  color: var(--theme-text);
  font-size: 28rpx;
  font-weight: 600;
  line-height: 1.5;
}
.price-row {
  display: flex;
  align-items: center;
  gap: 16rpx;
  margin-top: 12rpx;
}
.price {
  color: var(--theme-accent);
  font-family: $font-mono;
  font-size: 32rpx;
  font-weight: 700;
}
.price-toggle {
  padding: 4rpx 16rpx;
  border: 1rpx solid var(--theme-border);
  border-radius: 999rpx;
  color: var(--theme-text-muted);
  font-size: 22rpx;
}
.view-detail {
  display: block;
  margin-top: 12rpx;
  color: var(--theme-accent);
  font-size: 24rpx;
}
.record-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8rpx;
}
.record-title {
  color: var(--theme-text);
  font-size: 28rpx;
  font-weight: 700;
}
.status-tag {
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
.record-row {
  display: flex;
  align-items: flex-start;
  padding: 12rpx 0;
  border-top: 1rpx solid var(--theme-border-soft);
}
.record-label {
  width: 180rpx;
  flex-shrink: 0;
  color: var(--theme-text-muted);
  font-size: 24rpx;
}
.record-value {
  flex: 1;
  min-width: 0;
  color: var(--theme-text);
  font-size: 24rpx;
}
.record-value--deposit {
  color: #d4380d;
  font-family: $font-mono;
  font-size: 28rpx;
  font-weight: 700;
}
.record-value--copy {
  display: flex;
  align-items: center;
  gap: 12rpx;
}
.copy-text {
  flex: 1;
  min-width: 0;
}
.copy-btn {
  flex-shrink: 0;
  color: var(--theme-accent);
  font-size: 22rpx;
}
.receipt-thumbs {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
}
.receipt-thumb {
  width: 120rpx;
  height: 120rpx;
  border-radius: 10rpx;
  background: var(--theme-bg);
}
.inline-cancel {
  padding: 8rpx 0 24rpx;
  text-align: center;
}
.inline-cancel-btn {
  display: inline-block;
  padding: 12rpx 40rpx;
  border: 1rpx solid rgba(180, 83, 9, 0.45);
  border-radius: 999rpx;
  color: #b45309;
  font-size: 24rpx;
}
.footer {
  display: flex;
  gap: 20rpx;
  padding: 20rpx 32rpx calc(20rpx + env(safe-area-inset-bottom));
  border-top: 1rpx solid var(--theme-border-soft);
  background: var(--theme-surface);
}
.foot-btn {
  flex: 1;
  height: 88rpx;
  border-radius: 999rpx;
  font-size: 30rpx;
  font-weight: 600;
  line-height: 88rpx;
}
.foot-btn::after {
  border: 0;
}
.foot-btn--ghost {
  border: 1rpx solid var(--theme-border);
  color: var(--theme-text-secondary);
  background: var(--theme-surface);
}
.foot-btn--primary {
  background: var(--theme-accent);
  color: #ffffff;
}
.sheet-mask {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: flex;
  align-items: flex-end;
  background: rgba(28, 25, 23, 0.55);
}
.sheet {
  display: flex;
  flex-direction: column;
  width: 100%;
  max-height: 78vh;
  border-top-left-radius: 24rpx;
  border-top-right-radius: 24rpx;
  background: var(--theme-surface);
  overflow: hidden;
}
.sheet-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 24rpx 32rpx 12rpx;
}
.sheet-title {
  color: var(--theme-text);
  font-family: $font-display;
  font-size: 32rpx;
  font-weight: 700;
}
.sheet-done {
  padding: 8rpx 0 8rpx 24rpx;
  color: var(--theme-text-muted);
  font-size: 40rpx;
  line-height: 1;
}
.sheet-body {
  flex: 1;
  min-height: 0;
  padding: 0 32rpx;
  overflow-y: auto;
}
.sheet-foot {
  display: flex;
  gap: 20rpx;
  padding: 20rpx 32rpx calc(20rpx + env(safe-area-inset-bottom));
  border-top: 1rpx solid var(--theme-border-soft);
  background: var(--theme-surface);
}
.sheet-btn {
  flex: 1;
  height: 88rpx;
  border-radius: 999rpx;
  font-size: 30rpx;
  font-weight: 600;
  line-height: 88rpx;
}
.sheet-btn::after {
  border: 0;
}
.sheet-btn--ghost {
  border: 1rpx solid var(--theme-border);
  color: var(--theme-text-secondary);
  background: var(--theme-surface);
}
.sheet-btn--primary {
  background: var(--theme-accent);
  color: #ffffff;
}
.sheet-field {
  padding: 18rpx 0;
  border-top: 1rpx solid var(--theme-border-soft);
}
.sheet-field-head {
  display: flex;
  align-items: baseline;
  gap: 6rpx;
  margin-bottom: 12rpx;
}
.sheet-field-label {
  color: var(--theme-text);
  font-size: 26rpx;
  font-weight: 600;
}
.sheet-field-tip {
  color: var(--theme-text-muted);
  font-size: 22rpx;
}
.sheet-field-required {
  color: var(--theme-danger, #ea6668);
  font-size: 26rpx;
  font-weight: 600;
}
.select-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 68rpx;
  padding: 0 20rpx;
  border-radius: 10rpx;
  background: var(--theme-bg);
}
.select-value {
  color: var(--theme-text);
  font-size: 26rpx;
}
.select-value--placeholder {
  color: #9e9a96;
}
.select-arrow {
  color: var(--theme-text-muted);
  font-size: 32rpx;
}
.receipt-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 16rpx;
}
.receipt-item {
  position: relative;
  width: 160rpx;
  height: 160rpx;
}
.receipt-image {
  width: 100%;
  height: 100%;
  border-radius: 12rpx;
  background: var(--theme-bg);
}
.receipt-remove {
  position: absolute;
  top: -12rpx;
  right: -12rpx;
  display: flex;
  width: 36rpx;
  height: 36rpx;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: rgba(28, 25, 23, 0.7);
  color: #ffffff;
  font-size: 24rpx;
  line-height: 1;
}
.receipt-add {
  display: flex;
  width: 160rpx;
  height: 160rpx;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4rpx;
  border: 1rpx dashed var(--theme-border);
  border-radius: 12rpx;
  background: var(--theme-bg);
}
.receipt-add-plus {
  color: var(--theme-text-muted);
  font-size: 40rpx;
  line-height: 1;
}
.receipt-add-text {
  color: var(--theme-text-muted);
  font-size: 22rpx;
}
.clear-row {
  display: flex;
  align-items: center;
  gap: 16rpx;
}
.clear-btn {
  flex-shrink: 0;
  color: var(--theme-accent);
  font-size: 24rpx;
}
</style>
