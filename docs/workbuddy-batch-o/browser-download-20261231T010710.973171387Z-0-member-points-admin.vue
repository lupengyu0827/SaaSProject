<template>
  <view class="page">
    <!-- ==================== 页面头部 ==================== -->
    <view class="page-header">
      <text class="page-title">会员与积分运营</text>
      <text class="page-subtitle">批O 商家端 · 会员等级 / 积分规则 / 积分调整</text>
    </view>

    <!-- ==================== 全局加载态 ==================== -->
    <view v-if="pageLoading" class="state-block">
      <view class="skeleton skeleton-tabs"></view>
      <view v-for="i in 3" :key="i" class="skeleton skeleton-card"></view>
      <text class="state-text">数据加载中...</text>
    </view>

    <!-- ==================== 全局错误态（含重试） ==================== -->
    <view v-else-if="pageError" class="state-block">
      <svg class="state-icon icon-error" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="12" cy="12" r="10" />
        <path d="M12 8v4" />
        <path d="M12 16h.01" />
      </svg>
      <text class="state-title">加载失败</text>
      <text class="state-text">{{ pageError }}</text>
      <button class="btn btn-primary btn-retry" :disabled="pageLoading" @click="loadPageData">
        <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M21 12a9 9 0 1 1-2.64-6.36" />
          <path d="M21 3v6h-6" />
        </svg>
        <text>重新加载</text>
      </button>
    </view>

    <!-- ==================== 主内容 ==================== -->
    <template v-else>
      <!-- Tab 切换 -->
      <view class="tabs">
        <view v-for="tab in tabs" :key="tab.key"
          :class="['tab-item', activeTab === tab.key && 'tab-item--active']"
          @click="activeTab = tab.key">
          <text>{{ tab.label }}</text>
        </view>
      </view>

      <!-- ==================== 模块一：会员等级规则 ==================== -->
      <scroll-view v-if="activeTab === 'level'" scroll-y class="tab-body">
        <view class="section">
          <view class="section-header">
            <view class="section-title-wrap">
              <text class="section-title">会员等级</text>
              <text class="section-desc">共 {{ levels.length }} 个等级，按门槛{{ thresholdType === 'amount' ? '金额' : '成长值' }}升序</text>
            </view>
            <button class="btn btn-primary btn-sm" @click="openLevelModal()">
              <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M12 5v14" />
                <path d="M5 12h14" />
              </svg>
              <text>新增等级</text>
            </button>
          </view>

          <!-- 门槛类型切换 -->
          <view class="seg-control">
            <view v-for="opt in thresholdTypeOptions" :key="opt.value"
              :class="['seg-item', thresholdType === opt.value && 'seg-item--active']"
              @click="thresholdType = opt.value">
              <text>{{ opt.label }}</text>
            </view>
          </view>

          <!-- 等级空状态 -->
          <view v-if="levels.length === 0" class="state-block state-block--inner">
            <svg class="state-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
            </svg>
            <text class="state-title">暂无会员等级</text>
            <text class="state-text">点击右上角「新增等级」创建第一个会员等级</text>
          </view>

          <!-- 等级列表 -->
          <view v-for="(level, index) in sortedLevels" :key="level.id" class="level-card">
            <view class="level-badge">
              <text class="level-badge-text">Lv.{{ index + 1 }}</text>
            </view>
            <view class="level-info">
              <view class="level-name-row">
                <text class="level-name">{{ level.name }}</text>
                <text class="level-discount">{{ level.discount }} 折</text>
              </view>
              <text class="level-threshold">
                {{ thresholdType === 'amount' ? '累计消费满' : '成长值满' }}
                {{ level.threshold }}{{ thresholdType === 'amount' ? ' 元' : '' }}
              </text>
              <text class="level-benefits">{{ level.benefits || '暂无权益说明' }}</text>
            </view>
            <view class="level-actions">
              <view class="icon-btn" @click="openLevelModal(level)">
                <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                  stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
                </svg>
              </view>
              <view class="icon-btn icon-btn--danger" @click="confirmDeleteLevel(level)">
                <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                  stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M3 6h18" />
                  <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
                  <path d="M10 11v6" />
                  <path d="M14 11v6" />
                </svg>
              </view>
            </view>
          </view>
        </view>
      </scroll-view>

      <!-- ==================== 模块二：积分规则 ==================== -->
      <scroll-view v-else-if="activeTab === 'rule'" scroll-y class="tab-body">
        <view class="section">
          <view class="section-header">
            <view class="section-title-wrap">
              <text class="section-title">积分规则</text>
              <text class="section-desc">配置积分的获取、抵扣与过期策略</text>
            </view>
          </view>

          <!-- 得积分比例 -->
          <view class="form-card">
            <text class="form-card-title">获取规则</text>
            <view class="form-item">
              <text class="form-label">消费得积分比例 <text class="required">*</text></text>
              <view class="input-suffix-wrap">
                <text class="input-prefix-text">每消费 1 元得</text>
                <input v-model="ruleForm.earnPerYuan" class="input input--inline" type="digit"
                  placeholder="如 1" @input="clearRuleError('earnPerYuan')" />
                <text class="input-suffix-text">积分</text>
              </view>
              <text v-if="ruleErrors.earnPerYuan" class="field-error">{{ ruleErrors.earnPerYuan }}</text>
            </view>
          </view>

          <!-- 抵扣规则 -->
          <view class="form-card">
            <text class="form-card-title">抵扣规则</text>
            <view class="form-item">
              <text class="form-label">积分抵扣比例 <text class="required">*</text></text>
              <view class="input-suffix-wrap">
                <input v-model="ruleForm.redeemPoints" class="input input--inline" type="number"
                  placeholder="如 100" @input="clearRuleError('redeemPoints')" />
                <text class="input-suffix-text">积分抵 1 元</text>
              </view>
              <text v-if="ruleErrors.redeemPoints" class="field-error">{{ ruleErrors.redeemPoints }}</text>
            </view>
            <view class="form-item">
              <text class="form-label">单笔抵扣上限 <text class="required">*</text></text>
              <view class="input-suffix-wrap">
                <text class="input-prefix-text">单笔订单金额最高可抵</text>
                <input v-model="ruleForm.maxDeductPercent" class="input input--inline" type="digit"
                  placeholder="0-100" @input="clearRuleError('maxDeductPercent')" />
                <text class="input-suffix-text">%</text>
              </view>
              <text v-if="ruleErrors.maxDeductPercent" class="field-error">{{ ruleErrors.maxDeductPercent }}</text>
            </view>
          </view>

          <!-- 过期规则 -->
          <view class="form-card">
            <text class="form-card-title">过期规则</text>
            <view class="form-item">
              <text class="form-label">积分有效期</text>
              <view class="seg-control seg-control--form">
                <view v-for="opt in expireModeOptions" :key="opt.value"
                  :class="['seg-item', ruleForm.expireMode === opt.value && 'seg-item--active']"
                  @click="switchExpireMode(opt.value)">
                  <text>{{ opt.label }}</text>
                </view>
              </view>
            </view>
            <view v-if="ruleForm.expireMode === 'days'" class="form-item">
              <text class="form-label">有效期天数 <text class="required">*</text></text>
              <view class="input-suffix-wrap">
                <text class="input-prefix-text">积分到账后</text>
                <input v-model="ruleForm.validDays" class="input input--inline" type="number"
                  placeholder="如 365" @input="clearRuleError('validDays')" />
                <text class="input-suffix-text">天内有效</text>
              </view>
              <text v-if="ruleErrors.validDays" class="field-error">{{ ruleErrors.validDays }}</text>
            </view>
            <view class="form-item">
              <text class="form-label">过期前提醒</text>
              <view class="input-suffix-wrap">
                <text class="input-prefix-text">过期前</text>
                <input v-model="ruleForm.remindDays" class="input input--inline" type="number"
                  placeholder="如 30，0 为不提醒" @input="clearRuleError('remindDays')" />
                <text class="input-suffix-text">天提醒客户</text>
              </view>
              <text v-if="ruleErrors.remindDays" class="field-error">{{ ruleErrors.remindDays }}</text>
            </view>
          </view>

          <!-- 保存反馈（内联） -->
          <view v-if="ruleSaveMsg" :class="['save-msg', ruleSaveOk ? 'save-msg--ok' : 'save-msg--fail']">
            <svg v-if="ruleSaveOk" class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M20 6 9 17l-5-5" />
            </svg>
            <svg v-else class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="10" />
              <path d="M12 8v4" />
              <path d="M12 16h.01" />
            </svg>
            <text>{{ ruleSaveMsg }}</text>
          </view>

          <button class="btn btn-primary btn-block" :disabled="ruleSaving" @click="savePointsRule">
            <text v-if="ruleSaving">保存中...</text>
            <text v-else>保存积分规则</text>
          </button>
        </view>
      </scroll-view>

      <!-- ==================== 模块三：手动调整积分 ==================== -->
      <scroll-view v-else scroll-y class="tab-body">
        <view class="section">
          <view class="section-header">
            <view class="section-title-wrap">
              <text class="section-title">手动调整积分</text>
              <text class="section-desc">为指定客户增加或扣减积分</text>
            </view>
          </view>

          <!-- 调整表单 -->
          <view class="form-card">
            <!-- 选择客户 -->
            <view class="form-item">
              <text class="form-label">选择客户 <text class="required">*</text></text>
              <view class="customer-picker">
                <view class="customer-input-wrap">
                  <svg class="icon icon--prefix" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                    stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <circle cx="11" cy="11" r="8" />
                    <path d="m21 21-4.35-4.35" />
                  </svg>
                  <input v-model="customerKeyword" class="input input--with-icon" type="text"
                    placeholder="搜索客户姓名 / 手机号" @focus="customerDropdownVisible = true"
                    @input="onCustomerSearch" />
                  <view v-if="adjustForm.customerId" class="icon-btn icon-btn--clear" @click="clearSelectedCustomer">
                    <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                      stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M18 6 6 18" />
                      <path d="M6 6l12 12" />
                    </svg>
                  </view>
                </view>
                <!-- 下拉候选 -->
                <view v-if="customerDropdownVisible" class="customer-dropdown">
                  <view v-if="filteredCustomers.length === 0" class="customer-empty">
                    <text>未找到匹配客户</text>
                  </view>
                  <view v-for="c in filteredCustomers" :key="c.id" class="customer-option" @click="selectCustomer(c)">
                    <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                      stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                      <circle cx="12" cy="7" r="4" />
                    </svg>
                    <view class="customer-option-info">
                      <text class="customer-option-name">{{ c.name }}</text>
                      <text class="customer-option-phone">{{ c.phone }}</text>
                    </view>
                    <text class="customer-option-balance">{{ c.balance }} 积分</text>
                  </view>
                </view>
              </view>
              <text v-if="adjustErrors.customerId" class="field-error">{{ adjustErrors.customerId }}</text>
              <!-- 已选客户余额 -->
              <view v-if="selectedCustomer" class="selected-customer">
                <text class="selected-customer-name">{{ selectedCustomer.name }}</text>
                <text class="selected-customer-balance">当前余额：{{ selectedCustomer.balance }} 积分</text>
              </view>
            </view>

            <!-- 增减切换 -->
            <view class="form-item">
              <text class="form-label">调整类型 <text class="required">*</text></text>
              <view class="seg-control seg-control--form">
                <view :class="['seg-item', adjustForm.type === 'add' && 'seg-item--active']"
                  @click="switchAdjustType('add')">
                  <text>增加积分</text>
                </view>
                <view :class="['seg-item', adjustForm.type === 'subtract' && 'seg-item--active']"
                  @click="switchAdjustType('subtract')">
                  <text>扣减积分</text>
                </view>
              </view>
            </view>

            <!-- 数量 -->
            <view class="form-item">
              <text class="form-label">调整数量 <text class="required">*</text></text>
              <view class="input-suffix-wrap">
                <input v-model="adjustForm.amount" class="input input--inline" type="number"
                  placeholder="请输入正整数" @input="clearAdjustError('amount')" />
                <text class="input-suffix-text">积分</text>
              </view>
              <text v-if="adjustErrors.amount" class="field-error">{{ adjustErrors.amount }}</text>
            </view>

            <!-- 调整原因 -->
            <view class="form-item">
              <text class="form-label">调整原因 <text class="required">*</text></text>
              <textarea v-model="adjustForm.reason" class="textarea" maxlength="50"
                placeholder="请填写调整原因（2-50 字），将记录到调整日志" @input="clearAdjustError('reason')" />
              <view class="textarea-footer">
                <text v-if="adjustErrors.reason" class="field-error">{{ adjustErrors.reason }}</text>
                <text class="textarea-count">{{ adjustForm.reason.length }}/50</text>
              </view>
            </view>

            <button class="btn btn-primary btn-block" :disabled="adjustSubmitting" @click="submitAdjust">
              <text v-if="adjustSubmitting">提交中...</text>
              <text v-else>提交调整</text>
            </button>
          </view>

          <!-- 调整记录 -->
          <view class="section-header section-header--records">
            <view class="section-title-wrap">
              <text class="section-title">调整记录</text>
              <text class="section-desc">共 {{ adjustRecords.length }} 条</text>
            </view>
          </view>

          <!-- 记录空状态 -->
          <view v-if="adjustRecords.length === 0" class="state-block state-block--inner">
            <svg class="state-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <path d="M14 2v6h6" />
              <path d="M9 15h6" />
              <path d="M9 11h2" />
            </svg>
            <text class="state-title">暂无调整记录</text>
            <text class="state-text">提交一次积分调整后，记录会实时显示在这里</text>
          </view>

          <!-- 记录列表 -->
          <view v-for="record in adjustRecords" :key="record.id" class="record-card">
            <view class="record-head">
              <text class="record-customer">{{ record.customerName }}</text>
              <text :class="['record-amount', record.type === 'add' ? 'record-amount--add' : 'record-amount--subtract']">
                {{ record.type === 'add' ? '+' : '-' }}{{ record.amount }}
              </text>
            </view>
            <view class="record-row">
              <text class="record-label">余额变化</text>
              <text class="record-value">{{ record.beforeBalance }} → {{ record.afterBalance }}</text>
            </view>
            <view class="record-row">
              <text class="record-label">调整原因</text>
              <text class="record-value">{{ record.reason }}</text>
            </view>
            <view class="record-footer">
              <text class="record-meta">操作人：{{ record.operator }}</text>
              <text class="record-meta">{{ record.time }}</text>
            </view>
          </view>
        </view>
      </scroll-view>
    </template>

    <!-- ==================== 等级新增/编辑弹窗 ==================== -->
    <view v-if="levelModalVisible" class="modal-mask" @click="closeLevelModal">
      <view class="modal" @click.stop>
        <view class="modal-header">
          <text class="modal-title">{{ editingLevelId ? '编辑等级' : '新增等级' }}</text>
          <view class="icon-btn" @click="closeLevelModal">
            <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M18 6 6 18" />
              <path d="M6 6l12 12" />
            </svg>
          </view>
        </view>

        <scroll-view scroll-y class="modal-body">
          <view class="form-item">
            <text class="form-label">等级名称 <text class="required">*</text></text>
            <input v-model="levelForm.name" class="input" type="text" maxlength="12"
              placeholder="如：金卡会员" @input="clearLevelError('name')" />
            <text v-if="levelErrors.name" class="field-error">{{ levelErrors.name }}</text>
          </view>

          <view class="form-item">
            <text class="form-label">
              门槛（{{ thresholdType === 'amount' ? '累计消费金额' : '成长值' }}）
              <text class="required">*</text>
            </text>
            <view class="input-suffix-wrap">
              <input v-model="levelForm.threshold" class="input input--inline" type="digit"
                placeholder="非负数，不可与其他等级重复" @input="clearLevelError('threshold')" />
              <text class="input-suffix-text">{{ thresholdType === 'amount' ? '元' : '点' }}</text>
            </view>
            <text v-if="levelErrors.threshold" class="field-error">{{ levelErrors.threshold }}</text>
          </view>

          <view class="form-item">
            <text class="form-label">会员折扣 <text class="required">*</text></text>
            <view class="input-suffix-wrap">
              <input v-model="levelForm.discount" class="input input--inline" type="digit"
                placeholder="0-10，如 9.5（10 为无折扣）" @input="clearLevelError('discount')" />
              <text class="input-suffix-text">折</text>
            </view>
            <text v-if="levelErrors.discount" class="field-error">{{ levelErrors.discount }}</text>
          </view>

          <view class="form-item">
            <text class="form-label">权益说明</text>
            <textarea v-model="levelForm.benefits" class="textarea" maxlength="50"
              placeholder="选填，如：生日双倍积分、免运费" />
          </view>
        </scroll-view>

        <view class="modal-footer">
          <button class="btn btn-ghost" :disabled="levelSaving" @click="closeLevelModal">取消</button>
          <button class="btn btn-primary" :disabled="levelSaving" @click="saveLevel">
            <text v-if="levelSaving">保存中...</text>
            <text v-else>保存</text>
          </button>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'

