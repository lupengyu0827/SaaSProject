<!-- 商家商品详情页：展示完整商品资料、SKU 库存与经营履历，并提供编辑、锁单、解锁、下架、开单等经营操作。 -->
<script setup lang="ts">
import { onLoad, onShow } from '@dcloudio/uni-app';
import type {
  IntakeEmployeeResponse,
  ProductLifecycleEventResponse,
  ProductRestockAction,
  ProductResponse,
  ProductVariantResponse,
} from '@saas/contracts';
import { computed, reactive, ref, shallowRef } from 'vue';

import {
  getProduct,
  listProductLifecycleEvents,
  updateProduct, updateVariant, relistProduct,
  restockProduct,
  unlistProduct,
} from '../../api/modules/product.api';
import {
  confirmMediaUpload,
  createMediaUploadSession,
  uploadMediaFile,
} from '../../api/modules/media.api';
import {
  cancelProductReservation,
  createProductReservation,
} from '../../api/modules/reservation.api';
import EmployeePicker from '../../components/common/EmployeePicker.vue';
import StatePanel from '../../components/common/StatePanel.vue';
import { MerchantApiError } from '../../api/errors';
import {
  ACCESSORY_TEXT,
  AUTHENTICITY_TEXT,
  CONDITION_GRADE_TEXT,
  LIFECYCLE_TEXT,
  STATUS_TEXT,
  USAGE_CONDITION_TEXT,
  WARRANTY_TEXT,
} from '../../constants/product-display';
import { useAppTheme } from '../../composables/use-app-theme';
import { useMediaResolver } from '../../composables/use-media-resolver';
import {
  allowedMerchantProductActions,
  type MerchantProductAction,
} from '../../composables/product-lifecycle';
import { useMerchantSessionStore } from '../../stores/use-merchant-session-store';
import { absoluteMediaUrl, inferMimeType } from '../../utils/media-url';

const { themeClass } = useAppTheme();
const sessionStore = useMerchantSessionStore();
/** 私有媒体下载兜底：新上传资产返回私有路径，<image>/<video> 无法带鉴权头 → 下载到本地渲染。 */
const { resolve: resolveMedia, fallback: onMediaError, srcOf } = useMediaResolver();

/** 凭证上传上限（与示例图 0/9 一致）。 */
const RECEIPT_LIMIT = 9;

const productId = ref('');
/** 从锁单详情跳入时的锁单参数（解锁直接取消该锁单）。 */
const reservationId = ref('');
const reservationVersion = ref(0);
const product = shallowRef<ProductResponse | null>(null);
const events = shallowRef<ProductLifecycleEventResponse[]>([]);
const loading = ref(true);
const errorMessage = ref<string | null>(null);
const submitting = ref(false);

