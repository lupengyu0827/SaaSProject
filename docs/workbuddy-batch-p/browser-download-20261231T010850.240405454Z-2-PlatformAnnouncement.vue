<template>
  <div class="announcement-page">
    <!-- 页头 -->
    <header class="page-header">
      <div>
        <h1 class="page-header__title">平台公告</h1>
        <p class="page-header__desc">管理面向商家的平台公告，支持新建、编辑、发布与下线</p>
      </div>
      <button class="btn btn--primary" @click="openEditModal(null)">新建公告</button>
    </header>

    <!-- 筛选区 -->
    <section class="card filter-card">
      <div class="filter-grid">
        <div class="field">
          <label class="field__label">公告标题</label>
          <input
            v-model.trim="filters.title"
            class="field__control"
            type="text"
            placeholder="请输入标题关键词"
            @keyup.enter="onSearch"
          />
        </div>
        <div class="field">
          <label class="field__label">公告范围</label>
          <select v-model="filters.scopeType" class="field__control">
            <option value="">全部范围</option>
            <option v-for="s in scopeTypeOptions" :key="s.value" :value="s.value">{{ s.label }}</option>
          </select>
        </div>
        <div class="field">
          <label class="field__label">状态</label>
          <select v-model="filters.status" class="field__control">
            <option value="">全部状态</option>
            <option v-for="s in statusOptions" :key="s.value" :value="s.value">{{ s.label }}</option>
          </select>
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
        <p class="state-block__title">暂无符合条件的公告</p>
        <p class="state-block__text">可调整筛选条件，或点击右上角「新建公告」创建</p>
        <button class="btn btn--default" @click="onReset">重置筛选</button>
      </div>

      <!-- 数据表格 -->
      <template v-else>
        <div class="table-wrapper">
          <table class="data-table">
            <thead>
              <tr>
                <th class="col-title">标题</th>
                <th>公告范围</th>
                <th>状态</th>
                <th>发布时间</th>
                <th>发布人</th>
                <th class="col-actions">操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in list" :key="row.id">
                <td class="col-title">
                  <span class="cell-strong title-ellipsis" :title="row.title">{{ row.title }}</span>
                </td>
                <td>{{ scopeDesc(row) }}</td>
                <td>
                  <span class="badge" :class="'badge--' + row.status">{{ statusLabel(row.status) }}</span>
                </td>
                <td>{{ row.publishTime || '--' }}</td>
                <td>{{ row.publisher }}</td>
                <td class="col-actions">
                  <button
                    v-if="row.status === 'draft' || row.status === 'offline'"
                    class="btn btn--link"
                    @click="openEditModal(row)"
                  >
                    编辑
                  </button>
                  <button
                    v-if="row.status === 'draft' || row.status === 'offline'"
                    class="btn btn--link"
                    @click="publishAnnouncement(row)"
                  >
                    发布
                  </button>
                  <button
                    v-if="row.status === 'published'"
                    class="btn btn--link btn--link-danger"
                    @click="openOfflineConfirm(row)"
                  >
                    下线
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

    <!-- 新建 / 编辑公告弹窗 -->
    <div v-if="editVisible" class="modal-mask" @click.self="closeEditModal">
      <div class="modal modal--lg">
        <header class="modal__header">
          <h3 class="modal__title">{{ editingId ? '编辑公告' : '新建公告' }}</h3>
          <button class="modal__close" @click="closeEditModal">×</button>
        </header>
        <div class="modal__body">
          <div class="field">
            <label class="field__label field__label--required">公告标题</label>
            <input
              v-model.trim="form.title"
              class="field__control"
              :class="{ 'field__control--error': formErrors.title }"
              type="text"
              maxlength="50"
              placeholder="请输入公告标题（不超过 50 字）"
            />
            <p v-if="formErrors.title" class="field__error">{{ formErrors.title }}</p>
          </div>
          <div class="field">
            <label class="field__label field__label--required">公告内容</label>
            <textarea
              v-model.trim="form.content"
              class="field__control field__control--textarea"
              :class="{ 'field__control--error': formErrors.content }"
              rows="6"
              maxlength="2000"
              placeholder="请输入公告内容"
            ></textarea>
            <p v-if="formErrors.content" class="field__error">{{ formErrors.content }}</p>
          </div>
          <div class="field">
            <label class="field__label field__label--required">发布范围</label>
            <div class="radio-group">
              <label v-for="s in scopeTypeOptions" :key="s.value" class="radio-item">
                <input v-model="form.scopeType" type="radio" name="scopeType" :value="s.value" @change="onScopeTypeChange" />
                <span>{{ s.label }}</span>
              </label>
            </div>
            <p v-if="formErrors.scopeType" class="field__error">{{ formErrors.scopeType }}</p>
          </div>
          <!-- 指定套餐 -->
          <div v-if="form.scopeType === 'plan'" class="field">
            <label class="field__label field__label--required">选择套餐</label>
            <div class="checkbox-group">
              <label v-for="p in planOptions" :key="p" class="checkbox-item">
                <input v-model="form.targetPlans" type="checkbox" :value="p" />
                <span>{{ p }}</span>
              </label>
            </div>
            <p v-if="formErrors.targets" class="field__error">{{ formErrors.targets }}</p>
          </div>
          <!-- 指定商家 -->
          <div v-if="form.scopeType === 'merchant'" class="field">
            <label class="field__label field__label--required">选择商家</label>
            <div class="checkbox-group checkbox-group--grid">
              <label v-for="m in merchantOptions" :key="m" class="checkbox-item">
                <input v-model="form.targetMerchants" type="checkbox" :value="m" />
                <span>{{ m }}</span>
              </label>
            </div>
            <p v-if="formErrors.targets" class="field__error">{{ formErrors.targets }}</p>
          </div>
        </div>
        <footer class="modal__footer">
          <button class="btn btn--default" @click="closeEditModal">取消</button>
          <button class="btn btn--primary" :disabled="submitting" @click="submitForm">
            {{ submitting ? '保存中...' : '保存' }}
          </button>
        </footer>
      </div>
    </div>

    <!-- 下线二次确认弹窗 -->
    <div v-if="offlineConfirm.visible" class="modal-mask" @click.self="closeOfflineConfirm">
      <div class="modal modal--sm">
        <header class="modal__header">
          <h3 class="modal__title">下线公告</h3>
          <button class="modal__close" @click="closeOfflineConfirm">×</button>
        </header>
        <div class="modal__body">
          <p class="confirm-text">
            确定下线公告「{{ offlineConfirm.target?.title }}」吗？下线后商家端将不再展示该公告。
          </p>
        </div>
        <footer class="modal__footer">
          <button class="btn btn--default" @click="closeOfflineConfirm">取消</button>
          <button
            class="btn btn--danger"
            :disabled="offlineConfirm.submitting"
            @click="submitOffline"
          >
            {{ offlineConfirm.submitting ? '处理中...' : '确定下线' }}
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
type ScopeType = 'all' | 'plan' | 'merchant'
type AnnouncementStatus = 'draft' | 'published' | 'offline'

