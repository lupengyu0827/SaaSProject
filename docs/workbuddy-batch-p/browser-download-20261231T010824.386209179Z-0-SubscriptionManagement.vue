<template>
  <div class="subscription-page">
    <!-- 页头 -->
    <header class="page-header">
      <div>
        <h1 class="page-header__title">套餐订阅与到期管理</h1>
        <p class="page-header__desc">管理平台商家的套餐订阅状态，支持续费、停用与恢复启用</p>
      </div>
      <button class="btn btn--primary" @click="fetchList">刷新数据</button>
    </header>

    <!-- 筛选区 -->
    <section class="card filter-card">
      <div class="filter-grid">
        <div class="field">
          <label class="field__label">商家关键词</label>
          <input
            v-model.trim="filters.keyword"
            class="field__control"
            type="text"
            placeholder="商家名称 / 联系人"
            @keyup.enter="onSearch"
          />
        </div>
        <div class="field">
          <label class="field__label">套餐</label>
          <select v-model="filters.plan" class="field__control">
            <option value="">全部套餐</option>
            <option v-for="p in planOptions" :key="p" :value="p">{{ p }}</option>
          </select>
        </div>
        <div class="field">
          <label class="field__label">订阅状态</label>
          <select v-model="filters.status" class="field__control">
            <option value="">全部状态</option>
            <option v-for="s in statusOptions" :key="s.value" :value="s.value">{{ s.label }}</option>
          </select>
        </div>
        <div class="field">
          <label class="field__label">到期时间范围</label>
          <div class="field__range">
            <input v-model="filters.endTimeStart" class="field__control" type="date" />
            <span class="field__range-sep">至</span>
            <input v-model="filters.endTimeEnd" class="field__control" type="date" />
          </div>
        </div>
      </div>
      <div class="filter-actions">
        <button class="btn btn--primary" @click="onSearch">查询</button>
        <button class="btn btn--default" @click="onReset">重置</button>
      </div>
    </section>

    <!-- 表格区 -->
    <section class="card table-card">
      <!-- 加载状态 -->
      <div v-if="loading" class="state-block">
        <span class="spinner"></span>
        <p class="state-block__text">数据加载中，请稍候...</p>
      </div>

      <!-- 错误状态 -->
      <div v-else-if="loadError" class="state-block">
        <p class="state-block__title">数据加载失败</p>
        <p class="state-block__text">{{ loadError }}</p>
        <button class="btn btn--primary" @click="fetchList">重新加载</button>
      </div>

      <!-- 空状态 -->
      <div v-else-if="list.length === 0" class="state-block">
        <p class="state-block__title">暂无符合条件的订阅记录</p>
        <p class="state-block__text">请调整筛选条件后重新查询</p>
        <button class="btn btn--default" @click="onReset">重置筛选</button>
      </div>

      <!-- 数据表格 -->
      <template v-else>
        <div class="table-wrapper">
          <table class="data-table">
            <thead>
              <tr>
                <th>商家名称</th>
                <th>联系人</th>
                <th>当前套餐</th>
                <th>订阅状态</th>
                <th>生效时间</th>
                <th>到期时间</th>
                <th>剩余天数</th>
                <th class="col-actions">操作</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="row in list"
                :key="row.id"
                :class="{
                  'row--warning': row.status === 'expiring',
                  'row--danger': row.status === 'expired',
                }"
              >
                <td class="cell-strong">{{ row.merchantName }}</td>
                <td>{{ row.contact }}</td>
                <td>{{ row.plan }}</td>
                <td>
                  <span class="badge" :class="'badge--' + row.status">
                    <i v-if="row.status === 'expiring' || row.status === 'expired'" class="badge__dot"></i>
                    {{ statusLabel(row.status) }}
                  </span>
                </td>
                <td>{{ row.startTime }}</td>
                <td>{{ row.endTime }}</td>
                <td>
                  <span v-if="row.status === 'disabled'" class="text-muted">--</span>
                  <span v-else class="remain" :class="remainClass(row)">{{ remainText(row) }}</span>
                </td>
                <td class="col-actions">
                  <button
                    v-if="row.status !== 'disabled'"
                    class="btn btn--link"
                    @click="openRenewModal(row)"
                  >
                    续费
                  </button>
                  <button
                    v-if="row.status !== 'disabled'"
                    class="btn btn--link btn--link-danger"
                    @click="openConfirm('disable', row)"
                  >
                    停用
                  </button>
                  <button
                    v-else
                    class="btn btn--link"
                    @click="openConfirm('enable', row)"
                  >
                    恢复启用
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- 分页 -->
        <footer class="pagination">
          <span class="pagination__total">共 {{ total }} 条</span>
          <div class="pagination__size">
            <span>每页</span>
            <select v-model.number="pageSize" class="field__control field__control--sm" @change="onPageSizeChange">
              <option v-for="s in pageSizeOptions" :key="s" :value="s">{{ s }}</option>
            </select>
            <span>条</span>
          </div>
          <div class="pagination__pages">
            <button class="page-btn" :disabled="page <= 1" @click="goPage(page - 1)">上一页</button>
            <template v-for="(item, idx) in pageItems" :key="idx">
              <span v-if="item === '...'" class="page-ellipsis">...</span>
              <button
                v-else
                class="page-btn"
                :class="{ 'page-btn--active': item === page }"
                @click="goPage(item as number)"
              >
                {{ item }}
              </button>
            </template>
            <button class="page-btn" :disabled="page >= totalPages" @click="goPage(page + 1)">下一页</button>
          </div>
          <div class="pagination__jump">
            <span>跳至</span>
            <input
              v-model.number="jumpPage"
              class="field__control field__control--sm pagination__jump-input"
              type="number"
              min="1"
              @keyup.enter="onJumpPage"
            />
            <span>页</span>
            <button class="btn btn--default btn--sm" @click="onJumpPage">确定</button>
          </div>
        </footer>
      </template>
    </section>

    <!-- 续费弹窗 -->
    <div v-if="renewVisible" class="modal-mask" @click.self="closeRenewModal">
      <div class="modal">
        <header class="modal__header">
          <h3 class="modal__title">套餐续费</h3>
          <button class="modal__close" @click="closeRenewModal">×</button>
        </header>
        <div class="modal__body" v-if="renewTarget">
          <div class="renew-info">
            <div class="renew-info__row">
              <span class="renew-info__label">商家</span>
              <span>{{ renewTarget.merchantName }}</span>
            </div>
            <div class="renew-info__row">
              <span class="renew-info__label">当前到期时间</span>
              <span>{{ renewTarget.endTime }}</span>
            </div>
          </div>
          <div class="field">
            <label class="field__label field__label--required">续费套餐</label>
            <select v-model="renewForm.plan" class="field__control">
              <option v-for="p in planOptions" :key="p" :value="p">{{ p }}</option>
            </select>
          </div>
          <div class="field">
            <label class="field__label field__label--required">续费时长</label>
            <select v-model.number="renewForm.months" class="field__control">
              <option v-for="m in durationOptions" :key="m" :value="m">{{ m }} 个月</option>
            </select>
          </div>
          <div class="renew-preview">
            续费后到期时间：<span class="renew-preview__date">{{ newEndTime }}</span>
          </div>
        </div>
        <footer class="modal__footer">
          <button class="btn btn--default" @click="closeRenewModal">取消</button>
          <button class="btn btn--primary" :disabled="renewSubmitting" @click="submitRenew">
            {{ renewSubmitting ? '提交中...' : '确认续费' }}
          </button>
        </footer>
      </div>
    </div>

    <!-- 停用 / 恢复启用 二次确认弹窗 -->
    <div v-if="confirmState.visible" class="modal-mask" @click.self="closeConfirm">
      <div class="modal modal--sm">
        <header class="modal__header">
          <h3 class="modal__title">{{ confirmState.type === 'disable' ? '停用订阅' : '恢复启用' }}</h3>
          <button class="modal__close" @click="closeConfirm">×</button>
        </header>
        <div class="modal__body">
          <p v-if="confirmState.type === 'disable'" class="confirm-text">
            确定停用商家「{{ confirmState.target?.merchantName }}」的订阅吗？停用后该商家将无法使用付费功能。
          </p>
          <p v-else class="confirm-text">
            确定恢复启用商家「{{ confirmState.target?.merchantName }}」的订阅吗？启用后将按原到期时间恢复服务状态。
          </p>
        </div>
        <footer class="modal__footer">
          <button class="btn btn--default" @click="closeConfirm">取消</button>
          <button
            class="btn"
            :class="confirmState.type === 'disable' ? 'btn--danger' : 'btn--primary'"
            :disabled="confirmState.submitting"
            @click="submitConfirm"
          >
            {{ confirmState.submitting ? '处理中...' : '确定' }}
          </button>
        </footer>
      </div>
    </div>

    <!-- 全局提示 -->
    <div v-if="toast.visible" class="toast" :class="'toast--' + toast.type">{{ toast.message }}</div>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue'

