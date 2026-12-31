<template>
  <view class="page">
    <!-- 加载态 -->
    <view v-if="pageState === 'loading'" class="state-wrap">
      <view class="skeleton" v-for="i in 5" :key="i">
        <view class="skeleton-line skeleton-line--w40" />
        <view class="skeleton-line skeleton-line--w90" />
      </view>
    </view>

    <!-- 错误态 -->
    <view v-else-if="pageState === 'error'" class="state-wrap state-wrap--center">
      <svg class="state-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="12" cy="12" r="9" />
        <line x1="12" y1="8" x2="12" y2="13" />
        <circle cx="12" cy="16.5" r="0.4" fill="currentColor" />
      </svg>
      <text class="state-title">加载失败</text>
      <text class="state-desc">{{ errorMessage || '网络异常，请稍后重试' }}</text>
      <button class="state-btn" @tap="loadList">重新加载</button>
    </view>

    <template v-else>
      <!-- 空态 -->
      <view v-if="list.length === 0" class="state-wrap state-wrap--center">
        <svg class="state-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 20h9" />
          <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
        </svg>
        <text class="state-title">还没有常用语</text>
        <text class="state-desc">添加常用语后，可在会话中一键发送</text>
      </view>

      <!-- 列表 -->
      <scroll-view v-else scroll-y class="list">
        <view v-for="item in list" :key="item.id" class="qr-card" @tap="openEditor(item)">
          <view class="qr-main">
            <view class="qr-head">
              <text class="qr-title">{{ item.title }}</text>
              <text class="qr-usage">使用 {{ item.usageCount }} 次</text>
            </view>
            <text class="qr-content">{{ item.content }}</text>
            <text class="qr-updated">更新于 {{ formatDate(item.updatedAt) }}</text>
          </view>
          <view class="qr-actions">
            <view class="qr-action" @tap.stop="openEditor(item)">
              <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <path d="M12 20h9" />
                <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
              </svg>
            </view>
            <view class="qr-action qr-action--danger" @tap.stop="onDelete(item)">
              <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="3 6 5 6 21 6" />
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                <line x1="10" y1="11" x2="10" y2="17" />
                <line x1="14" y1="11" x2="14" y2="17" />
              </svg>
            </view>
          </view>
        </view>
        <view class="list-bottom-safe" />
      </scroll-view>

      <!-- 底部新建按钮 -->
      <view class="footer">
        <button class="add-btn" @tap="openEditor()">
          <svg class="icon icon--white" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          <text>新建常用语</text>
        </button>
      </view>
    </template>

    <!-- 编辑弹层 -->
    <view v-if="editorVisible" class="mask" @tap="closeEditor">
      <view class="editor" @tap.stop>
        <view class="editor-header">
          <text class="editor-title">{{ editingId ? '编辑常用语' : '新建常用语' }}</text>
          <view class="editor-close" @tap="closeEditor">
            <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
              <line x1="6" y1="6" x2="18" y2="18" />
              <line x1="18" y1="6" x2="6" y2="18" />
            </svg>
          </view>
        </view>

        <view class="field">
          <text class="field-label">标题</text>
          <input
            v-model="form.title"
            class="field-input"
            type="text"
            maxlength="12"
            placeholder="例如：发货时效"
            placeholder-class="field-placeholder"
          />
        </view>

        <view class="field">
          <text class="field-label">内容</text>
          <textarea
            v-model="form.content"
            class="field-textarea"
            maxlength="200"
            placeholder="输入常用语内容，最多 200 字"
            placeholder-class="field-placeholder"
          />
          <text class="field-count">{{ form.content.length }}/200</text>
        </view>

        <button class="save-btn" :class="{ 'save-btn--disabled': !canSave }" :disabled="!canSave || saving" @tap="onSave">
          {{ saving ? '保存中…' : '保存' }}
        </button>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'

/** 快捷回复模型 */
interface QuickReply {
  id: string
  title: string
  content: string
  usageCount: number
  updatedAt: number
}

type PageState = 'loading' | 'error' | 'ready'

const STORAGE_KEY = 'merchant_quick_replies'

const pageState = ref<PageState>('loading')
const errorMessage = ref('')
const list = ref<QuickReply[]>([])

const editorVisible = ref(false)
const editingId = ref<string | null>(null)
const saving = ref(false)
const form = ref<{ title: string; content: string }>({ title: '', content: '' })

