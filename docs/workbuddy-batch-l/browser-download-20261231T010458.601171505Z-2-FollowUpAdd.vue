<template>
  <view class="page">
    <!-- 加载状态（获取客户基础信息） -->
    <view v-if="status === 'loading'" class="state-block">
      <view class="skeleton-card">
        <view class="skeleton-line skeleton-line--title" />
        <view class="skeleton-line" />
        <view class="skeleton-line skeleton-line--short" />
      </view>
    </view>

    <!-- 错误状态 -->
    <view v-else-if="status === 'error'" class="state-block state-block--center">
      <svg class="state-icon" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="24" cy="24" r="18" />
        <line x1="24" y1="14" x2="24" y2="26" />
        <line x1="24" y1="32" x2="24.01" y2="32" />
      </svg>
      <text class="state-text">页面加载失败，请重试</text>
      <button class="btn btn--outline" @tap="initPage">重新加载</button>
    </view>

    <scroll-view v-else scroll-y class="form-scroll">
      <!-- 目标客户 -->
      <view class="card customer-banner">
        <view class="avatar">{{ customerName.charAt(0) || '客' }}</view>
        <view class="banner-info">
          <text class="banner-name">{{ customerName || '未知客户' }}</text>
          <text class="banner-hint">本次跟进将记录在该客户名下</text>
        </view>
      </view>

      <!-- 跟进方式 -->
      <view class="card">
        <text class="field-label">跟进方式<text class="field-required">*</text></text>
        <view class="method-grid">
          <view
            v-for="method in followMethods"
            :key="method.value"
            class="method-item"
            :class="{ 'method-item--active': form.type === method.value }"
            @tap="form.type = method.value"
          >
            <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" v-html="method.icon"></svg>
            <text class="method-text">{{ method.label }}</text>
          </view>
        </view>
      </view>

      <!-- 跟进内容 -->
      <view class="card">
        <text class="field-label">跟进内容<text class="field-required">*</text></text>
        <textarea
          v-model="form.content"
          class="content-textarea"
          placeholder="记录沟通要点、客户需求、承诺事项等"
          placeholder-class="input-placeholder"
          :maxlength="500"
          auto-height
        />
        <text class="word-count">{{ form.content.length }}/500</text>
      </view>

      <!-- 下次跟进时间 -->
      <view class="card">
        <text class="field-label">下次跟进时间</text>
        <picker mode="date" :value="form.nextDate" :start="today" @change="onDateChange">
          <view class="picker-row">
            <text :class="form.nextDate ? 'picker-value' : 'picker-placeholder'">
              {{ form.nextDate || '选择日期（可选）' }}
            </text>
            <svg class="icon icon--muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
              <rect x="3" y="4" width="18" height="18" rx="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
          </view>
        </picker>
        <picker v-if="form.nextDate" mode="time" :value="form.nextTime" @change="onTimeChange">
          <view class="picker-row">
            <text :class="form.nextTime ? 'picker-value' : 'picker-placeholder'">
              {{ form.nextTime || '选择时间（可选）' }}
            </text>
            <svg class="icon icon--muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
          </view>
        </picker>
        <text class="field-tip">设置后将在到期时提醒您跟进</text>
      </view>

      <view class="bottom-space" />
    </scroll-view>

    <!-- 底部保存按钮 -->
    <view v-if="status === 'success'" class="footer-bar">
      <button class="btn btn--primary btn--block" :disabled="saving" @tap="onSave">
        <svg v-if="!saving" class="icon icon--btn" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="20 6 9 17 4 12" />
        </svg>
        {{ saving ? '保存中…' : '保存跟进记录' }}
      </button>
    </view>
  </view>
</template>

<script setup lang="ts">
import { onLoad } from '@dcloudio/uni-app'
import { computed, reactive, ref } from 'vue'

interface FollowForm {
  type: string
  content: string
  nextDate: string
  nextTime: string
}

type LoadStatus = 'loading' | 'success' | 'error'

const customerId = ref('')
const customerName = ref('')
const status = ref<LoadStatus>('loading')
const saving = ref(false)

