<template>
  <div class="audit-log-page">
    <!-- 页头 -->
    <header class="page-header">
      <div>
        <h1 class="page-header__title">审计日志</h1>
        <p class="page-header__desc">查看平台内各类操作记录，本页面为只读，不支持编辑与删除</p>
      </div>
      <button class="btn btn--primary" @click="fetchList">刷新数据</button>
    </header>

    <!-- 筛选区 -->
    <section class="card filter-card">
      <div class="filter-grid">
        <div class="field">
          <label class="field__label">操作人</label>
          <input
            v-model.trim="filters.operator"
            class="field__control"
            type="text"
            placeholder="请输入操作人"
            @keyup.enter="onSearch"
          />
        </div>
        <div class="field">
          <label class="field__label">动作类型</label>
          <select v-model="filters.actionType" class="field__control">
            <option value="">全部类型</option>
            <option v-for="a in actionTypeOptions" :key="a" :value="a">{{ a }}</option>
          </select>
        </div>
        <div class="field">
          <label class="field__label">操作对象</label>
          <input
            v-model.trim="filters.target"
            class="field__control"
            type="text"
            placeholder="对象类型 / 对象名称"
            @keyup.enter="onSearch"
          />
        </div>
        <div class="field">
          <label class="field__label">操作时间范围</label>
          <div class="field__range">
            <input v-model="filters.timeStart" class="field__control" type="date" />
            <span class="field__range-sep">至</span>
            <input v-model="filters.timeEnd" class="field__control" type="date" />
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
        <p class="state-block__title">暂无符合条件的日志记录</p>
        <p class="state-block__text">请调整筛选条件后重新查询</p>
        <button class="btn btn--default" @click="onReset">重置筛选</button>
      </div>

      <!-- 数据表格 -->
      <template v-else>
        <div class="table-wrapper">
          <table class="data-table">
            <thead>
              <tr>
                <th>操作人</th>
                <th>动作类型</th>
                <th>操作对象</th>
                <th class="col-detail">详情</th>
                <th>IP 地址</th>
                <th>操作时间</th>
                <th class="col-actions">操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in list" :key="row.id">
                <td class="cell-strong">{{ row.operator }}</td>
                <td>
                  <span class="tag" :class="actionTagClass(row.actionType)">{{ row.actionType }}</span>
                </td>
                <td>{{ row.targetType }}：{{ row.targetName }}</td>
                <td class="col-detail">
                  <span class="detail-ellipsis" :title="row.detail">{{ row.detail }}</span>
                </td>
                <td class="text-mono">{{ row.ip }}</td>
                <td class="text-mono">{{ row.time }}</td>
                <td class="col-actions">
                  <button class="btn btn--link" @click="openDrawer(row)">查看详情</button>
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

    <!-- 日志详情抽屉 -->
    <div v-if="drawerVisible" class="drawer-mask" @click.self="closeDrawer">
      <aside class="drawer">
        <header class="drawer__header">
          <h3 class="drawer__title">日志详情</h3>
          <button class="drawer__close" @click="closeDrawer">×</button>
        </header>
        <div class="drawer__body" v-if="currentLog">
          <dl class="desc-list">
            <div class="desc-item">
              <dt>日志编号</dt>
              <dd class="text-mono">{{ currentLog.id }}</dd>
            </div>
            <div class="desc-item">
              <dt>操作人</dt>
              <dd>{{ currentLog.operator }}</dd>
            </div>
            <div class="desc-item">
              <dt>动作类型</dt>
              <dd>
                <span class="tag" :class="actionTagClass(currentLog.actionType)">{{ currentLog.actionType }}</span>
              </dd>
            </div>
            <div class="desc-item">
              <dt>操作对象</dt>
              <dd>{{ currentLog.targetType }}：{{ currentLog.targetName }}</dd>
            </div>
            <div class="desc-item">
              <dt>IP 地址</dt>
              <dd class="text-mono">{{ currentLog.ip }}</dd>
            </div>
            <div class="desc-item">
              <dt>操作时间</dt>
              <dd class="text-mono">{{ currentLog.time }}</dd>
            </div>
            <div class="desc-item desc-item--full">
              <dt>操作详情</dt>
              <dd class="detail-box">{{ currentLog.detail }}</dd>
            </div>
          </dl>
        </div>
        <footer class="drawer__footer">
          <button class="btn btn--default" @click="closeDrawer">关闭</button>
        </footer>
      </aside>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue'