/* ==================== 类型定义 ==================== */
type SubscriptionStatus = 'active' | 'expiring' | 'expired' | 'disabled'

interface Subscription {
  id: number
  merchantName: string
  contact: string
  plan: string
  status: SubscriptionStatus
  startTime: string // YYYY-MM-DD
  endTime: string // YYYY-MM-DD
}

interface SubscriptionQuery {
  keyword: string
  plan: string
  status: '' | SubscriptionStatus
  endTimeStart: string
  endTimeEnd: string
  page: number
  pageSize: number
}

/* ==================== 常量 ==================== */
const planOptions = ['体验版', '基础版', '专业版', '旗舰版']
const statusOptions: { value: SubscriptionStatus; label: string }[] = [
  { value: 'active', label: '生效中' },
  { value: 'expiring', label: '即将到期' },
  { value: 'expired', label: '已到期' },
  { value: 'disabled', label: '已停用' },
]
const durationOptions = [1, 3, 6, 12]
const pageSizeOptions = [10, 20, 50]
const DAY_MS = 24 * 60 * 60 * 1000

/* ==================== 工具函数 ==================== */
function formatDate(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function parseDate(s: string): Date {
  return new Date(`${s}T00:00:00`)
}

function remainDays(endTime: string): number {
  return Math.ceil((parseDate(endTime).getTime() - Date.now()) / DAY_MS)
}

function calcStatus(endTime: string): SubscriptionStatus {
  const days = remainDays(endTime)
  if (days < 0) return 'expired'
  if (days <= 30) return 'expiring'
  return 'active'
}

function statusLabel(s: SubscriptionStatus): string {
  return statusOptions.find((o) => o.value === s)?.label ?? s
}

function remainText(row: Subscription): string {
  const days = remainDays(row.endTime)
  if (days < 0) return `已过期 ${Math.abs(days)} 天`
  return `${days} 天`
}

function remainClass(row: Subscription): string {
  const days = remainDays(row.endTime)
  if (days < 0) return 'remain--danger'
  if (days <= 7) return 'remain--danger'
  if (days <= 30) return 'remain--warning'
  return 'remain--normal'
}

/* ==================== Mock 数据与模拟接口 ==================== */
function buildMockData(): Subscription[] {
  const merchants = [
    '云帆科技', '星辰餐饮', '优选便利', '蓝海商贸', '麦田烘焙', '悦读书店',
    '绿源生鲜', '极速物流', '华美服饰', '山水民宿', '晨光文具', '百味食品',
    '天悦健身', '乐学教育', '恒信汽车', '锦绣家居', '博雅培训', '瑞丰超市',
    '金桥装饰', '安捷搬家', '康泰药房', '明视眼镜', '恒润茶业', '创维数码',
    '风尚造型', '绿洲花艺', '鑫源五金', '和顺餐饮', '天成广告', '卓越办公',
    '华彩印刷', '宜家家政', '汇丰房产', '乐天旅游', '正邦养殖', '广源建材',
    '美佳洗衣', '宏达运输', '凯悦酒店', '紫金矿业', '白云饮品', '红运礼品',
    '东方驾培', '南粤餐饮', '北辰仓储', '西湖茶馆',
  ]
  const contacts = ['张伟', '李娜', '王强', '刘洋', '陈静', '赵磊', '孙丽', '周涛', '吴敏', '郑浩']
  const list: Subscription[] = []
  for (let i = 0; i < merchants.length; i++) {
    // 到期时间：-25 ~ 200 天，覆盖已到期 / 即将到期 / 生效中
    const offset = Math.round(-25 + ((i * 37) % 225))
    const end = new Date(Date.now() + offset * DAY_MS)
    const start = new Date(end.getTime() - 365 * DAY_MS)
    let status: SubscriptionStatus
    if (i % 9 === 4) {
      status = 'disabled' // 制造一部分已停用数据
    } else {
      status = calcStatus(formatDate(end))
    }
    list.push({
      id: i + 1,
      merchantName: merchants[i],
      contact: contacts[i % contacts.length],
      plan: planOptions[i % planOptions.length],
      status,
      startTime: formatDate(start),
      endTime: formatDate(end),
    })
  }
  return list
}

const mockDatabase = buildMockData()

/**
 * TODO: 对接真实接口
 * GET /api/admin/subscriptions
 * 请求参数: keyword, plan, status, endTimeStart, endTimeEnd, page, pageSize
 * 响应结构: { list: Subscription[], total: number }
 * 当前为前端 Mock 实现，联调时替换为真实请求（建议使用封装的 request 实例）。
 */
function mockFetchSubscriptions(query: SubscriptionQuery): Promise<{ list: Subscription[]; total: number }> {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      // 模拟约 10% 概率的接口异常，用于演示错误状态与重试，联调后删除
      if (Math.random() < 0.1) {
        reject(new Error('mock network error'))
        return
      }
      let result = mockDatabase.slice()
      if (query.keyword) {
        const kw = query.keyword.toLowerCase()
        result = result.filter(
          (r) => r.merchantName.toLowerCase().includes(kw) || r.contact.toLowerCase().includes(kw),
        )
      }
      if (query.plan) result = result.filter((r) => r.plan === query.plan)
      if (query.status) result = result.filter((r) => r.status === query.status)
      if (query.endTimeStart) result = result.filter((r) => r.endTime >= query.endTimeStart)
      if (query.endTimeEnd) result = result.filter((r) => r.endTime <= query.endTimeEnd)
      const total = result.length
      const start = (query.page - 1) * query.pageSize
      resolve({ list: result.slice(start, start + query.pageSize), total })
    }, 400)
  })
}