interface Announcement {
  id: number
  title: string
  content: string
  scopeType: ScopeType
  targetPlans: string[]
  targetMerchants: string[]
  status: AnnouncementStatus
  publishTime: string // YYYY-MM-DD HH:mm，草稿为 ''
  publisher: string
  createTime: string
}

interface AnnouncementQuery {
  title: string
  scopeType: '' | ScopeType
  status: '' | AnnouncementStatus
  page: number
  pageSize: number
}

/* ==================== 常量 ==================== */
const scopeTypeOptions: { value: ScopeType; label: string }[] = [
  { value: 'all', label: '全部商家' },
  { value: 'plan', label: '指定套餐' },
  { value: 'merchant', label: '指定商家' },
]
const statusOptions: { value: AnnouncementStatus; label: string }[] = [
  { value: 'draft', label: '草稿' },
  { value: 'published', label: '已发布' },
  { value: 'offline', label: '已下线' },
]
const planOptions = ['体验版', '基础版', '专业版', '旗舰版']
const merchantOptions = ['云帆科技', '星辰餐饮', '优选便利', '蓝海商贸', '麦田烘焙', '悦读书店', '绿源生鲜', '极速物流']
const pageSizeOptions = [10, 20, 50]

/* ==================== 工具函数 ==================== */
function pad(n: number): string {
  return String(n).padStart(2, '0')
}

