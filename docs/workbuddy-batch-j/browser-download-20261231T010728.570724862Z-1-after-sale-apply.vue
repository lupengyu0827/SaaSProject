<template>
  <view class="page">
    <!-- ===================== 加载态 ===================== -->
    <view v-if="loading" class="state">
      <view class="spinner"></view>
      <text class="state__text">正在加载订单商品…</text>
    </view>

    <!-- ===================== 错误态（含重试） ===================== -->
    <view v-else-if="errorMsg" class="state">
      <svg class="icon icon--large" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 8v4" />
        <path d="M12 16h.01" />
      </svg>
      <text class="state__text">{{ errorMsg }}</text>
      <view class="state__btn" hover-class="is-hover" @click="init">重新加载</view>
    </view>

    <!-- ===================== 空态 ===================== -->
    <view v-else-if="goodsList.length === 0" class="state">
      <svg class="icon icon--large" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M21 8l-9-5-9 5v8l9 5 9-5V8z" />
        <path d="M3.3 8.5L12 13l8.7-4.5" />
        <path d="M12 13v9" />
      </svg>
      <text class="state__text">当前订单没有可申请售后的商品</text>
      <view class="state__btn" hover-class="is-hover" @click="onBackOrder">返回订单列表</view>
    </view>

    <!-- ===================== 表单主体 ===================== -->
    <template v-else>
      <scroll-view scroll-y class="form">
        <!-- 1. 选择订单商品 -->
        <view class="section">
          <view class="section__title">选择商品</view>
          <view
            v-for="goods in goodsList"
            :key="goods.skuId"
            class="goods-item"
            :class="{ 'is-selected': form.skuId === goods.skuId }"
            hover-class="is-hover"
            @click="form.skuId = goods.skuId"
          >
            <!-- TODO: 商品图占位，替换为 <image :src="goods.image" mode="aspectFill" /> -->
            <view class="goods-item__thumb">
              <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <circle cx="8.5" cy="8.5" r="1.5" />
                <path d="M21 15l-5-5L5 21" />
              </svg>
            </view>
            <view class="goods-item__info">
              <text class="goods-item__name">{{ goods.name }}</text>
              <text class="goods-item__spec">{{ goods.spec }}</text>
              <view class="goods-item__row">
                <text class="goods-item__price">¥{{ goods.price.toFixed(2) }}</text>
                <text class="goods-item__qty">x{{ goods.quantity }}</text>
              </view>
            </view>
            <view class="goods-item__check" :class="{ 'is-checked': form.skuId === goods.skuId }">
              <svg v-if="form.skuId === goods.skuId" class="icon icon--check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M5 13l4 4L19 7" />
              </svg>
            </view>
          </view>
        </view>

        <!-- 2. 售后类型 -->
        <view class="section">
          <view class="section__title">售后类型</view>
          <view class="type-grid">
            <view
              v-for="t in afterSaleTypeOptions"
              :key="t.value"
              class="type-card"
              :class="{ 'is-selected': form.type === t.value }"
              hover-class="is-hover"
              @click="form.type = t.value"
            >
              <svg class="icon icon--type" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                <path v-if="t.value === AfterSaleType.RETURN_REFUND" d="M9 14l-4-4 4-4" />
                <path v-if="t.value === AfterSaleType.RETURN_REFUND" d="M5 10h11a4 4 0 0 1 0 8h-1" />
                <path v-if="t.value === AfterSaleType.REFUND_ONLY" d="M12 2v20" />
                <path v-if="t.value === AfterSaleType.REFUND_ONLY" d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
                <path v-if="t.value === AfterSaleType.EXCHANGE" d="M17 1l4 4-4 4" />
                <path v-if="t.value === AfterSaleType.EXCHANGE" d="M3 11V9a4 4 0 0 1 4-4h14" />
                <path v-if="t.value === AfterSaleType.EXCHANGE" d="M7 23l-4-4 4-4" />
                <path v-if="t.value === AfterSaleType.EXCHANGE" d="M21 13v2a4 4 0 0 1-4 4H3" />
              </svg>
              <text class="type-card__label">{{ t.label }}</text>
              <text class="type-card__desc">{{ t.desc }}</text>
            </view>
          </view>
        </view>

        <!-- 3. 申请原因 -->
        <view class="section">
          <view class="section__title">申请原因</view>
          <view class="reason-tags">
            <text
              v-for="reason in reasonOptions"
              :key="reason"
              class="reason-tag"
              :class="{ 'is-selected': form.reason === reason }"
              hover-class="is-hover"
              @click="form.reason = reason"
            >{{ reason }}</text>
          </view>
          <textarea
            v-model="form.description"
            class="textarea"
            :maxlength="200"
            placeholder="请补充说明具体情况（选填，200字以内）"
            placeholder-class="textarea__placeholder"
          />
          <text class="textarea__count">{{ form.description.length }}/200</text>
        </view>

        <!-- 4. 上传凭证 -->
        <view class="section">
          <view class="section__title">
            上传凭证
            <text class="section__hint">最多 {{ MAX_VOUCHERS }} 张</text>
          </view>
          <view class="voucher-grid">
            <view v-for="(url, index) in form.vouchers" :key="url" class="voucher-item">
              <!-- TODO: 预览占位。替换为 <image :src="url" mode="aspectFill" class="voucher-item__img" /> -->
              <view class="voucher-item__img">
                <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                  <rect x="3" y="3" width="18" height="18" rx="2" />
                  <circle cx="8.5" cy="8.5" r="1.5" />
                  <path d="M21 15l-5-5L5 21" />
                </svg>
              </view>
              <view class="voucher-item__del" hover-class="is-hover" @click="removeVoucher(index)">
                <svg class="icon icon--del" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                  <path d="M18 6L6 18" />
                  <path d="M6 6l12 12" />
                </svg>
              </view>
            </view>
            <!-- 上传入口 -->
            <view v-if="form.vouchers.length < MAX_VOUCHERS" class="voucher-item voucher-item--add" hover-class="is-hover" @click="chooseVoucher">
              <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">
                <path d="M12 5v14" />
                <path d="M5 12h14" />
              </svg>
              <text class="voucher-item--add__text">上传图片</text>
            </view>
          </view>
        </view>

        <view class="safe-area"></view>
      </scroll-view>

      <!-- 提交栏 -->
      <view class="footer">
        <view class="footer__tip">提交后客服将在 24 小时内审核</view>
        <view class="footer__btn" hover-class="is-hover" @click="onSubmit">提交申请</view>
      </view>
    </template>
  </view>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue'