/* ==================== 类型定义 ==================== */
interface AuditLog {
  id: number
  operator: string
  actionType: string
  targetType: string
  targetName: string
  detail: string
  ip: string
  time: string // YYYY-MM-DD HH:mm:ss
}

interface AuditLogQuery {
  operator: string
  actionType: string
  target: string
  timeStart: string
  timeEnd: string
  page: number
  pageSize: number
}

/* ==================== 常量 ==================== */
const actionTypeOptions = ['登录', '新增', '修改', '删除', '发布', '续费', '停用', '启用', '导出']
const pageSizeOptions = [10, 20, 50]

/* ==================== 工具函数 ==================== */
function pad(n: number): string {
  return String(n).padStart(2, '0')
}

function formatDateTime(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

function actionTagClass(action: string): string {
  const dangerActions = ['删除', '停用']
  const warningActions = ['修改', '续费', '导出']
  const successActions = ['新增', '发布', '启用']
  if (dangerActions.includes(action)) return 'tag--danger'
  if (warningActions.includes(action)) return 'tag--warning'
  if (successActions.includes(action)) return 'tag--success'
  return 'tag--default'
}

/* ==================== Mock 数据与模拟接口 ==================== */
function buildMockData(): AuditLog[] {
  const operators = ['系统管理员', '张伟', '李娜', '王强', '刘洋', '陈静', '运营专员', '赵磊']
  const targetTypes = ['商家', '套餐', '公告', '账号', '订单', '配置']
  const targetNames: Record<string, string[]> = {
    商家: ['云帆科技', '星辰餐饮', '优选便利', '蓝海商贸', '麦田烘焙'],
    套餐: ['基础版', '专业版', '旗舰版'],
    公告: ['系统维护通知', '新功能上线公告', '春节服务安排'],
    账号: ['运营专员账号', '财务账号', '客服账号'],
    订单: ['ORD202401001', 'ORD202401002', 'ORD202401003'],
    配置: ['支付配置', '短信配置', '存储配置'],
  }
  const detailTemplates = [
    '对目标记录执行了{action}操作，操作结果：成功',
    '{action}操作完成，变更内容已同步至线上环境',
    '执行{action}操作，涉及 1 条记录，无异常',
    '批量{action}操作，共处理 3 条记录，全部成功',
    '{action}操作触发自动审批流程，审批通过后生效',
  ]
  const list: AuditLog[] = []
  let seed = 7
  const rand = () => {
    seed = (seed * 9301 + 49297) % 233280
    return seed / 233280
  }
  for (let i = 0; i < 64; i++) {
    const actionType = actionTypeOptions[Math.floor(rand() * actionTypeOptions.length)]
    const targetType = targetTypes[Math.floor(rand() * targetTypes.length)]
    const names = targetNames[targetType]
    const targetName = names[Math.floor(rand() * names.length)]
    const time = new Date(Date.now() - Math.floor(rand() * 60) * 86400000 - Math.floor(rand() * 86400000))
    const detail = detailTemplates[Math.floor(rand() * detailTemplates.length)].replace('{action}', actionType)
    list.push({
      id: 10001 + i,
      operator: operators[Math.floor(rand() * operators.length)],
      actionType,
      targetType,
      targetName,
      detail: `${detail}。对象：${targetType}「${targetName}」。`,
      ip: `192.168.${Math.floor(rand() * 20) + 1}.${Math.floor(rand() * 250) + 1}`,
      time: formatDateTime(time),
    })
  }
  // 按时间倒序
  return list.sort((a, b) => (a.time < b.time ? 1 : -1))
}

const mockDatabase = buildMockData()

/**
 * TODO: 对接真实接口
 * GET /api/admin/audit-logs
 * 请求参数: operator, actionType, target, timeStart, timeEnd, page, pageSize
 * 响应结构: { list: AuditLog[], total: number }
 * 当前为前端 Mock 实现，联调时替换为真实请求（建议使用封装的 request 实例）。
 */
function mockFetchAuditLogs(query: AuditLogQuery): Promise<{ list: AuditLog[]; total: number }> {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      // 模拟约 10% 概率的接口异常，用于演示错误状态与重试，联调后删除
      if (Math.random() < 0.1) {
        reject(new Error('mock network error'))
        return
      }
      let result = mockDatabase.slice()
      if (query.operator) {
        const kw = query.operator.toLowerCase()
        result = result.filter((r) => r.operator.toLowerCase().includes(kw))
      }
      if (query.actionType) result = result.filter((r) => r.actionType === query.actionType)
      if (query.target) {
        const kw = query.target.toLowerCase()
        result = result.filter(
          (r) => r.targetType.toLowerCase().includes(kw) || r.targetName.toLowerCase().includes(kw),
        )
      }
      if (query.timeStart) result = result.filter((r) => r.time.slice(0, 10) >= query.timeStart)
      if (query.timeEnd) result = result.filter((r) => r.time.slice(0, 10) <= query.timeEnd)
      const total = result.length
      const start = (query.page - 1) * query.pageSize
      resolve({ list: result.slice(start, start + query.pageSize), total })
    }, 400)
  })
}