/** 锁单弹层状态（创建 ProductReservation，展示字段按示例图：销售人员/定金/凭证/预计成交/收货地址/备注）。 */
const invSheet = reactive<{
  show: boolean;
  /** 销售人员（商户下员工，选填）。 */
  salesperson: IntakeEmployeeResponse | null;
  showEmployeePicker: boolean;
  depositAmount: string;
  /** 凭证图片 assetId（锁定凭证，必填，最多 9 张）。 */
  receiptMediaIds: Array<{ assetId: string; url: string }>;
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

/** 重新入库表单；幂等键在弹层打开时生成，失败重试继续复用同一键。 */
const restockSheet = reactive<{
  show: boolean;
  idempotencyKey: string;
  variantId: string;
  quantity: string;
  action: ProductRestockAction;
  storageLocation: string;
  totalCostPrice: string;
  reason: string;
  busy: boolean;
}>({
  show: false,
  idempotencyKey: '',
  variantId: '',
  quantity: '1',
  action: 'stock_only',
  storageLocation: '',
  totalCostPrice: '',
  reason: '商品重新入库',
  busy: false,
});

/** 主图优先、其余按排序号排列的图片墙（保留原始相对路径，渲染统一走 srcOf）。 */
const galleryImages = computed<string[]>(() => {
  const current = product.value;
  if (!current) return [];
  const sorted = [...current.images].sort((left, right) => {
    if (left.isPrimary !== right.isPrimary) return left.isPrimary ? -1 : 1;
    return left.sortOrder - right.sortOrder;
  });
  const urls = sorted.map((image) => image.url).filter((url): url is string => Boolean(url));
  if (urls.length > 0) return urls;
  const primary = current.primaryImage ?? '';
  return primary ? [primary] : [];
});

/** 是否仅单张图片（决定走大图布局还是九宫格）。 */
const hasSingleImage = computed(() => galleryImages.value.length === 1);

/** 详情视频：商家端读模型返回 detailMedia（含入库上传的细节视频，原始路径）。 */
const detailVideos = computed<
  Array<{ assetId: string; url: string; durationSeconds: number | null }>
>(() => {
  const current = product.value;
  if (!current?.detailMedia) return [];
  return current.detailMedia
    .filter((media) => media.type === 'video')
    .map((media) => ({
      assetId: media.assetId,
      url: media.url,
      durationSeconds: media.durationSeconds,
    }));
});

const statusText = computed(() => (product.value ? STATUS_TEXT[product.value.status] : ''));

/** 价格：单规格直接展示，多规格展示区间。 */
const priceText = computed(() => {
  const current = product.value;
  if (!current) return '—';
  if (current.minimumPrice === current.maximumPrice) return `¥ ${current.minimumPrice}`;
  return `¥ ${current.minimumPrice} ~ ¥ ${current.maximumPrice}`;
});

/** 库存：可用 / 总量。 */
const stockText = computed(() => {
  const current = product.value;
  if (!current) return '—';
  return `${current.availableStockQty} / ${current.stockQty}`;
});

/** 属性行：只展示有值的字段，避免空白占位。 */
const attributeRows = computed<Array<{ label: string; value: string }>>(() => {
  const attributes = product.value?.attributes;
  if (!attributes) return [];
  let accessoryText: string | null = null;
  if (attributes.accessories) {
    const items = attributes.accessories.filter((item) => item !== 'none');
    accessoryText = items.length
      ? items.map((item) => ACCESSORY_TEXT[item] ?? item).join('、')
      : '无';
  }
  const rows: Array<[string, string | number | undefined | null]> = [
    ['成色', CONDITION_GRADE_TEXT[attributes.conditionGrade ?? '']],
    ['使用状态', USAGE_CONDITION_TEXT[attributes.usageCondition ?? '']],
    ['材质', attributes.material],
    ['颜色', attributes.color],
    ['尺寸', attributes.size],
    ['年份', attributes.year],
    ['产地', attributes.origin],
    ['系列', attributes.seriesName],
    ['型号', attributes.modelName],
    ['官方指导价', attributes.officialGuidePrice ? `¥ ${attributes.officialGuidePrice}` : null],
    ['鉴定状态', AUTHENTICITY_TEXT[attributes.authenticityStatus ?? '']],
    ['鉴定机构', attributes.appraisalOrganization],
    ['证书编号', attributes.appraisalCertificateNo],
    ['序列号', attributes.serialNumber],
    [
      '商品保卡',
      attributes.warrantyCard
        ? `${WARRANTY_TEXT[attributes.warrantyCard] ?? attributes.warrantyCard}${
            attributes.warrantyCardYear ? `（${attributes.warrantyCardYear} 年）` : ''
          }`
        : null,
    ],
    ['适用人群', attributes.audience],
    ['附件', accessoryText],
    ['标签', attributes.tags?.length ? attributes.tags.join('、') : null],
    ['内部备注', attributes.remarks],
  ];
  return rows
    .filter(
      (row): row is [string, string | number] =>
        row[1] !== undefined && row[1] !== null && row[1] !== '',
    )
    .map(([label, value]) => ({ label, value: String(value) }));
});

/** 商品是否存在锁定库存（任一规格 lockedQty > 0 即视为处于"锁单"状态）。 */
const hasLockedStock = computed(() => {
  const current = product.value;
  if (!current) return false;
  return current.variants.some((variant) => variant.stockQty - variant.availableStockQty > 0);
});

type FooterAction = {
  key: string;
  label: string;
  variant: 'primary' | 'secondary' | 'danger';
  action: MerchantProductAction;
  /** 主操作按钮（开单），右侧更大展示。 */
  primary?: boolean;
};

/** 底部操作区按钮渲染策略（按状态）。锁单/解锁互斥：有锁定库存展示解锁，否则展示锁单。 */
const footerActions = computed<FooterAction[]>(() => {
  const current = product.value;
  if (!current || !sessionStore.hasPermission('products.write')) return [];
  const labels: Record<MerchantProductAction, string> = {
    edit: '编辑草稿',
    lock: '锁单',
    unlock: '解锁',
    unlist: '下架',
    relist: '重新上架',
    restock: '重新入库',
    order: '开单',
  };
  return allowedMerchantProductActions({
    status: current.status,
    availableStockQty: current.availableStockQty,
    hasLockedStock: hasLockedStock.value,
  }).map((action) => ({
    key: action,
    label: labels[action],
    action,
    variant: action === 'order' ? 'primary' : action === 'unlist' ? 'danger' : 'secondary',
    primary: action === 'order',
  }));
});

const showFooter = computed(() => footerActions.value.length > 0);
const showReadOnlyNote = computed(
  () => Boolean(product.value) && !sessionStore.hasPermission('products.write'),
);
const restockVariantLabels = computed(
  () =>
    product.value?.variants.map((variant) => `${variantSpecText(variant)} · ${variant.sku}`) ?? [],
);
const selectedRestockVariantLabel = computed(() => {
  const variants = product.value?.variants ?? [];
  const index = variants.findIndex((variant) => variant.id === restockSheet.variantId);
  return restockVariantLabels.value[index] ?? '请选择入库规格';
});

/** 将 SKU 规格安全转成短文本。 */
function variantSpecText(variant: ProductVariantResponse): string {
  const specs = variant.specs;
  if (typeof specs !== 'object' || specs === null || Array.isArray(specs)) return '默认规格';
  const values = Object.values(specs as Record<string, unknown>).filter(
    (value): value is string | number => typeof value === 'string' || typeof value === 'number',
  );
  return values.length > 0 ? values.join(' · ') : '默认规格';
}

function formatTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const pad = (input: number): string => String(input).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}

async function loadEvents(id: string): Promise<void> {
  try {
    events.value = await listProductLifecycleEvents(id);
  } catch {
    events.value = [];
  }
}

async function loadProduct(silent = false): Promise<void> {
  if (!productId.value) {
    errorMessage.value = '商品编号无效，请返回商品列表重试';
    loading.value = false;
    return;
  }
  if (!silent) {
    loading.value = true;
    errorMessage.value = null;
  }
  try {
    const detail = await getProduct(productId.value);
    product.value = detail;
    await loadEvents(detail.id);
    void resolveMedia([...galleryImages.value, ...detailVideos.value.map((video) => video.url)]);
  } catch (error: unknown) {
    if (!silent) errorMessage.value = error instanceof Error ? error.message : '加载商品详情失败';
  } finally {
    if (!silent) loading.value = false;
  }
}

function handlePreviewImage(index: number): void {
  const urls = galleryImages.value.map((url) => absoluteMediaUrl(url));
  if (!urls.length) return;
  void uni.previewImage({ current: urls[index] ?? urls[0]!, urls });
}