/* =====================================================================
 * 类型定义
 * ===================================================================== */

/** 门槛类型：累计消费金额 / 成长值 */
type ThresholdType = 'amount' | 'growth'

/** 会员等级 */
interface MemberLevel {
  id: string
  /** 等级名称 */
  name: string
  /** 门槛值（金额或成长值，含义取决于全局 thresholdType） */
  threshold: number
  /** 折扣，0-10，10 表示无折扣 */
  discount: number
  /** 权益说明 */
  benefits: string
}

/** 等级表单（输入态，数字字段以字符串承载） */
interface LevelForm {
  name: string
  threshold: string
  discount: string
  benefits: string
}

/** 积分规则 */
interface PointsRule {
  /** 每消费 1 元获得的积分数 */
  earnPerYuan: number
  /** 多少积分抵 1 元 */
  redeemPoints: number
  /** 单笔抵扣上限百分比 0-100 */
  maxDeductPercent: number
  /** 有效期模式：days-按天有效 / never-永久有效 */
  expireMode: 'days' | 'never'
  /** 有效期天数（正整数） */
  validDays: number
  /** 过期前提醒天数（0 表示不提醒） */
  remindDays: number
}

/** 积分规则表单（字符串态） */
interface RuleForm {
  earnPerYuan: string
  redeemPoints: string
  maxDeductPercent: string
  expireMode: 'days' | 'never'
  validDays: string
  remindDays: string
}