// TODO: 对接接口 GET /api/merchant/quick-replies，替换 mockQuickReplies
const mockQuickReplies: QuickReply[] = [
  { id: 'q-1', title: '欢迎语', content: '您好，欢迎光临本店，请问有什么可以帮您？', usageCount: 132, updatedAt: Date.now() - 2 * 24 * 60 * 60 * 1000 },
  { id: 'q-2', title: '发货时效', content: '亲，本店默认 48 小时内发货，急单可联系客服加急处理。', usageCount: 87, updatedAt: Date.now() - 5 * 24 * 60 * 60 * 1000 },
  { id: 'q-3', title: '退换说明', content: '支持 7 天无理由退换（特殊商品除外），运费险已为您投保。', usageCount: 45, updatedAt: Date.now() - 8 * 24 * 60 * 60 * 1000 },
  { id: 'q-4', title: '结束语', content: '感谢您的咨询，如还有问题随时联系我们，祝您生活愉快！', usageCount: 120, updatedAt: Date.now() - 12 * 24 * 60 * 60 * 1000 }
]

const canSave = computed(() => form.value.title.trim().length > 0 && form.value.content.trim().length > 0)

/** 加载列表：优先读本地缓存（演示持久化），否则用 mock */
function loadList() {
  pageState.value = 'loading'
  errorMessage.value = ''
  // TODO: 替换为真实请求 uni.request({ url: '/api/merchant/quick-replies', ... })
  setTimeout(() => {
    try {
      const cached = uni.getStorageSync(STORAGE_KEY) as QuickReply[] | ''
      list.value = Array.isArray(cached) && cached.length ? cached : mockQuickReplies
      pageState.value = 'ready'
    } catch (e) {
      errorMessage.value = '数据解析失败'
      pageState.value = 'error'
    }
  }, 500)
}

/** 打开编辑弹层：不传参为新建 */
function openEditor(item?: QuickReply) {
  editingId.value = item ? item.id : null
  form.value = item ? { title: item.title, content: item.content } : { title: '', content: '' }
  editorVisible.value = true
}

function closeEditor() {
  if (saving.value) return
  editorVisible.value = false
}

/** 保存（新增 / 更新） */
function onSave() {
  if (!canSave.value || saving.value) return
  saving.value = true
  const payload = {
    title: form.value.title.trim(),
    content: form.value.content.trim()
  }
  // TODO: 对接接口
  //  新增 POST   /api/merchant/quick-replies        body: payload
  //  更新 PUT    /api/merchant/quick-replies/:id    body: payload
  setTimeout(() => {
    if (editingId.value) {
      const target = list.value.find((q) => q.id === editingId.value)
      if (target) {
        target.title = payload.title
        target.content = payload.content
        target.updatedAt = Date.now()
      }
    } else {
      list.value.unshift({
        id: `q-${Date.now()}`,
        title: payload.title,
        content: payload.content,
        usageCount: 0,
        updatedAt: Date.now()
      })
    }
    persist()
    saving.value = false
    editorVisible.value = false
    uni.showToast({ title: '已保存', icon: 'success' })
  }, 400)
}

/** 删除 */
function onDelete(item: QuickReply) {
  uni.showModal({
    title: '删除常用语',
    content: `确定删除"${item.title}"吗？删除后不可恢复`,
    confirmText: '删除',
    confirmColor: '#eb5757',
    success: (res) => {
      if (!res.confirm) return
      // TODO: 对接接口 DELETE /api/merchant/quick-replies/:id
      list.value = list.value.filter((q) => q.id !== item.id)
      persist()
      uni.showToast({ title: '已删除', icon: 'none' })
    }
  })
}

/** 本地持久化（联调前演示用，正式环境由服务端保存） */
function persist() {
  // TODO: 联调后移除本地缓存，改由列表接口返回最新数据
  uni.setStorageSync(STORAGE_KEY, list.value)
}

function formatDate(ts: number): string {
  const d = new Date(ts)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

onLoad(() => {
  loadList()
})
</script>

<style>
/* CSS 变量与其它页面保持一致，实际项目建议抽取到 /styles/theme.scss 全局引入 */
page {
  --color-primary: #4e8cff;
  --color-primary-light: rgba(78, 140, 255, 0.1);
  --color-danger: #eb5757;
  --color-text: #1f2430;
  --color-text-secondary: #8a91a0;
  --color-text-placeholder: #b6bcc9;
  --color-bg: #f5f6f8;
  --color-card: #ffffff;
  --color-border: #eceef2;
  --radius-card: 24rpx;
  background-color: var(--color-bg);
}
</style>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  height: 100vh;
  background-color: var(--color-bg);
}

.icon {
  width: 36rpx;
  height: 36rpx;
  color: var(--color-text-secondary);
}

.icon--white {
  width: 32rpx;
  height: 32rpx;
  color: #fff;
}