async function requestLifecycleReason(title: string, placeholder: string): Promise<string | null> {
  return new Promise<string | null>((resolve) => {
    uni.showModal({
      title,
      editable: true,
      placeholderText: placeholder,
      confirmColor: '#D4A359',
      success: (result) => {
        if (!result.confirm) {
          resolve(null);
          return;
        }
        const reason = (result.content ?? '').trim();
        if (reason.length < 2) {
          void uni.showToast({ title: '请填写至少 2 个字的操作原因', icon: 'none' });
          resolve(null);
          return;
        }
        resolve(reason);
      },
      fail: () => resolve(null),
    });
  });
}

async function runLifecycle(
  action: 'unlist' | 'relist',
  title: string,
  placeholder: string,
): Promise<void> {
  const current = product.value;
  if (!current || submitting.value) return;
  const reason = await requestLifecycleReason(title, placeholder);
  if (!reason) return;
  submitting.value = true;
  try {
    const updated =
      action === 'unlist'
        ? await unlistProduct(current.id, { version: current.version, reason })
        : await relistProduct(current.id, { version: current.version, reason });
    product.value = updated;
    await loadEvents(updated.id);
    void uni.showToast({ title: action === 'unlist' ? '已下架' : '已重新上架', icon: 'success' });
  } catch (error: unknown) {
    // 重新上架失败时后端返回资料校验明细（data.issues），逐条展示便于补齐
    const issues = extractPublishIssues(error);
    if (issues.length) {
      void uni.showModal({
        title: '商品资料不完整',
        content: issues.map((issue) => `· ${issue}`).join('\n'),
        showCancel: false,
        confirmText: '知道了',
        confirmColor: '#D4A359',
      });
      return;
    }
    void uni.showToast({
      title: error instanceof Error ? error.message : '操作失败，请重试',
      icon: 'none',
    });
  } finally {
    submitting.value = false;
  }
}

/** 从 API 错误中提取后端返回的资料校验明细（data.issues[].message）。 */
function extractPublishIssues(error: unknown): string[] {
  if (!(error instanceof MerchantApiError) || !error.details) return [];
  const issues = (error.details as { issues?: Array<{ message?: string }> }).issues;
  if (!Array.isArray(issues)) return [];
  return issues.map((issue) => issue.message ?? '').filter((message) => message.length > 0);
}

function handleUnlist(): void {
  void runLifecycle('unlist', '下架商品', '请填写下架原因，消费者将立即无法购买');
}

function handleRelist(): void {
  void runLifecycle('relist', '重新上架', '请填写重新上架原因');
}