const form = reactive<FollowForm>({
  type: '',
  content: '',
  nextDate: '',
  nextTime: ''
})

// 跟进方式选项，图标为线型 SVG（innerHTML 注入 path）
// TODO: 真实接口对接后，跟进方式字典可从 GET /api/merchant/dict/follow-types 获取
const followMethods = [
  { value: 'phone', label: '电话', icon: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>' },
  { value: 'wechat', label: '微信', icon: '<path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>' },
  { value: 'visit', label: '到店', icon: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>' },
  { value: 'other', label: '其他', icon: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>' }
]

const today = computed(() => {
  const d = new Date()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
})

onLoad((options) => {
  customerId.value = (options?.customerId as string) || ''
  customerName.value = decodeURIComponent((options?.customerName as string) || '')
  initPage()
})

function initPage() {
  status.value = 'loading'
  // TODO: 真实接口对接 —— 如需校验客户有效性，可请求 GET /api/merchant/customers/:id
  setTimeout(() => {
    status.value = 'success'
  }, 300)
}

function onDateChange(e: { detail: { value: string } }) {
  form.nextDate = e.detail.value
}

function onTimeChange(e: { detail: { value: string } }) {
  form.nextTime = e.detail.value
}

function validate(): string | null {
  if (!form.type) return '请选择跟进方式'
  if (!form.content.trim()) return '请填写跟进内容'
  return null
}

function onSave() {
  const errMsg = validate()
  if (errMsg) {
    uni.showToast({ title: errMsg, icon: 'none' })
    return
  }
  if (saving.value) return
  saving.value = true

  const payload = {
    customerId: customerId.value,
    type: form.type,
    content: form.content.trim(),
    nextAt: form.nextDate ? `${form.nextDate} ${form.nextTime || '09:00'}` : ''
  }

  // TODO: 真实接口对接 —— POST /api/merchant/customers/:id/follow-ups，body 为 payload
  // mock 保存：模拟网络耗时后成功
  setTimeout(() => {
    saving.value = false
    uni.showToast({ title: '跟进记录已保存', icon: 'success' })
    // 延迟返回，保证 Toast 可见，并通知上一页刷新
    setTimeout(() => {
      // TODO: 对接后可改用事件总线或 getOpenerEventChannel 通知详情页刷新跟进列表
      uni.navigateBack()
    }, 800)
  }, 600)
}
</script>

<style scoped>
/* ===== 商家端主题变量（奶油白 / 墨色 / 金色） ===== */
.page {
  --color-cream: #faf6ee;
  --color-cream-deep: #f3ecdd;
  --color-ink: #2b2620;
  --color-ink-60: rgba(43, 38, 32, 0.6);
  --color-ink-40: rgba(43, 38, 32, 0.4);
  --color-gold: #b8860b;
  --color-gold-soft: #e8d9b8;
  --color-gold-bg: #f7efdd;
  --color-danger: #b23c2e;
  --color-border: rgba(43, 38, 32, 0.1);
  --radius-card: 16rpx;
  --radius-chip: 999rpx;

  min-height: 100vh;
  background-color: var(--color-cream);
  display: flex;
  flex-direction: column;
  color: var(--color-ink);
}

.icon {
  width: 32rpx;
  height: 32rpx;
  flex-shrink: 0;
}
.icon--muted {
  color: var(--color-ink-40);
}
.icon--btn {
  width: 30rpx;
  height: 30rpx;
}

.form-scroll {
  flex: 1;
  padding: 24rpx;
  box-sizing: border-box;
}

.card {
  background: #ffffff;
  border: 1rpx solid var(--color-border);
  border-radius: var(--radius-card);
  padding: 24rpx;
  margin-bottom: 20rpx;
}

/* ===== 客户横幅 ===== */
.customer-banner {
  display: flex;
  align-items: center;
  gap: 20rpx;
  background: var(--color-gold-bg);
  border-color: var(--color-gold-soft);
}
.avatar {
  width: 80rpx;
  height: 80rpx;
  border-radius: 50%;
  background: #ffffff;
  border: 1rpx solid var(--color-gold-soft);
  color: var(--color-gold);
  font-size: 34rpx;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.banner-info {
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}
.banner-name {
  font-size: 30rpx;
  font-weight: 600;
}
.banner-hint {
  font-size: 22rpx;
  color: var(--color-ink-60);
}

/* ===== 表单字段 ===== */
.field-label {
  display: block;
  font-size: 26rpx;
  font-weight: 600;
  margin-bottom: 20rpx;
}
.field-required {
  color: var(--color-danger);
  margin-left: 4rpx;
}
.field-tip {
  display: block;
  font-size: 22rpx;
  color: var(--color-ink-40);
  margin-top: 16rpx;
}

/* ===== 跟进方式 ===== */
.method-grid {
  display: flex;
  gap: 16rpx;
}
.method-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10rpx;
  padding: 24rpx 0;
  border: 1rpx solid var(--color-border);
  border-radius: 12rpx;
  color: var(--color-ink-60);
}
.method-item--active {
  color: var(--color-gold);
  background: var(--color-gold-bg);
  border-color: var(--color-gold);
}
.method-text {
  font-size: 24rpx;
}

/* ===== 跟进内容 ===== */
.content-textarea {
  width: 100%;
  min-height: 200rpx;
  background: var(--color-cream);
  border: 1rpx solid var(--color-border);
  border-radius: 12rpx;
  padding: 20rpx 24rpx;
  font-size: 26rpx;
  line-height: 1.6;
  box-sizing: border-box;
}
.input-placeholder {
  color: var(--color-ink-40);
}
.word-count {
  display: block;
  text-align: right;
  font-size: 20rpx;
  color: var(--color-ink-40);
  margin-top: 10rpx;
}

/* ===== 时间选择 ===== */
.picker-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  height: 80rpx;
  background: var(--color-cream);
  border: 1rpx solid var(--color-border);
  border-radius: 12rpx;
  padding: 0 24rpx;
  margin-bottom: 16rpx;
}
.picker-value {
  font-size: 26rpx;
  color: var(--color-ink);
}
.picker-placeholder {
  font-size: 26rpx;
  color: var(--color-ink-40);
}

/* ===== 状态块 ===== */
.state-block {
  padding: 24rpx;
}
.state-block--center {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 24rpx;
  padding: 120rpx 48rpx;
}
.state-icon {
  width: 96rpx;
  height: 96rpx;
  color: var(--color-ink-40);
}
.state-text {
  font-size: 26rpx;
  color: var(--color-ink-60);
}
.btn {
  font-size: 26rpx;
  padding: 16rpx 56rpx;
  border-radius: var(--radius-chip);
}
.btn--outline {
  color: var(--color-gold);
  background: transparent;
  border: 1rpx solid var(--color-gold);
}
.btn--primary {
  color: var(--color-cream);
  background: var(--color-gold);
}
.btn--block {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12rpx;
  width: 100%;
  height: 88rpx;
  line-height: 88rpx;
  font-size: 30rpx;
  font-weight: 600;
}
.btn--block[disabled] {
  opacity: 0.6;
}

/* ===== 底部操作 ===== */
.bottom-space {
  height: 40rpx;
}
.footer-bar {
  padding: 16rpx 24rpx calc(16rpx + env(safe-area-inset-bottom));
  background: #ffffff;
  border-top: 1rpx solid var(--color-border);
}

/* ===== 骨架屏 ===== */
.skeleton-card {
  background: #ffffff;
  border: 1rpx solid var(--color-border);
  border-radius: var(--radius-card);
  padding: 24rpx;
  margin-bottom: 20rpx;
}
.skeleton-line {
  height: 28rpx;
  border-radius: 8rpx;
  background: var(--color-cream-deep);
  margin-bottom: 16rpx;
}
.skeleton-line--title {
  width: 50%;
  height: 34rpx;
}
.skeleton-line--short {
  width: 30%;
  margin-bottom: 0;
}
</style>