/** 客户 */
interface Customer {
  id: string
  name: string
  phone: string
  /** 当前积分余额 */
  balance: number
}

/** 调整类型 */
type AdjustType = 'add' | 'subtract'

/** 调整表单 */
interface AdjustForm {
  customerId: string
  type: AdjustType
  amount: string
  reason: string
}

/** 积分调整记录 */
interface AdjustRecord {
  id: string
  customerId: string
  customerName: string
  type: AdjustType
  amount: number
  beforeBalance: number
  afterBalance: number
  reason: string
  operator: string
  time: string
}

/** Tab 项 */
interface TabItem {
  key: 'level' | 'rule' | 'adjust'
  label: string
}

/* =====================================================================
 * Mock 数据 & 模拟请求
 * ===================================================================== */

/**
 * 模拟请求失败率：0 = 永不失败。
 * 调试「错误态 + 重试」时可临时改为 1（必失败）或 0.3（30% 失败）。
 * TODO: 联调真实接口后移除该模拟层。
 */
const MOCK_FAIL_RATE = 0

/** 模拟异步请求，统一承载加载/失败逻辑 */
function mockRequest<T>(data: T, ms = 600): Promise<T> {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      if (MOCK_FAIL_RATE > 0 && Math.random() < MOCK_FAIL_RATE) {
        reject(new Error('网络异常，请稍后重试'))
      } else {
        resolve(data)
      }
    }, ms)
  })
}