function openRestockSheet(): void {
  const current = product.value;
  const variant = current?.variants[0];
  if (!current || !variant) {
    void uni.showToast({ title: '该商品缺少可入库规格', icon: 'none' });
    return;
  }
  restockSheet.show = true;
  restockSheet.idempotencyKey = `restock-${current.id}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  restockSheet.variantId = variant.id;
  restockSheet.quantity = '1';
  restockSheet.action = current.status === 'active' ? 'stock_and_publish' : 'stock_only';
  restockSheet.storageLocation = current.storageLocation ?? '';
  restockSheet.totalCostPrice = '';
  restockSheet.reason = '商品重新入库';
}

function selectRestockVariant(event: { detail: { value: string | number } }): void {
  const index = Number(event.detail.value);
  const variant = product.value?.variants[index];
  if (variant) restockSheet.variantId = variant.id;
}

async function submitRestock(): Promise<void> {
  const current = product.value;
  if (!current || restockSheet.busy) return;
  const quantity = Number(restockSheet.quantity);
  if (!Number.isSafeInteger(quantity) || quantity <= 0) {
    void uni.showToast({ title: '入库数量必须为正整数', icon: 'none' });
    return;
  }
  const cost = restockSheet.totalCostPrice.trim();
  if (cost && !/^\d{1,10}(\.\d{1,2})?$/.test(cost)) {
    void uni.showToast({ title: '请输入正确的本批次总成本', icon: 'none' });
    return;
  }
  restockSheet.busy = true;
  try {
    const result = await restockProduct(current.id, {
      idempotencyKey: restockSheet.idempotencyKey,
      version: current.version,
      variantId: restockSheet.variantId,
      quantity,
      action: restockSheet.action,
      storageLocation: restockSheet.storageLocation.trim() || undefined,
      totalCostPrice: cost || undefined,
      reason: restockSheet.reason.trim() || undefined,
    });
    restockSheet.show = false;
    await loadProduct(true);
    void uni.showToast({
      title: result.status === 'published' ? '已入库并上架' : '重新入库成功',
      icon: 'success',
    });
  } catch (error: unknown) {
    void uni.showToast({
      title: error instanceof Error ? error.message : '重新入库失败，请重试',
      icon: 'none',
    });
  } finally {
    restockSheet.busy = false;
  }
}

async function changeProduct(
  field: 'name' | 'description' | 'price',
  variant?: ProductVariantResponse,
) {
  const current = product.value;
  if (!current || submitting.value) return;
  const result = await uni.showModal({
    title: field === 'price' ? '调整售价' : field === 'name' ? '修改商品名' : '修改描述',
    editable: true,
    content:
      variant?.price ?? (field === 'description' ? (current.description ?? '') : current.name),
  });
  if (!result.confirm) return;
  const value = result.content?.trim();
  if (
    !value ||
    (variant && (!/^(0|[1-9]\d{0,9})(\.\d{1,2})?$/.test(value) || Number(value) <= 0))
  ) {
    void uni.showToast({ title: '请核对输入内容', icon: 'none' });
    return;
  }
  submitting.value = true;
  try {
    if (variant) await updateVariant(variant.id, { version: variant.version, price: value });
    else await updateProduct(current.id, { version: current.version, [field]: value });
    await loadProduct(true);
  } catch (e) {
    void uni.showToast({ title: e instanceof Error ? e.message : '更新失败', icon: 'none' });
  } finally {
    submitting.value = false;
  }
}

function handleEdit(): void {
  const current = product.value;
  if (!current) return;
  void uni.navigateTo({ url: `/pages/products/editor?id=${encodeURIComponent(current.id)}` });
}

/** 跳转到开单页并携带商品/首个规格参数，供开单页后续选择使用。 */
function handleCreateOrder(): void {
  const current = product.value;
  if (!current) return;
  const firstVariant = current.variants.find(v=>v.availableStockQty>0);
  // 微信小程序运行环境（JSCore）无 URLSearchParams，使用原生拼接。
  const params = [`productId=${encodeURIComponent(current.id)}`];
  if (firstVariant) params.push(`variantId=${encodeURIComponent(firstVariant.id)}`);
  void uni.navigateTo({ url: `/pages/order/checkout?${params.join('&')}` });
}

/** 打开锁单弹层（创建 ProductReservation）。 */
function openInventorySheet(): void {
  const current = product.value;
  if (!current || !current.variants.length) {
    void uni.showToast({ title: '该商品暂无可操作的规格', icon: 'none' });
    return;
  }
  invSheet.salesperson = null;
  invSheet.depositAmount = '';
  invSheet.receiptMediaIds = [];
  invSheet.expectedDealAmount = '';
  invSheet.deliveryAddress = '';
  invSheet.reason = '';
  invSheet.show = true;
}

/** 调整某个规格在弹层中的锁定数量。 */
/** 凭证图片：逐个串行上传（微信 uploadFile 并发上限约 5），成功确认后追加 assetId。 */
async function uploadReceiptImages(filePaths: string[]): Promise<void> {
  if (invSheet.uploadingReceipt) return;
  invSheet.uploadingReceipt = true;
  try {
    for (const filePath of filePaths) {
      if (invSheet.receiptMediaIds.length >= RECEIPT_LIMIT) {
        void uni.showToast({ title: `凭证最多 ${RECEIPT_LIMIT} 张`, icon: 'none' });
        break;
      }
      try {
        const info = await new Promise<{ size: number; name: string }>((resolve) => {
          uni.getFileInfo({
            filePath,
            success: (res) =>
              resolve({ size: res.size ?? 0, name: filePath.split('/').pop() ?? 'receipt.jpg' }),
            fail: () => resolve({ size: 0, name: 'receipt.jpg' }),
          });
        });
        const session = await createMediaUploadSession({
          purpose: 'receipt',
          fileName: info.name,
          mimeType: inferMimeType(filePath),
          sizeBytes: info.size,
        });
        await uploadMediaFile(session, filePath, () => undefined).result;
        const asset = await confirmMediaUpload(session.id);
        invSheet.receiptMediaIds.push({ assetId: asset.id, url: asset.url });
        void resolveMedia([asset.url]);
      } catch (error: unknown) {
        void uni.showToast({
          title: error instanceof Error ? error.message : '凭证图片上传失败',
          icon: 'none',
        });
      }
    }
  } finally {
    invSheet.uploadingReceipt = false;
  }
}

function chooseReceiptImages(): void {
  const remain = RECEIPT_LIMIT - invSheet.receiptMediaIds.length;
  if (remain <= 0) return;
  uni.chooseImage({
    count: remain,
    sizeType: ['compressed'],
    success: (res) => {
      const paths = Array.isArray(res.tempFilePaths) ? res.tempFilePaths : [];
      void uploadReceiptImages(paths);
    },
  });
}

function removeReceiptImage(index: number): void {
  invSheet.receiptMediaIds.splice(index, 1);
}

function clearField(field: 'deliveryAddress' | 'reason'): void {
  invSheet[field] = '';
}

function onEmployeeConfirm(employee: IntakeEmployeeResponse | null): void {
  invSheet.salesperson = employee;
}

/** 提交锁单：一物一件默认数量 1，按示例图字段创建 ProductReservation。 */
async function submitInventorySheet(): Promise<void> {
  const current = product.value;
  if (!current || invSheet.busy) return;
  const variant = current.variants[0];
  if (!variant) {
    void uni.showToast({ title: '商品缺少规格，无法锁单', icon: 'none' });
    return;
  }
  if (invSheet.receiptMediaIds.length === 0) {
    void uni.showToast({ title: '请上传锁定凭证', icon: 'none' });
    return;
  }
  if (invSheet.uploadingReceipt) {
    void uni.showToast({ title: '凭证上传中，请稍候', icon: 'none' });
    return;
  }
  invSheet.busy = true;
  try {
    await createProductReservation({
      idempotencyKey: `res-${current.id}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      productId: current.id,
      variantId: variant.id,
      quantity: 1,
      reason: invSheet.reason.trim() || undefined,
      depositDeclaredAmount: invSheet.depositAmount.trim() || undefined,
      salespersonId: invSheet.salesperson?.id,
      salespersonName: invSheet.salesperson?.displayName,
      expectedDealAmount: invSheet.expectedDealAmount.trim() || undefined,
      deliveryAddress: invSheet.deliveryAddress.trim() || undefined,
      receiptMediaIds: invSheet.receiptMediaIds.map((receipt) => receipt.assetId),
    });
    invSheet.show = false;
    // 乐观更新：本地扣减可用库存，按钮立即切为「解锁」；
    // 后端读模型补齐 lockedQty 后，刷新即与真实库存一致。
    const updated = product.value;
    if (updated) {
      const target = updated.variants.find((item) => item.id === variant.id);
      if (target) target.availableStockQty = Math.max(0, target.availableStockQty - 1);
    }
    void uni.showToast({ title: '锁单成功', icon: 'success' });
  } catch (error: unknown) {
    void uni.showToast({
      title: error instanceof Error ? error.message : '锁单失败，请重试',
      icon: 'none',
    });
  } finally {
    invSheet.busy = false;
  }
}

/** 解锁：从锁单详情进入时直接取消该锁单（原子释放库存）；否则引导到锁单列表。 */
function goToLockList(): void {
  if (!reservationId.value) {
    void uni.navigateTo({ url: '/pages/lock/list' });
    return;
  }
  showCancelReservation();
}