/** 模拟写操作接口调用（成功） */
function mockWriteApi(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 300))
}

/* ==================== 列表状态 ==================== */
const defaultFilters = () => ({
  keyword: '',
  plan: '',
  status: '' as '' | SubscriptionStatus,
  endTimeStart: '',
  endTimeEnd: '',
})

const filters = reactive(defaultFilters())
const list = ref<Subscription[]>([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(10)
const loading = ref(false)
const loadError = ref('')
const jumpPage = ref<number | null>(null)

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / pageSize.value)))

const pageItems = computed<(number | '...')[]>(() => {
  const t = totalPages.value
  const c = page.value
  const nums = new Set<number>([1, t])
  for (let i = c - 2; i <= c + 2; i++) {
    if (i > 1 && i < t) nums.add(i)
  }
  const sorted = Array.from(nums).sort((a, b) => a - b)
  const items: (number | '...')[] = []
  let prev = 0
  for (const n of sorted) {
    if (prev && n - prev > 1) items.push('...')
    items.push(n)
    prev = n
  }
  return items
})

async function fetchList() {
  loading.value = true
  loadError.value = ''
  try {
    const res = await mockFetchSubscriptions({ ...filters, page: page.value, pageSize: pageSize.value })
    list.value = res.list
    total.value = res.total
  } catch {
    list.value = []
    total.value = 0
    loadError.value = '网络异常或接口错误，请稍后重试'
  } finally {
    loading.value = false
  }
}