// TODO: 对接接口 GET /api/member/levels —— 获取会员等级列表
const mockLevels: MemberLevel[] = [
  { id: 'lv1', name: '普通会员', threshold: 0, discount: 10, benefits: '注册即享，消费累计积分' },
  { id: 'lv2', name: '银卡会员', threshold: 1000, discount: 9.5, benefits: '生日双倍积分' },
  { id: 'lv3', name: '金卡会员', threshold: 5000, discount: 9, benefits: '生日双倍积分、专属客服' },
  { id: 'lv4', name: '黑金会员', threshold: 20000, discount: 8.5, benefits: '全场包邮、新品优先购、专属客服' }
]

// TODO: 对接接口 GET /api/points/rule —— 获取积分规则
const mockRule: PointsRule = {
  earnPerYuan: 1,
  redeemPoints: 100,
  maxDeductPercent: 50,
  expireMode: 'days',
  validDays: 365,
  remindDays: 30
}

// TODO: 对接接口 GET /api/customers?keyword=xxx —— 客户搜索（支持关键词）
const mockCustomers: Customer[] = [
  { id: 'c001', name: '张晓雨', phone: '138****2201', balance: 860 },
  { id: 'c002', name: '李浩然', phone: '139****5872', balance: 1520 },
  { id: 'c003', name: '王梓萱', phone: '137****9034', balance: 320 },
  { id: 'c004', name: '刘子墨', phone: '150****6688', balance: 2680 },
  { id: 'c005', name: '陈雨桐', phone: '186****1155', balance: 95 }
]

// TODO: 对接接口 GET /api/points/adjust-records —— 获取积分调整记录列表
const mockRecords: AdjustRecord[] = [
  {
    id: 'r001',
    customerId: 'c002',
    customerName: '李浩然',
    type: 'add',
    amount: 200,
    beforeBalance: 1320,
    afterBalance: 1520,
    reason: '618 活动补偿',
    operator: '店长-小王',
    time: '2025-06-18 14:32'
  }
]

/* =====================================================================
 * 通用状态
 * ===================================================================== */

const tabs: TabItem[] = [
  { key: 'level', label: '会员等级' },
  { key: 'rule', label: '积分规则' },
  { key: 'adjust', label: '积分调整' }
]
const activeTab = ref<TabItem['key']>('level')

const pageLoading = ref(true)
const pageError = ref('')

/** 当前操作人（mock） */
const currentOperator = '店长-小王'

/** 生成唯一 id（mock 场景够用，真实环境由后端返回） */
function genId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.floor(Math.random() * 1000)}`
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`
}