function showCancelReservation(): void {
  void uni.showModal({
    title: '取消锁单',
    editable: true,
    placeholderText: '请输入取消原因（1-200 字）',
    confirmColor: '#D4A359',
    success: async (res) => {
      if (!res.confirm) return;
      const reason = (res.content ?? '').trim();
      if (!reason) {
        void uni.showToast({ title: '请填写取消原因', icon: 'none' });
        return;
      }
      if (submitting.value) return;
      submitting.value = true;
      try {
        await cancelProductReservation(reservationId.value, {
          version: reservationVersion.value,
          reason,
        });
        reservationId.value = '';
        await loadProduct(true);
        void uni.showToast({ title: '已取消锁单', icon: 'success' });
      } catch (error: unknown) {
        void uni.showToast({
          title: error instanceof Error ? error.message : '取消失败，请重试',
          icon: 'none',
        });
      } finally {
        submitting.value = false;
      }
    },
  });
}

function handleFooterAction(action: MerchantProductAction): void {
  switch (action) {
    case 'edit':
      handleEdit();
      return;
    case 'order':
      handleCreateOrder();
      return;
    case 'unlist':
      handleUnlist();
      return;
    case 'relist':
      handleRelist();
      return;
    case 'restock':
      openRestockSheet();
      return;
    case 'lock':
      openInventorySheet();
      return;
    case 'unlock':
      goToLockList();
      return;
  }
}

function handleRetry(): void {
  void loadProduct();
}

onLoad((query) => {
  productId.value = typeof query?.id === 'string' ? query.id : '';
  reservationId.value = typeof query?.reservationId === 'string' ? query.reservationId : '';
  const rawVersion = typeof query?.version === 'string' ? query.version : '';
  const parsedVersion = Number.parseInt(rawVersion, 10);
  reservationVersion.value = Number.isFinite(parsedVersion) ? parsedVersion : 0;
  void loadProduct();
});

/** 从锁单列表取消锁单返回后，静默刷新库存状态。 */
onShow(() => {
  if (product.value) void loadProduct(true);
});
</script>