function onSearch() {
  page.value = 1
  fetchList()
}

function onReset() {
  Object.assign(filters, defaultFilters())
  page.value = 1
  fetchList()
}

function goPage(p: number) {
  if (p < 1 || p > totalPages.value || p === page.value) return
  page.value = p
  fetchList()
}

function onPageSizeChange() {
  page.value = 1
  fetchList()
}

function onJumpPage() {
  if (!jumpPage.value) return
  const target = Math.min(Math.max(1, Math.floor(jumpPage.value)), totalPages.value)
  jumpPage.value = null
  goPage(target)
}

/* ==================== 续费弹窗 ==================== */
const renewVisible = ref(false)
const renewTarget = ref<Subscription | null>(null)
const renewSubmitting = ref(false)
const renewForm = reactive({ plan: '', months: 3 })

const newEndTime = computed(() => {
  if (!renewTarget.value) return ''
  const now = new Date()
  const currentEnd = parseDate(renewTarget.value.endTime)
  const base = currentEnd.getTime() > now.getTime() ? currentEnd : now
  const result = new Date(base.getTime())
  result.setMonth(result.getMonth() + renewForm.months)
  return formatDate(result)
})

function openRenewModal(row: Subscription) {
  renewTarget.value = row
  renewForm.plan = row.plan
  renewForm.months = 3
  renewVisible.value = true
}