/* ==================== 列表状态 ==================== */
const defaultFilters = () => ({
  operator: '',
  actionType: '',
  target: '',
  timeStart: '',
  timeEnd: '',
})

const filters = reactive(defaultFilters())
const list = ref<AuditLog[]>([])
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
    const res = await mockFetchAuditLogs({ ...filters, page: page.value, pageSize: pageSize.value })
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

/* ==================== 详情抽屉 ==================== */
const drawerVisible = ref(false)
const currentLog = ref<AuditLog | null>(null)

function openDrawer(row: AuditLog) {
  // TODO: 如列表返回字段不全，可在此对接真实接口 GET /api/admin/audit-logs/{id} 获取完整详情
  currentLog.value = row
  drawerVisible.value = true
}

function closeDrawer() {
  drawerVisible.value = false
}

/* ==================== 初始化 ==================== */
fetchList()
</script>

<style scoped>
/* ==================== 设计变量 ==================== */
.audit-log-page {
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

.audit-log-page *,
.audit-log-page *::before,
.audit-log-page *::after {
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
}

.data-table th,
.data-table td {
  padding: 12px var(--space-md);
  text-align: left;
  border-bottom: 1px solid var(--color-border);
  white-space: nowrap;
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

.cell-strong {
  font-weight: 600;
}

.col-detail {
  white-space: normal;
  min-width: 220px;
  max-width: 320px;
}

.detail-ellipsis {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  color: var(--color-text-secondary);
}

.col-actions {
  display: flex;
  gap: var(--space-md);
}

.text-mono {
  font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', monospace;
  font-size: 13px;
}

/* ==================== 标签 ==================== */
.tag {
  display: inline-flex;
  align-items: center;
  padding: 2px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 500;
}

.tag--default {
  background: var(--color-gray-light);
  color: var(--color-text-secondary);
}

.tag--success {
  background: var(--color-success-light);
  color: var(--color-success);
}

.tag--warning {
  background: var(--color-warning-light);
  color: var(--color-warning);
}

.tag--danger {
  background: var(--color-danger-light);
  color: var(--color-danger);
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

/* ==================== 抽屉 ==================== */
.drawer-mask {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.45);
  z-index: 100;
}

.drawer {
  position: absolute;
  top: 0;
  right: 0;
  width: 480px;
  max-width: calc(100vw - 48px);
  height: 100%;
  background: var(--color-surface);
  box-shadow: var(--shadow-lg);
  display: flex;
  flex-direction: column;
  animation: slide-in 0.25s ease;
}

@keyframes slide-in {
  from { transform: translateX(100%); }
  to { transform: translateX(0); }
}

.drawer__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--space-md) var(--space-lg);
  border-bottom: 1px solid var(--color-border);
}

.drawer__title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
}

.drawer__close {
  border: none;
  background: none;
  font-size: 20px;
  color: var(--color-text-secondary);
  cursor: pointer;
  line-height: 1;
}

.drawer__close:hover {
  color: var(--color-text);
}

.drawer__body {
  flex: 1;
  overflow-y: auto;
  padding: var(--space-lg);
}

.drawer__footer {
  display: flex;
  justify-content: flex-end;
  padding: var(--space-md) var(--space-lg);
  border-top: 1px solid var(--color-border);
}

.desc-list {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  margin: 0;
}

.desc-item {
  display: flex;
  gap: var(--space-md);
}

.desc-item dt {
  width: 80px;
  flex-shrink: 0;
  color: var(--color-text-secondary);
}

.desc-item dd {
  margin: 0;
  word-break: break-all;
}

.desc-item--full {
  flex-direction: column;
  gap: var(--space-xs);
}

.desc-item--full dt {
  width: auto;
}

.detail-box {
  padding: var(--space-md);
  background: var(--color-gray-light);
  border-radius: var(--radius-md);
  line-height: 1.6;
}
</style>