<template>
  <view class="page" :class="[themeClass, { 'page--footer': showFooter }]">
    <StatePanel
      v-if="loading"
      eyebrow="PREPARING"
      title="正在读取商品"
      description="正在安全读取商品资料，请稍候。"
    />
    <StatePanel
      v-else-if="errorMessage || !product"
      eyebrow="LOAD ERROR"
      title="商品加载失败"
      :description="errorMessage ?? '商品资料暂不可用'"
      action-label="重新加载"
      @action="handleRetry"
    />
    <template v-else>
      <!-- 图片九宫格（单张大图 / 多张 3 列网格） -->
      <view
        v-if="galleryImages.length"
        class="gallery"
        :class="{ 'gallery--single': hasSingleImage }"
      >
        <view
          v-for="(image, index) in galleryImages"
          :key="`${image}-${index}`"
          class="gallery-item"
          @click="handlePreviewImage(index)"
        >
          <image
            class="gallery-image"
            :src="srcOf(image)"
            mode="aspectFill"
            @error="onMediaError(image)"
          />
        </view>
      </view>
      <view v-else class="gallery gallery--empty">
        <text class="empty-monogram">L</text>
        <text class="empty-caption">商品暂无图片</text>
      </view>

      <!-- 详情视频（入库时上传的细节视频） -->
      <view v-if="detailVideos.length" class="card detail-video-card">
        <view class="card-head">
          <text class="card-title">细节视频</text>
        </view>
        <video
          v-for="video in detailVideos"
          :key="video.assetId"
          class="detail-video"
          :src="srcOf(video.url)"
          controls
        />
      </view>

      <!-- 商品信息 -->
      <view class="card">
        <view class="info-head">
          <text class="status" :class="`status--${product.status}`">{{ statusText }}</text>
          <text class="code">{{ product.code }}</text>
        </view>
        <text class="name">{{ product.name || '未命名商品' }}</text>
        <view class="metric-row">
          <view class="metric">
            <text class="metric-label">销售价</text>
            <text class="metric-value metric-value--accent">{{ priceText }}</text>
          </view>
          <view class="metric">
            <text class="metric-label">库存（可用 / 总量）</text>
            <text class="metric-value">{{ stockText }}</text>
          </view>
        </view>
        <text class="version">数据版本 v{{ product.version }}</text>
      </view>

      <!-- 商品属性 -->
      <view v-if="attributeRows.length" class="card">
        <view class="card-head">
          <text class="card-title">商品属性</text>
          <text v-if="product.status!=='sold'" class="card-meta" @click="changeProduct('name')">编辑名称</text>
          <text v-if="product.status!=='sold'" class="card-meta" @click="changeProduct('description')">编辑描述</text>
        </view>
        <view v-for="row in attributeRows" :key="row.label" class="attr-row">
          <text class="attr-label">{{ row.label }}</text>
          <text class="attr-value">{{ row.value }}</text>
        </view>
      </view>

      <!-- 规格与库存 -->
      <view v-if="product.variants.length" class="card">
        <view class="card-head">
          <text class="card-title">规格与库存</text>
          <text class="card-meta">共 {{ product.variants.length }} 个规格</text>
        </view>
        <view v-for="variant in product.variants" :key="variant.id" class="sku">
          <view class="sku-head">
            <text class="sku-spec">{{ variantSpecText(variant) }}</text>
            <text class="sku-price">¥ {{ variant.price }}</text>
            <text v-if="product.status!=='sold'" class="card-meta" @click="changeProduct('price',variant)">调价</text>
          </view>
          <view class="sku-meta">
            <text class="sku-code">{{ variant.sku }}</text>
            <text class="sku-stock"
              >可用 {{ variant.availableStockQty }} / 共 {{ variant.stockQty }}</text
            >
          </view>
          <text class="sku-cost">成本 ¥ {{ variant.costPrice }}</text>
        </view>
      </view>

      <!-- 商品说明 -->
      <view v-if="product.description" class="card">
        <view class="card-head">
          <text class="card-title">商品说明</text>
        </view>
        <text class="description">{{ product.description }}</text>
      </view>

      <!-- 经营履历 -->
      <view v-if="events.length" class="card">
        <view class="card-head">
          <text class="card-title">经营履历</text>
        </view>
        <view v-for="event in events" :key="event.id" class="event">
          <text class="event-type">{{ LIFECYCLE_TEXT[event.type] ?? event.type }}</text>
          <text class="event-time">{{ formatTime(event.occurredAt) }}</text>
          <text v-if="event.reason" class="event-reason">{{ event.reason }}</text>
        </view>
      </view>
    </template>

    <!-- 底部经营操作 -->
    <view v-if="showFooter && !loading" class="footer">
      <button
        v-for="item in footerActions"
        :key="item.key"
        class="btn"
        :class="{
          'btn--primary': item.variant === 'primary',
          'btn--danger': item.variant === 'danger',
          'btn--secondary': item.variant === 'secondary',
          'btn--order': item.primary,
        }"
        :loading="submitting && (item.action === 'unlist' || item.action === 'relist')"
        :disabled="submitting"
        @click="handleFooterAction(item.action)"
      >
        {{ item.label }}
      </button>
    </view>
    <view v-else-if="showReadOnlyNote && !loading" class="footer footer--note">
      <text class="footer-note-text">当前账号仅可查看商品状态与库存</text>
    </view>

    <!-- 已有商品重新入库：库存流水、商品状态和审计由服务端原子提交。 -->
    <u-popup :show="restockSheet.show" mode="bottom" round="16" @close="restockSheet.show = false">
      <view class="restock-sheet">
        <view class="sheet-head">
          <text class="sheet-title">重新入库</text>
          <text class="sheet-done" @click="restockSheet.show = false">×</text>
        </view>
        <view class="sheet-hint">本次操作会生成独立库存流水，不覆盖首次入库档案。</view>
        <view class="sheet-body">
          <view class="sheet-field">
            <view class="sheet-field-head">
              <text class="sheet-field-label">入库规格</text>
              <text class="sheet-field-required">*</text>
            </view>
            <picker :range="restockVariantLabels" @change="selectRestockVariant">
              <view class="select-row">
                <text class="select-value">{{ selectedRestockVariantLabel }}</text>
                <text class="select-arrow">›</text>
              </view>
            </picker>
          </view>
          <view class="sheet-field">
            <view class="sheet-field-head">
              <text class="sheet-field-label">入库数量</text>
              <text class="sheet-field-required">*</text>
            </view>
            <u-input
              v-model="restockSheet.quantity"
              type="number"
              placeholder="请输入正整数"
              border="surround"
            />
          </view>
          <view class="sheet-field">
            <view class="sheet-field-head">
              <text class="sheet-field-label">完成后状态</text>
              <text class="sheet-field-required">*</text>
            </view>
            <u-radio-group v-model="restockSheet.action" placement="row">
              <u-radio label="仅入库，保持下架" name="stock_only" />
              <u-radio label="入库并上架" name="stock_and_publish" />
            </u-radio-group>
          </view>
          <view class="sheet-field">
            <view class="sheet-field-head">
              <text class="sheet-field-label">库位</text>
              <text class="sheet-field-tip">选填</text>
            </view>
            <u-input
              v-model="restockSheet.storageLocation"
              placeholder="例如 A-01-03"
              border="surround"
            />
          </view>
          <view class="sheet-field">
            <view class="sheet-field-head">
              <text class="sheet-field-label">本批次总成本</text>
              <text class="sheet-field-tip">选填</text>
            </view>
            <u-input
              v-model="restockSheet.totalCostPrice"
              type="digit"
              placeholder="请输入金额"
              border="surround"
            />
          </view>
          <view class="sheet-field">
            <view class="sheet-field-head">
              <text class="sheet-field-label">入库原因</text>
              <text class="sheet-field-tip">选填</text>
            </view>
            <u-input v-model="restockSheet.reason" placeholder="商品重新入库" border="surround" />
          </view>
        </view>
        <view class="sheet-foot">
          <u-button
            text="取消"
            plain
            :disabled="restockSheet.busy"
            @click="restockSheet.show = false"
          />
          <u-button
            type="primary"
            text="确认入库"
            :loading="restockSheet.busy"
            :disabled="restockSheet.busy"
            @click="submitRestock"
          />
        </view>
      </view>
    </u-popup>

    <!-- 锁单弹层（创建 ProductReservation，字段按示例图 1） -->
    <view v-if="invSheet.show" class="sheet-mask" @click="invSheet.show = false">
      <view class="sheet" @click.stop>
        <view class="sheet-head">
          <text class="sheet-title">确认锁单商品</text>
          <text class="sheet-done" @click="invSheet.show = false">×</text>
        </view>
        <view class="sheet-hint">锁单后，锁单部分库存不可被他人售卖</view>
        <view v-if="product" class="sheet-body">
          <!-- 销售人员 -->
          <view class="sheet-field">
            <view class="sheet-field-head">
              <text class="sheet-field-label">销售人员</text>
              <text class="sheet-field-tip">(选填)</text>
            </view>
            <view class="select-row" @click="invSheet.showEmployeePicker = true">
              <text
                :class="['select-value', { 'select-value--placeholder': !invSheet.salesperson }]"
              >
                {{ invSheet.salesperson?.displayName || '请选择' }}
              </text>
              <text class="select-arrow">›</text>
            </view>
          </view>

          <!-- 定金 -->
          <view class="sheet-field">
            <view class="sheet-field-head">
              <text class="sheet-field-label">定金</text>
              <text class="sheet-field-tip">(选填)</text>
            </view>
            <u-input
              v-model="invSheet.depositAmount"
              type="digit"
              placeholder="不填默认为 0"
              :border="false"
              placeholder-style="color:#9e9a96;"
              :custom-style="{
                height: '68rpx',
                background: '#faf8f5',
                borderRadius: '10rpx',
                padding: '0 20rpx',
              }"
            />
          </view>

          <!-- 凭证（必填，最多 9 张） -->
          <view class="sheet-field">
            <view class="sheet-field-head">
              <text class="sheet-field-label">凭证</text>
              <text class="sheet-field-required">*</text>
              <text class="sheet-field-tip"
                >{{ invSheet.receiptMediaIds.length }}/{{ RECEIPT_LIMIT }}</text
              >
            </view>
            <view class="receipt-grid">
              <view
                v-for="(receipt, index) in invSheet.receiptMediaIds"
                :key="receipt.assetId"
                class="receipt-item"
              >
                <image
                  class="receipt-image"
                  :src="srcOf(receipt.url)"
                  mode="aspectFill"
                  @error="onMediaError(receipt.url)"
                />
                <text class="receipt-remove" @click="removeReceiptImage(index)">×</text>
              </view>
              <view
                v-if="invSheet.receiptMediaIds.length < RECEIPT_LIMIT"
                class="receipt-add"
                @click="chooseReceiptImages"
              >
                <text class="receipt-add-plus">＋</text>
                <text class="receipt-add-text">{{
                  invSheet.uploadingReceipt ? '上传中…' : '添加'
                }}</text>
              </view>
            </view>
          </view>

          <!-- 预计成交 -->
          <view class="sheet-field">
            <view class="sheet-field-head">
              <text class="sheet-field-label">预计成交</text>
              <text class="sheet-field-tip">(选填)</text>
            </view>
            <u-input
              v-model="invSheet.expectedDealAmount"
              type="digit"
              placeholder="不填默认为 0"
              :border="false"
              placeholder-style="color:#9e9a96;"
              :custom-style="{
                height: '68rpx',
                background: '#faf8f5',
                borderRadius: '10rpx',
                padding: '0 20rpx',
              }"
            />
          </view>

          <!-- 收货地址 -->
          <view class="sheet-field">
            <view class="sheet-field-head">
              <text class="sheet-field-label">收货地址</text>
              <text class="sheet-field-tip">(选填)</text>
            </view>
            <view class="clear-row">
              <u-input
                v-model="invSheet.deliveryAddress"
                placeholder="请输入收货地址"
                :border="false"
                placeholder-style="color:#9e9a96;"
                :custom-style="{
                  height: '68rpx',
                  background: '#faf8f5',
                  borderRadius: '10rpx',
                  padding: '0 20rpx',
                }"
              />
              <text
                v-if="invSheet.deliveryAddress"
                class="clear-btn"
                @click="clearField('deliveryAddress')"
                >一键清除</text
              >
            </view>
          </view>

          <!-- 锁单备注 -->
          <view class="sheet-field">
            <view class="sheet-field-head">
              <text class="sheet-field-label">锁单备注</text>
              <text class="sheet-field-tip">(选填)</text>
            </view>
            <view class="clear-row">
              <u-input
                v-model="invSheet.reason"
                placeholder="请输入锁单备注"
                :border="false"
                placeholder-style="color:#9e9a96;"
                :custom-style="{
                  height: '68rpx',
                  background: '#faf8f5',
                  borderRadius: '10rpx',
                  padding: '0 20rpx',
                }"
              />
              <text v-if="invSheet.reason" class="clear-btn" @click="clearField('reason')"
                >一键清除</text
              >
            </view>
          </view>
        </view>
        <view class="sheet-foot">
          <button
            class="sheet-btn sheet-btn--ghost"
            :disabled="invSheet.busy"
            @click="invSheet.show = false"
          >
            取消
          </button>
          <button
            class="sheet-btn sheet-btn--primary"
            :loading="invSheet.busy"
            :disabled="invSheet.busy"
            @click="submitInventorySheet"
          >
            确定
          </button>
        </view>
      </view>
    </view>

    <!-- 销售人员选择（复用员工选择弹窗） -->
    <EmployeePicker
      v-model="invSheet.showEmployeePicker"
      title="销售人员"
      :selected-id="invSheet.salesperson?.id ?? ''"
      @confirm="onEmployeeConfirm"
    />
  </view>