function closeRenewModal() {
  if (renewSubmitting.value) return
  renewVisible.value = false
}

async function submitRenew() {
  if (!renewTarget.value) return
  renewSubmitting.value = true
  try {
    // TODO: 对接真实接口 PUT /api/admin/subscriptions/{id}/renew，参数: { plan, months }
    await mockWriteApi()
    const target = renewTarget.value
    target.plan = renewForm.plan
    target.endTime = newEndTime.value
    target.status = calcStatus(target.endTime)
    showToast(`已为「${target.merchantName}」续费成功`)
    renewVisible.value = false
  } catch {
    showToast('续费失败，请稍后重试', 'error')
  } finally {
    renewSubmitting.value = false
  }
}

/* ==================== 停用 / 恢复启用 二次确认 ==================== */
type ConfirmType = 'disable' | 'enable'
const confirmState = reactive({
  visible: false,
  type: 'disable' as ConfirmType,
  target: null as Subscription | null,
  submitting: false,
})

function openConfirm(type: ConfirmType, row: Subscription) {
  confirmState.type = type
  confirmState.target = row
  confirmState.visible = true
}

function closeConfirm() {
  if (confirmState.submitting) return
  confirmState.visible = false
}

async function submitConfirm() {
  if (!confirmState.target) return
  confirmState.submitting = true
  try {
    if (confirmState.type === 'disable') {
      // TODO: 对接真实接口 POST /api/admin/subscriptions/{id}/disable
      await mockWriteApi()
      confirmState.target.status = 'disabled'
      showToast(`已停用「${confirmState.target.merchantName}」的订阅`)
    } else {
      // TODO: 对接真实接口 POST /api/admin/subscriptions/{id}/enable
      await mockWriteApi()
      confirmState.target.status = calcStatus(confirmState.target.endTime)
      showToast(`已恢复启用「${confirmState.target.merchantName}」的订阅`)
    }
    confirmState.visible = false
  } catch {
    showToast('操作失败，请稍后重试', 'error')
  } finally {
    confirmState.submitting = false
  }
}

/* ==================== 全局提示 ==================== */
const toast = reactive({ visible: false, message: '', type: 'success' as 'success' | 'error' })
let toastTimer: ReturnType<typeof setTimeout> | undefined

function showToast(message: string, type: 'success' | 'error' = 'success') {
  toast.message = message
  toast.type = type
  toast.visible = true
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    toast.visible = false
  }, 2500)
}

/* ==================== 初始化 ==================== */
fetchList()
</script>

<style scoped>
/* ==================== 设计变量 ==================== */
.subscription-page {
  --color-primary: #2563eb;
  --color-primary-hover: #1d4ed8;
  --color-primary-light: #eff6ff;
  --color-danger: #dc2626;
  --color-danger-hover: #b91c1c;
  --color-danger-light: #fef2f2;
  --color-warning: #d97706;
  --color-warning-light: #fffbeb;
  --color-success: #16a34a;
  --color-success-light: #f0fdf4;
  --color-gray-light: #f3f4f6;
  --color-bg: #f5f7fa;
  --color-surface: #ffffff;
  --color-border: #e5e7eb;
  --color-text: #1f2937;
  --color-text-secondary: #6b7280;
  --color-text-placeholder: #9ca3af;
  --radius-sm: 4px;
  --radius-md: 8px;
  --radius-lg: 12px;
  --shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.05);
  --shadow-md: 0 4px 12px rgba(0, 0, 0, 0.08);
  --shadow-lg: 0 8px 24px rgba(0, 0, 0, 0.12);
  --space-xs: 4px;
  --space-sm: 8px;
  --space-md: 16px;
  --space-lg: 24px;
  --space-xl: 32px;

  min-height: 100vh;
  padding: var(--space-lg);
  background: var(--color-bg);
  color: var(--color-text);
  font-size: 14px;
  line-height: 1.5;
  box-sizing: border-box;
}