/* =====================================================================
 * TODO: 接口对接说明（当前全部为 mock 数据，请勿直接上线）
 *
 * 1) 可申请售后的订单商品
 *    GET /api/v1/orders/{orderId}/after-sale/goods
 *    响应：{ list: Array<{
 *      skuId: string; name: string; spec: string; image: string
 *      price: number; quantity: number
 *    }> }
 *
 * 2) 上传凭证图片
 *    POST /api/v1/upload  (multipart/form-data, field: file)
 *    响应：{ url: string }  // 上传后的可访问地址，提交时携带 url 列表
 *
 * 3) 提交售后申请
 *    POST /api/v1/after-sale/apply
 *    请求：{
 *      orderId: string; skuId: string
 *      type: 'RETURN_REFUND' | 'REFUND_ONLY' | 'EXCHANGE'
 *      reason: string; description: string; vouchers: string[]
 *    }
 *    响应：{ afterSaleId: string }
 *    成功后：uni.redirectTo 到售后进度页 /pages/after-sale/progress?id={afterSaleId}
 * ===================================================================== */

/* ---------------- 售后类型枚举（状态机定义见 after-sale-progress.vue，两处保持一致） ---------------- */
enum AfterSaleType {
  RETURN_REFUND = 'RETURN_REFUND', // 退货退款
  REFUND_ONLY = 'REFUND_ONLY', // 仅退款
  EXCHANGE = 'EXCHANGE', // 换货
}

interface OrderGoods {
  skuId: string
  name: string
  spec: string
  image: string
  price: number
  quantity: number
}

interface ApplyForm {
  skuId: string
  type: AfterSaleType | ''
  reason: string
  description: string
  vouchers: string[]
}

const MAX_VOUCHERS = 6