function formatTime(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`
}

/** 页面初始化数据加载 */
async function loadPageData(): Promise<void> {
  pageLoading.value = true
  pageError.value = ''
  try {
    const [levelData, ruleData, , recordData] = await Promise.all([
      mockRequest(mockLevels),
      mockRequest(mockRule),
      mockRequest(mockCustomers),
      mockRequest(mockRecords)
    ])
    levels.value = levelData.map(item => ({ ...item }))
    customers.value = mockCustomers.map(item => ({ ...item }))
    adjustRecords.value = recordData.map(item => ({ ...item }))
    fillRuleForm(ruleData)
  } catch (e) {
    pageError.value = e instanceof Error ? e.message : '数据加载失败，请检查网络后重试'
  } finally {
    pageLoading.value = false
  }
}

onMounted(() => {
  loadPageData()
})

/* =====================================================================
 * 模块一：会员等级规则
 * ===================================================================== */

const levels = ref<MemberLevel[]>([])

/** 门槛类型（全局：整个等级体系使用同一种门槛口径） */
const thresholdType = ref<ThresholdType>('amount')
const thresholdTypeOptions: { value: ThresholdType; label: string }[] = [
  { value: 'amount', label: '按累计消费金额' },
  { value: 'growth', label: '按成长值' }
]

/** 按门槛升序展示，保证列表始终递增 */
const sortedLevels = computed<MemberLevel[]>(() =>
  [...levels.value].sort((a, b) => a.threshold - b.threshold)
)

const levelModalVisible = ref(false)
const editingLevelId = ref<string>('')
const levelSaving = ref(false)

const levelForm = reactive<LevelForm>({
  name: '',
  threshold: '',
  discount: '',
  benefits: ''
})

const levelErrors = reactive<Record<'name' | 'threshold' | 'discount', string>>({
  name: '',
  threshold: '',
  discount: ''
})

function clearLevelError(field: keyof typeof levelErrors): void {
  levelErrors[field] = ''
}

/** 打开新增 / 编辑弹窗 */
function openLevelModal(level?: MemberLevel): void {
  if (level) {
    editingLevelId.value = level.id
    levelForm.name = level.name
    levelForm.threshold = String(level.threshold)
    levelForm.discount = String(level.discount)
    levelForm.benefits = level.benefits
  } else {
    editingLevelId.value = ''
    levelForm.name = ''
    levelForm.threshold = ''
    levelForm.discount = ''
    levelForm.benefits = ''
  }
  levelErrors.name = ''
  levelErrors.threshold = ''
  levelErrors.discount = ''
  levelModalVisible.value = true
}

function closeLevelModal(): void {
  if (levelSaving.value) return
  levelModalVisible.value = false
}

/** 等级表单校验：名称必填、门槛非负且不重复（递增）、折扣 0-10 */
function validateLevelForm(): boolean {
  let valid = true

  const name = levelForm.name.trim()
  if (!name) {
    levelErrors.name = '等级名称不能为空'
    valid = false
  } else {
    levelErrors.name = ''
  }

  const threshold = Number(levelForm.threshold)
  if (levelForm.threshold.trim() === '') {
    levelErrors.threshold = '请输入门槛值'
    valid = false
  } else if (isNaN(threshold) || threshold < 0) {
    levelErrors.threshold = '门槛必须为非负数'
    valid = false
  } else {
    // 门槛不可重复：等级体系需按门槛严格递增，重复值会导致层级歧义
    const duplicated = levels.value.some(
      item => item.threshold === threshold && item.id !== editingLevelId.value
    )
    if (duplicated) {
      levelErrors.threshold = '门槛值与其他等级重复，各等级门槛需互不相同并递增'
      valid = false
    } else {
      levelErrors.threshold = ''
    }
  }

  const discount = Number(levelForm.discount)
  if (levelForm.discount.trim() === '') {
    levelErrors.discount = '请输入会员折扣'
    valid = false
  } else if (isNaN(discount) || discount <= 0 || discount > 10) {
    levelErrors.discount = '折扣需在 0-10 折之间（如 8.8，10 表示无折扣）'
    valid = false
  } else {
    levelErrors.discount = ''
  }

  return valid
}

/** 保存等级（新增 / 编辑） */
async function saveLevel(): Promise<void> {
  if (levelSaving.value) return // 防重复提交
  if (!validateLevelForm()) return

  levelSaving.value = true
  try {
    const payload: MemberLevel = {
      id: editingLevelId.value || genId('lv'),
      name: levelForm.name.trim(),
      threshold: Number(levelForm.threshold),
      discount: Number(levelForm.discount),
      benefits: levelForm.benefits.trim()
    }
    if (editingLevelId.value) {
      // TODO: 对接接口 PUT /api/member/levels/:id —— 编辑会员等级
      await mockRequest(payload, 500)
      const index = levels.value.findIndex(item => item.id === editingLevelId.value)
      if (index > -1) levels.value[index] = payload
    } else {
      // TODO: 对接接口 POST /api/member/levels —— 新增会员等级
      await mockRequest(payload, 500)
      levels.value.push(payload)
    }
    levelModalVisible.value = false
    uni.showToast({ title: editingLevelId.value ? '等级已更新' : '等级已创建', icon: 'success' })
  } catch {
    uni.showToast({ title: '保存失败，请稍后重试', icon: 'none' })
  } finally {
    levelSaving.value = false
  }
}

/** 删除等级（二次确认） */
function confirmDeleteLevel(level: MemberLevel): void {
  uni.showModal({
    title: '删除等级',
    content: `确定删除「${level.name}」吗？删除后不可恢复。`,
    confirmColor: '#e5484d',
    success: async res => {
      if (!res.confirm) return
      try {
        // TODO: 对接接口 DELETE /api/member/levels/:id —— 删除会员等级
        await mockRequest(level.id, 400)
        levels.value = levels.value.filter(item => item.id !== level.id)
        uni.showToast({ title: '已删除', icon: 'success' })
      } catch {
        uni.showToast({ title: '删除失败，请稍后重试', icon: 'none' })
      }
    }
  })
}

/* =====================================================================
 * 模块二：积分规则
 * ===================================================================== */

const ruleForm = reactive<RuleForm>({
  earnPerYuan: '',
  redeemPoints: '',
  maxDeductPercent: '',
  expireMode: 'days',
  validDays: '',
  remindDays: ''
})

const ruleErrors = reactive<Record<'earnPerYuan' | 'redeemPoints' | 'maxDeductPercent' | 'validDays' | 'remindDays', string>>({
  earnPerYuan: '',
  redeemPoints: '',
  maxDeductPercent: '',
  validDays: '',
  remindDays: ''
})

const ruleSaving = ref(false)
const ruleSaveMsg = ref('')
const ruleSaveOk = ref(false)

const expireModeOptions: { value: 'days' | 'never'; label: string }[] = [
  { value: 'days', label: '按天数有效' },
  { value: 'never', label: '永久有效' }
]

function fillRuleForm(rule: PointsRule): void {
  ruleForm.earnPerYuan = String(rule.earnPerYuan)
  ruleForm.redeemPoints = String(rule.redeemPoints)
  ruleForm.maxDeductPercent = String(rule.maxDeductPercent)
  ruleForm.expireMode = rule.expireMode
  ruleForm.validDays = String(rule.validDays)
  ruleForm.remindDays = String(rule.remindDays)
}

function clearRuleError(field: keyof typeof ruleErrors): void {
  ruleErrors[field] = ''
  ruleSaveMsg.value = ''
}

/** 切换有效期模式时清理相关校验 */
function switchExpireMode(mode: 'days' | 'never'): void {
  ruleForm.expireMode = mode
  ruleErrors.validDays = ''
  ruleErrors.remindDays = ''
  ruleSaveMsg.value = ''
}

/** 积分规则校验 */
function validateRuleForm(): boolean {
  let valid = true

  const earn = Number(ruleForm.earnPerYuan)
  if (ruleForm.earnPerYuan.trim() === '' || isNaN(earn) || earn <= 0) {
    ruleErrors.earnPerYuan = '得积分比例必须为正数'
    valid = false
  } else {
    ruleErrors.earnPerYuan = ''
  }

  const redeem = Number(ruleForm.redeemPoints)
  if (ruleForm.redeemPoints.trim() === '' || isNaN(redeem) || redeem <= 0 || !Number.isInteger(redeem)) {
    ruleErrors.redeemPoints = '抵扣积分必须为正整数'
    valid = false
  } else {
    ruleErrors.redeemPoints = ''
  }

  const percent = Number(ruleForm.maxDeductPercent)
  if (ruleForm.maxDeductPercent.trim() === '' || isNaN(percent) || percent < 0 || percent > 100) {
    ruleErrors.maxDeductPercent = '单笔抵扣上限需在 0-100% 之间'
    valid = false
  } else {
    ruleErrors.maxDeductPercent = ''
  }

  if (ruleForm.expireMode === 'days') {
    const days = Number(ruleForm.validDays)
    if (ruleForm.validDays.trim() === '' || isNaN(days) || days <= 0 || !Number.isInteger(days)) {
      ruleErrors.validDays = '有效期必须为正整数天数'
      valid = false
    } else {
      ruleErrors.validDays = ''
    }
  } else {
    ruleErrors.validDays = ''
  }

  const remind = Number(ruleForm.remindDays)
  if (ruleForm.remindDays.trim() === '' || isNaN(remind) || remind < 0 || !Number.isInteger(remind)) {
    ruleErrors.remindDays = '提醒天数需为不小于 0 的整数（0 表示不提醒）'
    valid = false
  } else if (ruleForm.expireMode === 'days' && remind > 0 && remind >= Number(ruleForm.validDays)) {
    ruleErrors.remindDays = '提醒天数应小于有效期天数'
    valid = false
  } else {
    ruleErrors.remindDays = ''
  }

  return valid
}

/** 保存积分规则 */
async function savePointsRule(): Promise<void> {
  if (ruleSaving.value) return // 防重复提交
  ruleSaveMsg.value = ''
  if (!validateRuleForm()) {
    ruleSaveOk.value = false
    ruleSaveMsg.value = '表单存在错误，请检查后重试'
    return
  }

  ruleSaving.value = true
  try {
    const payload: PointsRule = {
      earnPerYuan: Number(ruleForm.earnPerYuan),
      redeemPoints: Number(ruleForm.redeemPoints),
      maxDeductPercent: Number(ruleForm.maxDeductPercent),
      expireMode: ruleForm.expireMode,
      validDays: ruleForm.expireMode === 'days' ? Number(ruleForm.validDays) : 0,
      remindDays: Number(ruleForm.remindDays)
    }
    // TODO: 对接接口 PUT /api/points/rule —— 保存积分规则
    await mockRequest(payload, 600)
    ruleSaveOk.value = true
    ruleSaveMsg.value = '积分规则保存成功'
    uni.showToast({ title: '保存成功', icon: 'success' })
  } catch {
    ruleSaveOk.value = false
    ruleSaveMsg.value = '保存失败：网络异常，请稍后重试'
    uni.showToast({ title: '保存失败', icon: 'none' })
  } finally {
    ruleSaving.value = false
  }
}

/* =====================================================================
 * 模块三：手动调整积分
 * ===================================================================== */

const customers = ref<Customer[]>([])
const adjustRecords = ref<AdjustRecord[]>([])

const adjustForm = reactive<AdjustForm>({
  customerId: '',
  type: 'add',
  amount: '',
  reason: ''
})

const adjustErrors = reactive<Record<'customerId' | 'amount' | 'reason', string>>({
  customerId: '',
  amount: '',
  reason: ''
})

const adjustSubmitting = ref(false)

const customerKeyword = ref('')
const customerDropdownVisible = ref(false)

/** 当前选中客户 */
const selectedCustomer = computed<Customer | null>(() =>
  customers.value.find(item => item.id === adjustForm.customerId) ?? null
)

/** 按关键词过滤客户（姓名 / 手机号） */
const filteredCustomers = computed<Customer[]>(() => {
  const keyword = customerKeyword.value.trim()
  if (!keyword) return customers.value
  return customers.value.filter(
    item => item.name.includes(keyword) || item.phone.includes(keyword)
  )
})

function onCustomerSearch(): void {
  customerDropdownVisible.value = true
  // 输入变化时若与已选客户不一致，清除选择，强制重新选择
  if (selectedCustomer.value && customerKeyword.value !== selectedCustomer.value.name) {
    adjustForm.customerId = ''
  }
}

function selectCustomer(customer: Customer): void {
  adjustForm.customerId = customer.id
  customerKeyword.value = customer.name
  customerDropdownVisible.value = false
  adjustErrors.customerId = ''
  adjustErrors.amount = ''
}

function clearSelectedCustomer(): void {
  adjustForm.customerId = ''
  customerKeyword.value = ''
  customerDropdownVisible.value = true
}

/** 切换增减类型时重置数量相关校验 */
function switchAdjustType(type: AdjustType): void {
  adjustForm.type = type
  adjustErrors.amount = ''
}

function clearAdjustError(field: keyof typeof adjustErrors): void {
  adjustErrors[field] = ''
}

/** 调整表单校验 */
function validateAdjustForm(): boolean {
  let valid = true

  if (!adjustForm.customerId) {
    adjustErrors.customerId = '请选择要调整积分的客户'
    valid = false
  } else {
    adjustErrors.customerId = ''
  }

  const amount = Number(adjustForm.amount)
  if (adjustForm.amount.trim() === '') {
    adjustErrors.amount = '请输入调整数量'
    valid = false
  } else if (isNaN(amount) || amount <= 0 || !Number.isInteger(amount)) {
    adjustErrors.amount = '调整数量必须为正整数'
    valid = false
  } else if (
    adjustForm.type === 'subtract' &&
    selectedCustomer.value &&
    amount > selectedCustomer.value.balance
  ) {
    // 扣减不得超过客户当前余额
    adjustErrors.amount = `扣减数量不能超过客户当前余额（${selectedCustomer.value.balance} 积分）`
    valid = false
  } else {
    adjustErrors.amount = ''
  }

  const reason = adjustForm.reason.trim()
  if (!reason) {
    adjustErrors.reason = '调整原因不能为空'
    valid = false
  } else if (reason.length < 2) {
    adjustErrors.reason = '调整原因至少 2 个字'
    valid = false
  } else {
    adjustErrors.reason = ''
  }

  return valid
}

/** 提交积分调整 */
async function submitAdjust(): Promise<void> {
  if (adjustSubmitting.value) return // 防重复提交
  if (!validateAdjustForm()) return

  const customer = selectedCustomer.value
  if (!customer) {
    adjustErrors.customerId = '请选择要调整积分的客户'
    return
  }

  adjustSubmitting.value = true
  try {
    const amount = Number(adjustForm.amount)
    const before = customer.balance
    const after = adjustForm.type === 'add' ? before + amount : before - amount

    const record: AdjustRecord = {
      id: genId('r'),
      customerId: customer.id,
      customerName: customer.name,
      type: adjustForm.type,
      amount,
      beforeBalance: before,
      afterBalance: after,
      reason: adjustForm.reason.trim(),
      operator: currentOperator,
      time: formatTime(new Date())
    }

    // TODO: 对接接口 POST /api/points/adjust —— 提交手动积分调整，成功后返回调整记录
    await mockRequest(record, 600)

    // 更新本地客户余额，并将新记录插入列表顶部（即时可见）
    customer.balance = after
    adjustRecords.value.unshift(record)

    adjustForm.amount = ''
    adjustForm.reason = ''
    uni.showToast({ title: '调整成功', icon: 'success' })
  } catch {
    uni.showToast({ title: '调整失败，请稍后重试', icon: 'none' })
  } finally {
    adjustSubmitting.value = false
  }
}
</script>

<style scoped>
/* =====================================================================
 * 设计变量：颜色 / 间距 / 圆角 / 字号统一管理
 * ===================================================================== */
.page {
  --color-primary: #2f6bff;
  --color-primary-light: #eaf1ff;
  --color-success: #18a058;
  --color-success-light: #e8f7ef;
  --color-danger: #e5484d;
  --color-danger-light: #fdecec;
  --color-warning: #f0a020;
  --color-text: #1f2329;
  --color-text-secondary: #6b7280;
  --color-text-placeholder: #9ca3af;
  --color-bg: #f5f6f8;
  --color-card: #ffffff;
  --color-border: #e5e7eb;
  --color-mask: rgba(0, 0, 0, 0.5);

  --space-xs: 8rpx;
  --space-sm: 16rpx;
  --space-md: 24rpx;
  --space-lg: 32rpx;
  --space-xl: 48rpx;

  --radius-sm: 8rpx;
  --radius-md: 16rpx;
  --radius-lg: 24rpx;
  --radius-full: 999rpx;

  --font-xs: 22rpx;
  --font-sm: 24rpx;
  --font-md: 28rpx;
  --font-lg: 32rpx;
  --font-xl: 40rpx;

  display: flex;
  flex-direction: column;
  height: 100vh;
  background-color: var(--color-bg);
  color: var(--color-text);
  font-size: var(--font-md);
}

/* ==================== 通用 ==================== */
.icon {
  width: 32rpx;
  height: 32rpx;
  flex-shrink: 0;
}

.required {
  color: var(--color-danger);
}

/* ==================== 页面头部 ==================== */
.page-header {
  padding: var(--space-lg) var(--space-lg) var(--space-md);
  background-color: var(--color-card);
  border-bottom: 1rpx solid var(--color-border);
}

.page-title {
  display: block;
  font-size: var(--font-xl);
  font-weight: 600;
}

.page-subtitle {
  display: block;
  margin-top: var(--space-xs);
  font-size: var(--font-sm);
  color: var(--color-text-secondary);
}

/* ==================== Tabs ==================== */
.tabs {
  display: flex;
  background-color: var(--color-card);
  border-bottom: 1rpx solid var(--color-border);
}

.tab-item {
  flex: 1;
  padding: var(--space-md) 0;
  text-align: center;
  font-size: var(--font-md);
  color: var(--color-text-secondary);
  border-bottom: 4rpx solid transparent;
}

.tab-item--active {
  color: var(--color-primary);
  font-weight: 600;
  border-bottom-color: var(--color-primary);
}

.tab-body {
  flex: 1;
  height: 0;
}

.section {
  padding: var(--space-md);
}

.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: var(--space-md);
}

.section-header--records {
  margin-top: var(--space-lg);
}

.section-title {
  display: block;
  font-size: var(--font-lg);
  font-weight: 600;
}

.section-desc {
  display: block;
  margin-top: var(--space-xs);
  font-size: var(--font-xs);
  color: var(--color-text-secondary);
}

/* ==================== 按钮 ==================== */
.btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-xs);
  padding: 0 var(--space-lg);
  height: 80rpx;
  border-radius: var(--radius-full);
  font-size: var(--font-md);
  border: none;
}

.btn::after {
  border: none;
}

.btn-primary {
  background-color: var(--color-primary);
  color: var(--color-card);
}

.btn-primary[disabled] {
  opacity: 0.6;
}

.btn-ghost {
  background-color: var(--color-card);
  color: var(--color-text-secondary);
  border: 1rpx solid var(--color-border);
}

.btn-sm {
  height: 64rpx;
  padding: 0 var(--space-md);
  font-size: var(--font-sm);
}

.btn-block {
  width: 100%;
  margin-top: var(--space-md);
}

.btn-retry {
  margin-top: var(--space-lg);
}

/* ==================== 分段控制器 ==================== */
.seg-control {
  display: flex;
  padding: 6rpx;
  margin-bottom: var(--space-md);
  background-color: var(--color-card);
  border-radius: var(--radius-md);
  border: 1rpx solid var(--color-border);
}

.seg-control--form {
  margin-bottom: 0;
}

.seg-item {
  flex: 1;
  padding: var(--space-sm) 0;
  text-align: center;
  font-size: var(--font-sm);
  color: var(--color-text-secondary);
  border-radius: var(--radius-sm);
}

.seg-item--active {
  background-color: var(--color-primary-light);
  color: var(--color-primary);
  font-weight: 600;
}

/* ==================== 状态块（加载 / 错误 / 空） ==================== */
.state-block {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: var(--space-xl);
}

.state-block--inner {
  padding: var(--space-xl) var(--space-md);
  background-color: var(--color-card);
  border-radius: var(--radius-md);
}

.state-icon {
  width: 96rpx;
  height: 96rpx;
  color: var(--color-text-placeholder);
}

.icon-error {
  color: var(--color-danger);
}

.state-title {
  margin-top: var(--space-md);
  font-size: var(--font-lg);
  font-weight: 600;
  color: var(--color-text);
}

.state-text {
  margin-top: var(--space-xs);
  font-size: var(--font-sm);
  color: var(--color-text-secondary);
  text-align: center;
}

.skeleton {
  border-radius: var(--radius-md);
  background: linear-gradient(
    90deg,
    var(--color-border) 25%,
    var(--color-card) 50%,
    var(--color-border) 75%
  );
  background-size: 200% 100%;
  animation: shimmer 1.4s infinite;
}

.skeleton-tabs {
  width: 100%;
  height: 88rpx;
  margin-bottom: var(--space-md);
}

.skeleton-card {
  width: 100%;
  height: 160rpx;
  margin-bottom: var(--space-md);
}

@keyframes shimmer {
  0% {
    background-position: 200% 0;
  }
  100% {
    background-position: -200% 0;
  }
}

/* ==================== 等级卡片 ==================== */
.level-card {
  display: flex;
  align-items: center;
  gap: var(--space-md);
  padding: var(--space-md);
  margin-bottom: var(--space-md);
  background-color: var(--color-card);
  border-radius: var(--radius-md);
}

.level-badge {
  width: 72rpx;
  height: 72rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: var(--color-primary-light);
  border-radius: var(--radius-md);
  flex-shrink: 0;
}

.level-badge-text {
  font-size: var(--font-xs);
  font-weight: 600;
  color: var(--color-primary);
}

.level-info {
  flex: 1;
  min-width: 0;
}

.level-name-row {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
}

.level-name {
  font-size: var(--font-md);
  font-weight: 600;
}

.level-discount {
  padding: 2rpx var(--space-xs);
  font-size: var(--font-xs);
  color: var(--color-warning);
  background-color: var(--color-card);
  border: 1rpx solid var(--color-warning);
  border-radius: var(--radius-sm);
}

.level-threshold {
  display: block;
  margin-top: var(--space-xs);
  font-size: var(--font-sm);
  color: var(--color-text-secondary);
}

.level-benefits {
  display: block;
  margin-top: var(--space-xs);
  font-size: var(--font-xs);
  color: var(--color-text-placeholder);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.level-actions {
  display: flex;
  gap: var(--space-sm);
}

.icon-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 56rpx;
  height: 56rpx;
  border-radius: var(--radius-sm);
  color: var(--color-text-secondary);
}

.icon-btn .icon {
  width: 36rpx;
  height: 36rpx;
}

.icon-btn--danger {
  color: var(--color-danger);
}

.icon-btn--clear {
  width: 48rpx;
  height: 48rpx;
}

/* ==================== 表单 ==================== */
.form-card {
  padding: var(--space-md);
  margin-bottom: var(--space-md);
  background-color: var(--color-card);
  border-radius: var(--radius-md);
}

.form-card-title {
  display: block;
  margin-bottom: var(--space-md);
  font-size: var(--font-md);
  font-weight: 600;
}

.form-item {
  margin-bottom: var(--space-md);
}

.form-item:last-child {
  margin-bottom: 0;
}

.form-label {
  display: block;
  margin-bottom: var(--space-sm);
  font-size: var(--font-sm);
  color: var(--color-text-secondary);
}

.input {
  width: 100%;
  height: 80rpx;
  padding: 0 var(--space-md);
  box-sizing: border-box;
  font-size: var(--font-md);
  background-color: var(--color-bg);
  border: 1rpx solid var(--color-border);
  border-radius: var(--radius-sm);
}

.input--inline {
  flex: 1;
  width: auto;
}

.input--with-icon {
  padding-left: 72rpx;
  padding-right: 72rpx;
}

.input-suffix-wrap {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
}

.input-prefix-text,
.input-suffix-text {
  font-size: var(--font-sm);
  color: var(--color-text-secondary);
  white-space: nowrap;
}

.textarea {
  width: 100%;
  min-height: 140rpx;
  padding: var(--space-sm) var(--space-md);
  box-sizing: border-box;
  font-size: var(--font-md);
  background-color: var(--color-bg);
  border: 1rpx solid var(--color-border);
  border-radius: var(--radius-sm);
}

.textarea-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: var(--space-xs);
}

.textarea-count {
  margin-left: auto;
  font-size: var(--font-xs);
  color: var(--color-text-placeholder);
}

.field-error {
  display: block;
  margin-top: var(--space-xs);
  font-size: var(--font-xs);
  color: var(--color-danger);
}

.save-msg {
  display: flex;
  align-items: center;
  gap: var(--space-xs);
  padding: var(--space-sm) var(--space-md);
  border-radius: var(--radius-sm);
  font-size: var(--font-sm);
}

.save-msg--ok {
  color: var(--color-success);
  background-color: var(--color-success-light);
}

.save-msg--fail {
  color: var(--color-danger);
  background-color: var(--color-danger-light);
}

/* ==================== 客户选择器 ==================== */
.customer-picker {
  position: relative;
}

.customer-input-wrap {
  position: relative;
  display: flex;
  align-items: center;
}

.icon--prefix {
  position: absolute;
  left: var(--space-md);
  color: var(--color-text-placeholder);
  z-index: 1;
}

.customer-input-wrap .icon-btn--clear {
  position: absolute;
  right: var(--space-sm);
  z-index: 1;
}

.customer-dropdown {
  position: absolute;
  top: 88rpx;
  left: 0;
  right: 0;
  z-index: 10;
  background-color: var(--color-card);
  border: 1rpx solid var(--color-border);
  border-radius: var(--radius-sm);
  box-shadow: 0 8rpx 24rpx var(--color-mask);
  max-height: 480rpx;
  overflow: hidden;
}

.customer-empty {
  padding: var(--space-md);
  text-align: center;
  font-size: var(--font-sm);
  color: var(--color-text-placeholder);
}

.customer-option {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  padding: var(--space-md);
  border-bottom: 1rpx solid var(--color-border);
}

.customer-option:last-child {
  border-bottom: none;
}

.customer-option .icon {
  color: var(--color-text-placeholder);
}

.customer-option-info {
  flex: 1;
  min-width: 0;
}

.customer-option-name {
  display: block;
  font-size: var(--font-md);
}

.customer-option-phone {
  display: block;
  font-size: var(--font-xs);
  color: var(--color-text-secondary);
}

.customer-option-balance {
  font-size: var(--font-sm);
  color: var(--color-primary);
  white-space: nowrap;
}

.selected-customer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: var(--space-sm);
  padding: var(--space-sm) var(--space-md);
  background-color: var(--color-primary-light);
  border-radius: var(--radius-sm);
}

.selected-customer-name {
  font-size: var(--font-sm);
  font-weight: 600;
  color: var(--color-primary);
}

.selected-customer-balance {
  font-size: var(--font-xs);
  color: var(--color-primary);
}

/* ==================== 调整记录 ==================== */
.record-card {
  padding: var(--space-md);
  margin-bottom: var(--space-md);
  background-color: var(--color-card);
  border-radius: var(--radius-md);
}

.record-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: var(--space-sm);
}

.record-customer {
  font-size: var(--font-md);
  font-weight: 600;
}

.record-amount {
  font-size: var(--font-lg);
  font-weight: 600;
}

.record-amount--add {
  color: var(--color-success);
}

.record-amount--subtract {
  color: var(--color-danger);
}

.record-row {
  display: flex;
  justify-content: space-between;
  gap: var(--space-md);
  margin-top: var(--space-xs);
}

.record-label {
  flex-shrink: 0;
  font-size: var(--font-sm);
  color: var(--color-text-placeholder);
}

.record-value {
  font-size: var(--font-sm);
  color: var(--color-text);
  text-align: right;
}

.record-footer {
  display: flex;
  justify-content: space-between;
  margin-top: var(--space-sm);
  padding-top: var(--space-sm);
  border-top: 1rpx solid var(--color-border);
}

.record-meta {
  font-size: var(--font-xs);
  color: var(--color-text-placeholder);
}

/* ==================== 弹窗 ==================== */
.modal-mask {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: flex;
  align-items: flex-end;
  background-color: var(--color-mask);
}

.modal {
  width: 100%;
  max-height: 80vh;
  display: flex;
  flex-direction: column;
  background-color: var(--color-card);
  border-radius: var(--radius-lg) var(--radius-lg) 0 0;
}

.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--space-md) var(--space-lg);
  border-bottom: 1rpx solid var(--color-border);
}

.modal-title {
  font-size: var(--font-lg);
  font-weight: 600;
}

.modal-body {
  padding: var(--space-md) var(--space-lg);
  max-height: 56vh;
  box-sizing: border-box;
}

.modal-footer {
  display: flex;
  gap: var(--space-md);
  padding: var(--space-md) var(--space-lg) var(--space-lg);
  border-top: 1rpx solid var(--color-border);
}

.modal-footer .btn {
  flex: 1;
}
</style>