/* 列表 */
.list {
  flex: 1;
  overflow: hidden;
  padding: 24rpx;
}

.qr-card {
  display: flex;
  align-items: flex-start;
  gap: 16rpx;
  padding: 24rpx;
  margin-bottom: 20rpx;
  background-color: var(--color-card);
  border-radius: var(--radius-card);
}

.qr-main {
  flex: 1;
  min-width: 0;
}

.qr-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  margin-bottom: 8rpx;
}

.qr-title {
  font-size: 28rpx;
  font-weight: 600;
  color: var(--color-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.qr-usage {
  flex-shrink: 0;
  font-size: 20rpx;
  color: var(--color-text-placeholder);
}

.qr-content {
  display: block;
  font-size: 26rpx;
  line-height: 1.5;
  color: var(--color-text);
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.qr-updated {
  display: block;
  margin-top: 12rpx;
  font-size: 20rpx;
  color: var(--color-text-placeholder);
}

.qr-actions {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
  flex-shrink: 0;
}

.qr-action {
  display: flex;
  padding: 8rpx;
}

.qr-action--danger .icon {
  color: var(--color-danger);
}

.list-bottom-safe {
  height: 40rpx;
}

/* 底部按钮 */
.footer {
  padding: 16rpx 24rpx;
  padding-bottom: calc(16rpx + env(safe-area-inset-bottom));
  background-color: var(--color-card);
  border-top: 1rpx solid var(--color-border);
}

.add-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12rpx;
  height: 88rpx;
  border-radius: 44rpx;
  background-color: var(--color-primary);
  color: #fff;
  font-size: 30rpx;
}

.add-btn::after {
  border: none;
}

/* 弹层 */
.mask {
  position: fixed;
  inset: 0;
  background-color: rgba(15, 20, 30, 0.5);
  display: flex;
  align-items: flex-end;
  z-index: 99;
}

.editor {
  width: 100%;
  padding: 32rpx 24rpx;
  padding-bottom: calc(32rpx + env(safe-area-inset-bottom));
  background-color: var(--color-card);
  border-radius: 32rpx 32rpx 0 0;
}

.editor-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 32rpx;
}

.editor-title {
  font-size: 32rpx;
  font-weight: 600;
  color: var(--color-text);
}

.editor-close {
  display: flex;
  padding: 8rpx;
}

.field {
  margin-bottom: 28rpx;
}

.field-label {
  display: block;
  margin-bottom: 12rpx;
  font-size: 26rpx;
  color: var(--color-text-secondary);
}

.field-input {
  height: 80rpx;
  padding: 0 24rpx;
  background-color: var(--color-bg);
  border-radius: 16rpx;
  font-size: 28rpx;
  color: var(--color-text);
}

.field-textarea {
  width: 100%;
  height: 180rpx;
  padding: 20rpx 24rpx;
  box-sizing: border-box;
  background-color: var(--color-bg);
  border-radius: 16rpx;
  font-size: 28rpx;
  color: var(--color-text);
}

.field-placeholder {
  color: var(--color-text-placeholder);
  font-size: 26rpx;
}

.field-count {
  display: block;
  margin-top: 8rpx;
  text-align: right;
  font-size: 20rpx;
  color: var(--color-text-placeholder);
}

.save-btn {
  margin-top: 8rpx;
  height: 88rpx;
  line-height: 88rpx;
  border-radius: 44rpx;
  background-color: var(--color-primary);
  color: #fff;
  font-size: 30rpx;
}

.save-btn::after {
  border: none;
}

.save-btn--disabled {
  opacity: 0.4;
}

/* 状态 */
.state-wrap {
  flex: 1;
}

.state-wrap--center {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16rpx;
}

.state-icon {
  width: 120rpx;
  height: 120rpx;
  color: var(--color-text-placeholder);
}

.state-title {
  font-size: 30rpx;
  font-weight: 600;
  color: var(--color-text);
}

.state-desc {
  font-size: 26rpx;
  color: var(--color-text-secondary);
}

.state-btn {
  margin-top: 24rpx;
  padding: 0 64rpx;
  height: 72rpx;
  line-height: 72rpx;
  border-radius: 36rpx;
  background-color: var(--color-primary);
  color: #fff;
  font-size: 28rpx;
}

/* 骨架屏 */
.skeleton {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
  padding: 24rpx;
  margin-bottom: 20rpx;
  background-color: var(--color-card);
  border-radius: var(--radius-card);
}

.skeleton-line {
  height: 24rpx;
  border-radius: 12rpx;
  background-color: var(--color-border);
}

.skeleton-line--w40 { width: 40%; }
.skeleton-line--w90 { width: 90%; }
</style>