function formatMinute(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function statusLabel(s: AnnouncementStatus): string {
  return statusOptions.find((o) => o.value === s)?.label ?? s
}

function scopeDesc(row: Announcement): string {
  if (row.scopeType === 'all') return '全部商家'
  if (row.scopeType === 'plan') return `套餐：${row.targetPlans.join('、')}`
  if (row.targetMerchants.length > 2) {
    return `商家：${row.targetMerchants.slice(0, 2).join('、')} 等 ${row.targetMerchants.length} 家`
  }
  return `商家：${row.targetMerchants.join('、')}`
}

/* ==================== Mock 数据与模拟接口 ==================== */
function buildMockData(): Announcement[] {
  const titles = [
    '系统例行维护通知', '新功能「数据看板」上线公告', '春节期间服务安排说明', '支付通道升级完成通知',
    '平台服务协议更新提醒', '套餐价格调整预告', '安全策略升级通知', '客服工作时间调整公告',
    '「会员营销」功能内测招募', '关于规范店铺信息的要求', '接口调用频率限制调整', '年中大促活动资源开放',
    '数据备份策略优化说明', '新版商家后台切换通知', '违规店铺处理规则更新', '积分体系上线预告',
    '物流对接功能开放申请', '关于发票开具流程的调整', '平台等级权益升级公告', '移动端 App 更新通知',
    '消息推送服务升级', '经营数据分析报告上线', '服务商入驻通道开放', '评价管理功能优化',
    '关于账号安全的温馨提示', '双十一活动报名启动', '内容审核规则更新', '退款流程优化说明',
    '商家培训直播安排', '存储空间扩容公告', '多门店管理功能上线', '老版本接口下线通知',
  ]
  const publishers = ['系统管理员', '张伟', '李娜', '运营专员']
  const statuses: AnnouncementStatus[] = ['draft', 'published', 'published', 'published', 'offline', 'published']
  const list: Announcement[] = []
  for (let i = 0; i < titles.length; i++) {
    const status = statuses[i % statuses.length]
    const scopeType: ScopeType = i % 5 === 0 ? 'all' : i % 5 === 1 ? 'plan' : i % 5 === 2 ? 'merchant' : i % 5 === 3 ? 'all' : 'plan'
    const created = new Date(Date.now() - (titles.length - i) * 2 * 86400000)
    const published = new Date(created.getTime() + 3600000)
    list.push({
      id: i + 1,
      title: titles[i],
      content: `尊敬的商家用户：您好！关于「${titles[i]}」的详细说明如下：本次调整旨在提升平台服务质量，请各位商家及时关注并按指引完成相关操作。如有疑问请联系平台客服。`,
      scopeType,
      targetPlans: scopeType === 'plan' ? planOptions.slice(0, (i % 3) + 1) : [],
      targetMerchants: scopeType === 'merchant' ? merchantOptions.slice(0, (i % 4) + 2) : [],
      status,
      publishTime: status === 'draft' ? '' : formatMinute(published),
      publisher: publishers[i % publishers.length],
      createTime: formatMinute(created),
    })
  }
  return list.sort((a, b) => b.id - a.id)
}

const mockDatabase = buildMockData()
let mockIdSeed = mockDatabase.length

/**
 * TODO: 对接真实接口
 * GET /api/admin/announcements
 * 请求参数: title, scopeType, status, page, pageSize
 * 响应结构: { list: Announcement[], total: number }
 * 当前为前端 Mock 实现，联调时替换为真实请求（建议使用封装的 request 实例）。
 */
function mockFetchAnnouncements(query: AnnouncementQuery): Promise<{ list: Announcement[]; total: number }> {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      // 模拟约 10% 概率的接口异常，用于演示错误状态与重试，联调后删除
      if (Math.random() < 0.1) {
        reject(new Error('mock network error'))
        return
      }
      let result = mockDatabase.slice()
      if (query.title) {
        const kw = query.title.toLowerCase()
        result = result.filter((r) => r.title.toLowerCase().includes(kw))
      }
      if (query.scopeType) result = result.filter((r) => r.scopeType === query.scopeType)
      if (query.status) result = result.filter((r) => r.status === query.status)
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
  title: '',
  scopeType: '' as '' | ScopeType,
  status: '' as '' | AnnouncementStatus,
})