.subscription-page *,
.subscription-page *::before,
.subscription-page *::after {
  box-sizing: border-box;
}

/* ==================== 页头 ==================== */
.page-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: var(--space-lg);
}

.page-header__title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
}

.page-header__desc {
  margin: var(--space-xs) 0 0;
  color: var(--color-text-secondary);
}

/* ==================== 卡片 ==================== */
.card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}

/* ==================== 筛选区 ==================== */
.filter-card {
  padding: var(--space-lg);
  margin-bottom: var(--space-lg);
}

.filter-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: var(--space-md);
}

.field {
  display: flex;
  flex-direction: column;
  gap: var(--space-xs);
}

.field__label {
  font-size: 13px;
  color: var(--color-text-secondary);
}

.field__label--required::before {
  content: '*';
  color: var(--color-danger);
  margin-right: 2px;
}

.field__control {
  width: 100%;
  padding: 8px 12px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  font-size: 14px;
  color: var(--color-text);
  background: var(--color-surface);
  transition: border-color 0.2s, box-shadow 0.2s;
}

.field__control:focus {
  outline: none;
  border-color: var(--color-primary);
  box-shadow: 0 0 0 3px var(--color-primary-light);
}

.field__control::placeholder {
  color: var(--color-text-placeholder);
}

.field__control--sm {
  padding: 4px 8px;
  font-size: 13px;
}

.field__range {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
}

.field__range-sep {
  color: var(--color-text-secondary);
  flex-shrink: 0;
}

.filter-actions {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-sm);
  margin-top: var(--space-md);
}

/* ==================== 按钮 ==================== */
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 8px 16px;
  border: 1px solid transparent;
  border-radius: var(--radius-md);
  font-size: 14px;
  cursor: pointer;
  transition: background 0.2s, border-color 0.2s, color 0.2s;
}

.btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn--primary {
  background: var(--color-primary);
  color: #ffffff;
}

.btn--primary:hover:not(:disabled) {
  background: var(--color-primary-hover);
}

.btn--default {
  background: var(--color-surface);
  border-color: var(--color-border);
  color: var(--color-text);
}

.btn--default:hover:not(:disabled) {
  border-color: var(--color-primary);
  color: var(--color-primary);
}

.btn--danger {
  background: var(--color-danger);
  color: #ffffff;
}

.btn--danger:hover:not(:disabled) {
  background: var(--color-danger-hover);
}

.btn--link {
  padding: 0;
  border: none;
  background: none;
  color: var(--color-primary);
  font-size: 14px;
}

.btn--link:hover:not(:disabled) {
  color: var(--color-primary-hover);
  text-decoration: underline;
}

.btn--link-danger {
  color: var(--color-danger);
}

.btn--link-danger:hover:not(:disabled) {
  color: var(--color-danger-hover);
}

.btn--sm {
  padding: 4px 12px;
  font-size: 13px;
}

/* ==================== 表格 ==================== */
.table-card {
  overflow: hidden;
}

.table-wrapper {
  overflow-x: auto;
}

.data-table {
  width: 100%;
  border-collapse: collapse;
  white-space: nowrap;
}

.data-table th,
.data-table td {
  padding: 12px var(--space-md);
  text-align: left;
  border-bottom: 1px solid var(--color-border);
}

.data-table th {
  background: var(--color-gray-light);
  font-weight: 600;
  color: var(--color-text-secondary);
  font-size: 13px;
}

.data-table tbody tr:hover {
  background: var(--color-primary-light);
}

.row--warning {
  background: var(--color-warning-light);
}

.row--danger {
  background: var(--color-danger-light);
}

.cell-strong {
  font-weight: 600;
}

.col-actions {
  display: flex;
  gap: var(--space-md);
}

.text-muted {
  color: var(--color-text-placeholder);
}

/* ==================== 状态标识 ==================== */
.badge {
  display: inline-flex;
  align-items: center;
  gap: var(--space-xs);
  padding: 2px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 500;
}

.badge--active {
  background: var(--color-success-light);
  color: var(--color-success);
}

.badge--expiring {
  background: var(--color-warning-light);
  color: var(--color-warning);
  border: 1px solid var(--color-warning);
}