const afterSaleTypeOptions: Array<{ value: AfterSaleType; label: string; desc: string }> = [
  { value: AfterSaleType.RETURN_REFUND, label: '退货退款', desc: '退回商品并退款' },
  { value: AfterSaleType.REFUND_ONLY, label: '仅退款', desc: '无需退回商品' },
  { value: AfterSaleType.EXCHANGE, label: '换货', desc: '更换同款/同价商品' },
]

const reasonOptions = [
  '商品质量问题',
  '商品与描述不符',
  '少发/漏发商品',
  '收到商品破损',
  '不喜欢/不想要了',
  '其他原因',
]

/* ---------------- mock 数据 ---------------- */
const mockGoodsList: OrderGoods[] = [
  { skuId: 'SKU-1001', name: '轻奢真皮手提包 焦糖色', spec: '中号 / 焦糖色', image: '', price: 1299.0, quantity: 1 },
  { skuId: 'SKU-1002', name: '桑蚕丝方巾 90cm', spec: '香槟金', image: '', price: 269.0, quantity: 2 },
  { skuId: 'SKU-1003', name: '极简珍珠耳钉', spec: '8-8.5mm / 银针', image: '', price: 459.0, quantity: 1 },
]

function mockFetch<T>(data: T, fail = false, delay = 600): Promise<T> {
  return new Promise((resolve, reject) => {
    setTimeout(() => (fail ? reject(new Error('网络异常，请稍后重试')) : resolve(data)), delay)
  })
}

/* ---------------- 页面状态 ---------------- */
const loading = ref(true)
const errorMsg = ref('')
const goodsList = ref<OrderGoods[]>([])

const form = reactive<ApplyForm>({
  skuId: '',
  type: '',
  reason: '',
  description: '',
  vouchers: [],
})

async function fetchGoods() {
  loading.value = true
  errorMsg.value = ''
  try {
    // TODO: 替换为 GET /api/v1/orders/{orderId}/after-sale/goods
    const res = await mockFetch({ list: mockGoodsList })
    goodsList.value = res.list
  } catch (e) {
    errorMsg.value = e instanceof Error ? e.message : '加载失败'
  } finally {
    loading.value = false
  }
}

function init() {
  fetchGoods()
}

/* ---------------- 凭证上传 ---------------- */
function chooseVoucher() {
  // TODO: 选择后调用 POST /api/v1/upload 换取可访问 url，再 push 到 form.vouchers
  uni.chooseImage({
    count: MAX_VOUCHERS - form.vouchers.length,
    sizeType: ['compressed'],
    success: (res) => {
      const paths = res.tempFilePaths as string[]
      // mock：直接使用本地临时路径占位
      form.vouchers.push(...paths.map((_, i) => `mock://voucher/${Date.now()}-${i}`))
      uni.showToast({ title: `已选择 ${paths.length} 张（占位）`, icon: 'none' })
    },
    fail: () => {
      // 用户取消选择，无需提示
    },
  })
}

function removeVoucher(index: number) {
  form.vouchers.splice(index, 1)
}

/* ---------------- 校验与提交 ---------------- */
function validate(): string {
  if (!form.skuId) return '请选择需要售后的商品'
  if (!form.type) return '请选择售后类型'
  if (!form.reason) return '请选择申请原因'
  if (form.reason === '其他原因' && !form.description.trim()) return '请填写具体原因说明'
  return ''
}

const submitting = ref(false)

async function onSubmit() {
  const msg = validate()
  if (msg) {
    uni.showToast({ title: msg, icon: 'none' })
    return
  }
  if (submitting.value) return
  submitting.value = true
  uni.showLoading({ title: '提交中…', mask: true })
  try {
    // TODO: 替换为 POST /api/v1/after-sale/apply，参数见文件头注释
    const res = await mockFetch({ afterSaleId: `AS${Date.now()}` })
    uni.hideLoading()
    uni.showToast({ title: '提交成功', icon: 'success' })
    // TODO: uni.redirectTo({ url: `/pages/after-sale/progress?id=${res.afterSaleId}` })
    console.log('TODO: 跳转售后进度页', res.afterSaleId)
  } catch {
    uni.hideLoading()
    uni.showToast({ title: '提交失败，请重试', icon: 'none' })
  } finally {
    submitting.value = false
  }
}