const filters = reactive(defaultFilters())
const list = ref<Announcement[]>([])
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
    const res = await mockFetchAnnouncements({ ...filters, page: page.value, pageSize: pageSize.value })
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

/* ==================== 新建 / 编辑弹窗 ==================== */
const editVisible = ref(false)
const editingId = ref<number | null>(null)
const submitting = ref(false)

const defaultForm = () => ({
  title: '',
  content: '',
  scopeType: '' as '' | ScopeType,
  targetPlans: [] as string[],
  targetMerchants: [] as string[],
})

const form = reactive(defaultForm())
const formErrors = reactive({ title: '', content: '', scopeType: '', targets: '' })

function resetFormErrors() {
  formErrors.title = ''
  formErrors.content = ''
  formErrors.scopeType = ''
  formErrors.targets = ''
}

function openEditModal(row: Announcement | null) {
  resetFormErrors()
  if (row) {
    editingId.value = row.id
    Object.assign(form, {
      title: row.title,
      content: row.content,
      scopeType: row.scopeType,
      targetPlans: [...row.targetPlans],
      targetMerchants: [...row.targetMerchants],
    })
  } else {
    editingId.value = null
    Object.assign(form, defaultForm())
  }
  editVisible.value = true
}

function closeEditModal() {
  if (submitting.value) return
  editVisible.value = false
}

function onScopeTypeChange() {
  form.targetPlans = []
  form.targetMerchants = []
  formErrors.targets = ''
}

function validateForm(): boolean {
  resetFormErrors()
  let valid = true
  if (!form.title) {
    formErrors.title = '请输入公告标题'
    valid = false
  } else if (form.title.length > 50) {
    formErrors.title = '标题不能超过 50 字'
    valid = false
  }
  if (!form.content) {
    formErrors.content = '请输入公告内容'
    valid = false
  } else if (form.content.length > 2000) {
    formErrors.content = '内容不能超过 2000 字'
    valid = false
  }
  if (!form.scopeType) {
    formErrors.scopeType = '请选择发布范围'
    valid = false
  } else if (form.scopeType === 'plan' && form.targetPlans.length === 0) {
    formErrors.targets = '请至少选择一个套餐'
    valid = false
  } else if (form.scopeType === 'merchant' && form.targetMerchants.length === 0) {
    formErrors.targets = '请至少选择一个商家'
    valid = false
  }
  return valid
}