</template>

<style scoped lang="scss">
@import '../../styles/tokens.scss';
.page {
  min-height: 100vh;
  box-sizing: border-box;
  padding: 24rpx 32rpx 48rpx;
  color: var(--theme-text);
  background: var(--theme-bg);
}
.page--footer {
  padding-bottom: 240rpx;
}

/* ===== 图片九宫格 ===== */
.gallery {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8rpx;
  padding: 8rpx;
  border: 1rpx solid var(--theme-border);
  border-radius: $radius-card;
  background: var(--theme-surface);
}
.gallery--single {
  display: block;
  padding: 0;
}
.gallery--empty {
  display: flex;
  height: 360rpx;
  align-items: center;
  justify-content: center;
  flex-direction: column;
}
.gallery-item {
  position: relative;
  width: 100%;
  aspect-ratio: 1 / 1;
  overflow: hidden;
  border-radius: 8rpx;
  background: var(--theme-bg);
}
.gallery--single .gallery-item {
  width: 100%;
  aspect-ratio: 1 / 1;
}
.gallery-image {
  width: 100%;
  height: 100%;
}
.detail-video-card {
  margin-top: 16rpx;
}
.detail-video {
  width: 100%;
  height: 360rpx;
  border-radius: 12rpx;
  background: #000;
}
.detail-video + .detail-video {
  margin-top: 16rpx;
}
.empty-monogram {
  color: var(--theme-accent);
  font-family: $font-display;
  font-size: 96rpx;
}
.empty-caption {
  margin-top: 12rpx;
  color: var(--theme-text-muted);
  font-size: 24rpx;
}