function onBackOrder() {
  // TODO: uni.navigateBack() 或跳转订单列表页
  uni.navigateBack({ fail: () => console.log('TODO: 跳转订单列表页') })
}

init()
</script>

<style scoped>
/* ===================== CSS 变量统一管理 ===================== */
.page {
  --color-bg: #ffffff;
  --color-card: #ffffff;
  --color-gold: #c9a35c;
  --color-gold-light: #f7efe0;
  --color-text: #1f1f1f;
  --color-text-secondary: #8c8c8c;
  --color-text-placeholder: #bfbfbf;
  --color-border: #f0ebe1;
  --color-bg-subtle: #faf9f7;
  --spacing-xs: 8rpx;
  --spacing-sm: 16rpx;
  --spacing-md: 24rpx;
  --spacing-lg: 32rpx;
  --spacing-xl: 48rpx;
  --radius-sm: 8rpx;
  --radius-md: 16rpx;
  --radius-lg: 24rpx;
  --font-size-xs: 22rpx;
  --font-size-sm: 24rpx;
  --font-size-md: 28rpx;
  --font-size-lg: 32rpx;

  min-height: 100vh;
  background: var(--color-bg);
  display: flex;
  flex-direction: column;
}

.icon { width: 32rpx; height: 32rpx; flex-shrink: 0; }
.icon--large { width: 96rpx; height: 96rpx; color: var(--color-text-placeholder); margin-bottom: var(--spacing-md); }
.icon--check { width: 24rpx; height: 24rpx; color: #ffffff; }
.icon--del { width: 20rpx; height: 20rpx; color: #ffffff; }
.icon--type { width: 44rpx; height: 44rpx; }

/* ===================== 表单区 ===================== */
.form { flex: 1; padding: var(--spacing-md); box-sizing: border-box; }
.safe-area { height: 160rpx; }

.section {
  background: var(--color-card);
  border: 1rpx solid var(--color-border);
  border-radius: var(--radius-lg);
  padding: var(--spacing-lg);
  margin-bottom: var(--spacing-md);
}
.section__title {
  font-size: var(--font-size-lg);
  font-weight: 600;
  color: var(--color-text);
  margin-bottom: var(--spacing-md);
  display: flex;
  align-items: baseline;
  gap: var(--spacing-sm);
}
.section__hint { font-size: var(--font-size-xs); font-weight: 400; color: var(--color-text-placeholder); }

/* ---- 商品选择 ---- */
.goods-item {
  display: flex;
  align-items: center;
  gap: var(--spacing-md);
  padding: var(--spacing-md);
  border: 1rpx solid var(--color-border);
  border-radius: var(--radius-md);
  margin-bottom: var(--spacing-sm);
  transition: border-color 0.2s;
}
.goods-item.is-selected { border-color: var(--color-gold); background: var(--color-gold-light); }
.goods-item__thumb {
  width: 96rpx;
  height: 96rpx;
  border-radius: var(--radius-sm);
  background: var(--color-bg-subtle);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--color-text-placeholder);
  flex-shrink: 0;
}
.goods-item__info { flex: 1; min-width: 0; }
.goods-item__name {
  font-size: var(--font-size-md);
  color: var(--color-text);
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.goods-item__spec { font-size: var(--font-size-xs); color: var(--color-text-secondary); display: block; margin-top: var(--spacing-xs); }
.goods-item__row { display: flex; justify-content: space-between; align-items: baseline; margin-top: var(--spacing-xs); }
.goods-item__price { font-size: var(--font-size-md); font-weight: 600; color: var(--color-gold); }
.goods-item__qty { font-size: var(--font-size-xs); color: var(--color-text-placeholder); }
.goods-item__check {
  width: 40rpx;
  height: 40rpx;
  border-radius: 50%;
  border: 2rpx solid var(--color-border);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.goods-item__check.is-checked { background: var(--color-gold); border-color: var(--color-gold); }

/* ---- 售后类型 ---- */
.type-grid { display: flex; gap: var(--spacing-sm); }
.type-card {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--spacing-xs);
  padding: var(--spacing-md) var(--spacing-xs);
  border: 1rpx solid var(--color-border);
  border-radius: var(--radius-md);
  color: var(--color-text-secondary);
  transition: border-color 0.2s;
}
.type-card.is-selected { border-color: var(--color-gold); background: var(--color-gold-light); color: var(--color-gold); }
.type-card__label { font-size: var(--font-size-sm); font-weight: 600; color: var(--color-text); }
.type-card.is-selected .type-card__label { color: var(--color-gold); }
.type-card__desc { font-size: var(--font-size-xs); color: var(--color-text-placeholder); text-align: center; }

/* ---- 申请原因 ---- */
.reason-tags { display: flex; flex-wrap: wrap; gap: var(--spacing-sm); margin-bottom: var(--spacing-md); }
.reason-tag {
  font-size: var(--font-size-sm);
  color: var(--color-text-secondary);
  padding: var(--spacing-xs) var(--spacing-md);
  border: 1rpx solid var(--color-border);
  border-radius: 999rpx;
}
.reason-tag.is-selected { color: var(--color-gold); border-color: var(--color-gold); background: var(--color-gold-light); }
.textarea {
  width: 100%;
  height: 180rpx;
  box-sizing: border-box;
  background: var(--color-bg-subtle);
  border-radius: var(--radius-md);
  padding: var(--spacing-md);
  font-size: var(--font-size-sm);
  color: var(--color-text);
}
.textarea__placeholder { color: var(--color-text-placeholder); }
.textarea__count {
  display: block;
  text-align: right;
  font-size: var(--font-size-xs);
  color: var(--color-text-placeholder);
  margin-top: var(--spacing-xs);
}

/* ---- 凭证上传 ---- */
.voucher-grid { display: flex; flex-wrap: wrap; gap: var(--spacing-sm); }
.voucher-item {
  position: relative;
  width: 160rpx;
  height: 160rpx;
  border-radius: var(--radius-md);
  overflow: visible;
}
.voucher-item__img {
  width: 100%;
  height: 100%;
  border-radius: var(--radius-md);
  background: var(--color-bg-subtle);
  border: 1rpx solid var(--color-border);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--color-text-placeholder);
}
.voucher-item__del {
  position: absolute;
  top: -12rpx;
  right: -12rpx;
  width: 36rpx;
  height: 36rpx;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.6);
  display: flex;
  align-items: center;
  justify-content: center;
}
.voucher-item--add {
  border: 2rpx dashed var(--color-border);
  border-radius: var(--radius-md);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--spacing-xs);
  color: var(--color-text-placeholder);
}
.voucher-item--add__text { font-size: var(--font-size-xs); }