async function submitForm() {
  if (!validateForm()) return
  submitting.value = true
  try {
    if (editingId.value) {
      // TODO: 对接真实接口 PUT /api/admin/announcements/{id}，参数: { title, content, scopeType, targetPlans, targetMerchants }
      await mockWriteApi()
      const target = mockDatabase.find((a) => a.id === editingId.value)
      if (target) {
        target.title = form.title
        target.content = form.content
        target.scopeType = form.scopeType as ScopeType
        target.targetPlans = [...form.targetPlans]
        target.targetMerchants = [...form.targetMerchants]
      }
      showToast('公告已更新')
    } else {
      // TODO: 对接真实接口 POST /api/admin/announcements，参数: { title, content, scopeType, targetPlans, targetMerchants }
      await mockWriteApi()
      mockDatabase.unshift({
        id: ++mockIdSeed,
        title: form.title,
        content: form.content,
        scopeType: form.scopeType as ScopeType,
        targetPlans: [...form.targetPlans],
        targetMerchants: [...form.targetMerchants],
        status: 'draft',
        publishTime: '',
        publisher: '当前用户', // TODO: 联调后由后端返回真实发布人
        createTime: formatMinute(new Date()),
      })
      showToast('公告已保存为草稿')
    }
    editVisible.value = false
    fetchList()
  } catch {
    showToast('保存失败，请稍后重试', 'error')
  } finally {
    submitting.value = false
  }
}

/* ==================== 发布 ==================== */
async function publishAnnouncement(row: Announcement) {
  try {
    // TODO: 对接真实接口 POST /api/admin/announcements/{id}/publish
    await mockWriteApi()
    row.status = 'published'
    row.publishTime = formatMinute(new Date())
    showToast(`公告「${row.title}」已发布`)
  } catch {
    showToast('发布失败，请稍后重试', 'error')
  }
}

/* ==================== 下线二次确认 ==================== */
const offlineConfirm = reactive({
  visible: false,
  target: null as Announcement | null,
  submitting: false,
})

function openOfflineConfirm(row: Announcement) {
  offlineConfirm.target = row
  offlineConfirm.visible = true
}

function closeOfflineConfirm() {
  if (offlineConfirm.submitting) return
  offlineConfirm.visible = false
}

async function submitOffline() {
  if (!offlineConfirm.target) return
  offlineConfirm.submitting = true
  try {
    // TODO: 对接真实接口 POST /api/admin/announcements/{id}/offline
    await mockWriteApi()
    offlineConfirm.target.status = 'offline'
    showToast(`公告「${offlineConfirm.target.title}」已下线`)
    offlineConfirm.visible = false
  } catch {
    showToast('下线失败，请稍后重试', 'error')
  } finally {
    offlineConfirm.submitting = false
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
.announcement-page {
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

.announcement-page *,
.announcement-page *::before,
.announcement-page *::after {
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

.field__control--textarea {
  resize: vertical;
  min-height: 120px;
  font-family: inherit;
  line-height: 1.6;
}

.field__control--error {
  border-color: var(--color-danger);
}

.field__control--error:focus {
  border-color: var(--color-danger);
  box-shadow: 0 0 0 3px var(--color-danger-light);
}

.field__error {
  margin: 0;
  font-size: 12px;
  color: var(--color-danger);
}

.filter-actions {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-sm);
  margin-top: var(--space-md);
}

/* ==================== 单选 / 多选 ==================== */
.radio-group,
.checkbox-group {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-md);
}

.checkbox-group--grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
  gap: var(--space-sm);
}

.radio-item,
.checkbox-item {
  display: inline-flex;
  align-items: center;
  gap: var(--space-xs);
  cursor: pointer;
}

.radio-item input,
.checkbox-item input {
  accent-color: var(--color-primary);
  width: 14px;
  height: 14px;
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

.cell-strong {
  font-weight: 600;
}

.col-title {
  white-space: normal;
  min-width: 200px;
  max-width: 320px;
}

.title-ellipsis {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.col-actions {
  display: flex;
  gap: var(--space-md);
}

/* ==================== 状态标识 ==================== */
.badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 500;
}

.badge--draft {
  background: var(--color-gray-light);
  color: var(--color-text-secondary);
}

.badge--published {
  background: var(--color-success-light);
  color: var(--color-success);
}

.badge--offline {
  background: var(--color-warning-light);
  color: var(--color-warning);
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
  max-height: calc(100vh - 96px);
  overflow-y: auto;
  background: var(--color-surface);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-lg);
}

.modal--sm {
  width: 400px;
}

.modal--lg {
  width: 560px;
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