.badge--expired {
  background: var(--color-danger-light);
  color: var(--color-danger);
  border: 1px solid var(--color-danger);
}

.badge--disabled {
  background: var(--color-gray-light);
  color: var(--color-text-secondary);
}

.badge__dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
  animation: pulse 1.2s ease-in-out infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.3; }
}

.remain--normal {
  color: var(--color-text);
}

.remain--warning {
  color: var(--color-warning);
  font-weight: 600;
}

.remain--danger {
  color: var(--color-danger);
  font-weight: 600;
}

/* ==================== 状态块（加载 / 错误 / 空） ==================== */
.state-block {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-sm);
  padding: 64px var(--space-lg);
}

.state-block__title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
}

.state-block__text {
  margin: 0;
  color: var(--color-text-secondary);
}

.spinner {
  width: 28px;
  height: 28px;
  border: 3px solid var(--color-border);
  border-top-color: var(--color-primary);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

/* ==================== 分页 ==================== */
.pagination {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--space-md);
  padding: var(--space-md) var(--space-lg);
  border-top: 1px solid var(--color-border);
}

.pagination__total {
  color: var(--color-text-secondary);
}

.pagination__size,
.pagination__jump {
  display: flex;
  align-items: center;
  gap: var(--space-xs);
  color: var(--color-text-secondary);
}

.pagination__size .field__control {
  width: auto;
}

.pagination__jump-input {
  width: 56px;
}

.pagination__pages {
  display: flex;
  align-items: center;
  gap: var(--space-xs);
  margin-left: auto;
}

.page-btn {
  min-width: 32px;
  height: 32px;
  padding: 0 8px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: var(--color-surface);
  color: var(--color-text);
  cursor: pointer;
  font-size: 13px;
  transition: border-color 0.2s, color 0.2s, background 0.2s;
}

.page-btn:hover:not(:disabled):not(.page-btn--active) {
  border-color: var(--color-primary);
  color: var(--color-primary);
}

.page-btn--active {
  background: var(--color-primary);
  border-color: var(--color-primary);
  color: #ffffff;
  cursor: default;
}

.page-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.page-ellipsis {
  color: var(--color-text-secondary);
}

/* ==================== 弹窗 ==================== */
.modal-mask {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 100;
}

.modal {
  width: 480px;
  max-width: calc(100vw - 48px);
  background: var(--color-surface);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-lg);
}

.modal--sm {
  width: 400px;
}

.modal__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--space-md) var(--space-lg);
  border-bottom: 1px solid var(--color-border);
}

.modal__title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
}

.modal__close {
  border: none;
  background: none;
  font-size: 20px;
  color: var(--color-text-secondary);
  cursor: pointer;
  line-height: 1;
}

.modal__close:hover {
  color: var(--color-text);
}

.modal__body {
  padding: var(--space-lg);
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
}

.modal__footer {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-sm);
  padding: var(--space-md) var(--space-lg);
  border-top: 1px solid var(--color-border);
}

/* ==================== 续费弹窗内容 ==================== */
.renew-info {
  padding: var(--space-md);
  background: var(--color-gray-light);
  border-radius: var(--radius-md);
  display: flex;
  flex-direction: column;
  gap: var(--space-xs);
}

.renew-info__row {
  display: flex;
  gap: var(--space-md);
}

.renew-info__label {
  width: 96px;
  flex-shrink: 0;
  color: var(--color-text-secondary);
}

.renew-preview {
  padding: var(--space-sm) var(--space-md);
  background: var(--color-primary-light);
  border-radius: var(--radius-md);
  color: var(--color-text-secondary);
}

.renew-preview__date {
  color: var(--color-primary);
  font-weight: 600;
}

.confirm-text {
  margin: 0;
  line-height: 1.6;
}

/* ==================== 全局提示 ==================== */
.toast {
  position: fixed;
  top: 32px;
  left: 50%;
  transform: translateX(-50%);
  padding: 10px 20px;
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-md);
  font-size: 14px;
  z-index: 200;
}

.toast--success {
  background: var(--color-success-light);
  color: var(--color-success);
  border: 1px solid var(--color-success);
}

.toast--error {
  background: var(--color-danger-light);
  color: var(--color-danger);
  border: 1px solid var(--color-danger);
}
</style>