/* ---- 底部提交栏 ---- */
.footer {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  background: var(--color-bg);
  border-top: 1rpx solid var(--color-border);
  padding: var(--spacing-md) var(--spacing-md) calc(var(--spacing-md) + env(safe-area-inset-bottom));
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--spacing-md);
}
.footer__tip { font-size: var(--font-size-xs); color: var(--color-text-placeholder); flex: 1; }
.footer__btn {
  background: var(--color-gold);
  color: #ffffff;
  font-size: var(--font-size-md);
  font-weight: 600;
  padding: var(--spacing-sm) var(--spacing-xl);
  border-radius: 999rpx;
  flex-shrink: 0;
}

/* ===================== 状态（加载/错误/空） ===================== */
.state {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: var(--spacing-xl);
}
.state__text { font-size: var(--font-size-sm); color: var(--color-text-secondary); }
.state__btn {
  margin-top: var(--spacing-lg);
  padding: var(--spacing-sm) var(--spacing-xl);
  font-size: var(--font-size-sm);
  color: var(--color-gold);
  border: 1rpx solid var(--color-gold);
  border-radius: 999rpx;
}
.spinner {
  width: 48rpx;
  height: 48rpx;
  border: 3rpx solid var(--color-border);
  border-top-color: var(--color-gold);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
  margin-bottom: var(--spacing-md);
}
@keyframes spin { to { transform: rotate(360deg); } }

.is-hover { opacity: 0.6; }
</style>