/* ===== 卡片 ===== */
.card {
  margin-top: 24rpx;
  padding: 32rpx 28rpx;
  border: 1rpx solid var(--theme-border);
  border-radius: $radius-card;
  background: var(--theme-surface);
}
.card-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 20rpx;
}
.card-title {
  color: var(--theme-text);
  font-family: $font-display;
  font-size: 32rpx;
  font-weight: 700;
}
.card-meta {
  color: var(--theme-text-muted);
  font-size: 22rpx;
}

/* ===== 商品信息 ===== */
.info-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}
.status {
  padding: 6rpx 20rpx;
  border-radius: 999rpx;
  font-size: 22rpx;
  font-weight: 600;
}
.status--active {
  color: $success-text;
  background: $success-bg;
}
.status--archived,
.status--draft {
  color: $text-secondary;
  background: $bg-muted;
}
.status--sold {
  color: $success-text;
  background: $success-bg;
}
.code {
  color: var(--theme-text-muted);
  font-family: $font-mono;
  font-size: 22rpx;
}
.name {
  display: block;
  margin-top: 16rpx;
  color: var(--theme-text);
  font-family: $font-display;
  font-size: 38rpx;
  font-weight: 700;
  line-height: 1.4;
}
.metric-row {
  display: flex;
  gap: 32rpx;
  margin-top: 28rpx;
}
.metric {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 8rpx;
}
.metric-label {
  color: var(--theme-text-secondary);
  font-size: 22rpx;
}
.metric-value {
  color: var(--theme-text);
  font-family: $font-mono;
  font-size: 34rpx;
  font-weight: 700;
}
.metric-value--accent {
  color: var(--theme-accent);
}
.version {
  display: block;
  margin-top: 20rpx;
  color: var(--theme-text-muted);
  font-family: $font-mono;
  font-size: 20rpx;
}

/* ===== 经营操作 ===== */
/* ===== 属性 ===== */
.attr-row {
  display: flex;
  align-items: flex-start;
  gap: 24rpx;
  padding: 14rpx 0;
  border-top: 1rpx solid var(--theme-border-soft);
}
.attr-label {
  width: 168rpx;
  flex-shrink: 0;
  color: var(--theme-text-secondary);
  font-size: 26rpx;
}
.attr-value {
  flex: 1;
  color: var(--theme-text);
  font-size: 26rpx;
  line-height: 1.6;
}

/* ===== 规格 ===== */
.sku {
  padding: 20rpx 0;
  border-top: 1rpx solid var(--theme-border-soft);
}
.sku-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16rpx;
}
.sku-spec {
  flex: 1;
  color: var(--theme-text);
  font-size: 26rpx;
  font-weight: 600;
}
.sku-price {
  color: var(--theme-accent);
  font-family: $font-mono;
  font-size: 28rpx;
  font-weight: 700;
}
.sku-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  margin-top: 10rpx;
}
.sku-code {
  color: var(--theme-text-muted);
  font-family: $font-mono;
  font-size: 22rpx;
}
.sku-stock {
  color: var(--theme-text-secondary);
  font-family: $font-mono;
  font-size: 22rpx;
}
.sku-cost {
  display: block;
  margin-top: 6rpx;
  color: var(--theme-text-muted);
  font-family: $font-mono;
  font-size: 22rpx;
}

/* ===== 说明 ===== */
.description {
  color: var(--theme-text-secondary);
  font-size: 26rpx;
  line-height: 1.75;
}

/* ===== 履历 ===== */
.event {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 16rpx;
  padding: 14rpx 0;
  border-top: 1rpx solid var(--theme-border-soft);
}
.event-type {
  color: var(--theme-text);
  font-size: 26rpx;
  font-weight: 600;
}
.event-time {
  color: var(--theme-text-muted);
  font-family: $font-mono;
  font-size: 22rpx;
}
.event-reason {
  width: 100%;
  color: var(--theme-text-secondary);
  font-size: 22rpx;
}

/* ===== 底部操作区 ===== */
.footer {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  display: flex;
  align-items: stretch;
  gap: 16rpx;
  padding: 20rpx 32rpx calc(20rpx + env(safe-area-inset-bottom));
  border-top: 1rpx solid var(--theme-border-soft);
  background: var(--theme-surface);
  box-shadow: 0 -12rpx 32rpx rgba(15, 23, 42, 0.06);
}
.footer--note {
  display: flex;
  align-items: center;
  justify-content: center;
}
.footer-note-text {
  color: var(--theme-text-secondary);
  font-size: 24rpx;
}
.btn {
  flex: 1;
  min-width: 0;
  margin: 0;
  border-radius: 999rpx;
  font-size: 26rpx;
  font-weight: 600;
  line-height: 80rpx;
}
.btn--order {
  flex: 1.7;
  font-size: 30rpx;
  line-height: 80rpx;
}
.btn::after {
  border: 0;
}
.btn--primary {
  border: 0;
  color: #ffffff;
  background: var(--theme-accent);
}
.btn--secondary {
  border: 1rpx solid var(--theme-border);
  color: var(--theme-text);
  background: var(--theme-surface);
}
.btn--danger {
  border: 1rpx solid var(--theme-danger);
  color: var(--theme-danger);
  background: var(--theme-surface);
}

/* ===== 锁单/解锁弹层 ===== */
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
.restock-sheet {
  display: flex;
  max-height: 82vh;
  flex-direction: column;
  background: var(--theme-surface);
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
.sheet-hint {
  margin: 0 32rpx 8rpx;
  color: var(--theme-text-secondary);
  font-size: 24rpx;
  line-height: 1.6;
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
</style>
