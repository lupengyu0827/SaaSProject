<template>
  <view class="page">
    <!-- 加载态 -->
    <view v-if="loading" class="state-wrap">
      <view class="skeleton skeleton-hero" />
      <view class="skeleton skeleton-block" />
      <view class="skeleton skeleton-block" />
    </view>

    <!-- 错误态 -->
    <view v-else-if="error" class="state-wrap state-center">
      <!-- 线型图标占位：/static/icons/empty-error.svg -->
      <image class="state-icon" src="/static/icons/empty-error.svg" mode="aspectFit" />
      <text class="state-title">加载失败</text>
      <text class="state-desc">{{ error }}</text>
      <button class="btn-primary" @click="loadInfo">重新加载</button>
    </view>

    <!-- 空态（未登录/未开通会员） -->
    <view v-else-if="!info" class="state-wrap state-center">
      <!-- 线型图标占位：/static/icons/empty-member.svg -->
      <image class="state-icon" src="/static/icons/empty-member.svg" mode="aspectFit" />
      <text class="state-title">还未加入会员</text>
      <text class="state-desc">登录后查看你的会员等级与专属权益</text>
      <button class="btn-primary" @click="goLogin">立即登录</button>
    </view>

    <scroll-view v-else scroll-y class="content">
      <!-- 会员主卡 -->
      <view class="hero-card">
        <view class="hero-top">
          <!-- 线型图标占位：/static/icons/avatar-default.svg（登录后替换为用户头像） -->
          <image class="hero-avatar" :src="info.avatar || '/static/icons/avatar-default.svg'" mode="aspectFill" />
          <view class="hero-user">
            <view class="hero-name-row">
              <text class="hero-name">{{ info.nickname }}</text>
              <view class="level-badge">
                <!-- 线型图标占位：/static/icons/crown.svg -->
                <image class="level-icon" src="/static/icons/crown.svg" mode="aspectFit" />
                <text class="level-text">{{ info.levelName }}</text>
              </view>
            </view>
            <text class="hero-no">会员编号 {{ info.memberNo }}</text>
          </view>
        </view>

        <!-- 成长值进度 -->
        <view class="growth">
          <view class="growth-info">
            <text class="growth-current">成长值 {{ info.growth }}</text>
            <text v-if="nextLevel" class="growth-target">距 {{ nextLevel.levelName }} 还差 {{ nextLevel.needGrowth - info.growth }}</text>
            <text v-else class="growth-target">已是最高等级</text>
          </view>
          <view class="growth-bar">
            <view class="growth-bar-fill" :style="{ width: growthPercent + '%' }" />
          </view>
          <view class="growth-marks">
            <text class="growth-mark">{{ info.levelName }}</text>
            <text v-if="nextLevel" class="growth-mark">{{ nextLevel.levelName }}</text>
          </view>
        </view>
      </view>

      <!-- 当前等级权益 -->
      <view class="section-card">
        <view class="section-header">
          <text class="section-title">专属权益</text>
          <view class="section-more" @click="goBenefits">
            <text class="section-more-text">全部权益</text>
            <!-- 线型图标占位：/static/icons/arrow-right.svg -->
            <image class="section-more-icon" src="/static/icons/arrow-right.svg" mode="aspectFit" />
          </view>
        </view>
        <view class="benefit-grid">
          <view v-for="b in info.benefits" :key="b.key" class="benefit-item" :class="{ 'is-locked': !b.unlocked }">
            <!-- 线型图标占位：/static/icons/benefit-{{ b.key }}.svg -->
            <image class="benefit-icon" :src="`/static/icons/benefit-${b.key}.svg`" mode="aspectFit" />
            <text class="benefit-name">{{ b.name }}</text>
            <text class="benefit-desc">{{ b.desc }}</text>
            <text v-if="!b.unlocked" class="benefit-lock">{{ b.unlockLevel }} 解锁</text>
          </view>
        </view>
      </view>

      <!-- 等级体系 / 升级条件 -->
      <view class="section-card">
        <text class="section-title">等级体系</text>
        <view class="level-list">
          <view
            v-for="lv in levels"
            :key="lv.level"
            class="level-item"
            :class="{ 'is-current': lv.level === info.level, 'is-reached': lv.needGrowth <= info.growth }"
          >
            <view class="level-dot" />
            <view class="level-body">
              <view class="level-row">
                <text class="level-name">{{ lv.levelName }}</text>
                <text v-if="lv.level === info.level" class="level-current-tag">当前等级</text>
              </view>
              <text class="level-cond">成长值满 {{ lv.needGrowth }} · {{ lv.condition }}</text>
            </view>
          </view>
        </view>
      </view>

      <!-- 如何获取成长值 -->
      <view class="section-card">
        <text class="section-title">如何获得成长值</text>
        <view v-for="r in growthRules" :key="r.key" class="rule-item">
          <!-- 线型图标占位：/static/icons/rule-{{ r.key }}.svg -->
          <image class="rule-icon" :src="`/static/icons/rule-${r.key}.svg`" mode="aspectFit" />
          <view class="rule-info">
            <text class="rule-name">{{ r.name }}</text>
            <text class="rule-desc">{{ r.desc }}</text>
          </view>
          <text class="rule-value">+{{ r.growth }}</text>
        </view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'

// ==================== 类型定义 ====================
interface Benefit {
  key: string           // 图标文件名片段，如 shipping / coupon / service / gift
  name: string
  desc: string
  unlocked: boolean
  unlockLevel?: string  // 未解锁时展示，如「黄金会员」
}

interface Level {
  level: number
  levelName: string
  needGrowth: number
  /** 升级条件文字说明 */
  condition: string
}

interface GrowthRule {
  key: string           // 图标文件名片段，如 order / signin / comment
  name: string
  desc: string
  growth: number
}

interface MemberInfo {
  nickname: string
  avatar: string
  memberNo: string
  level: number
  levelName: string
  growth: number
  benefits: Benefit[]
}

// ==================== 状态 ====================
const info = ref<MemberInfo | null>(null)
const levels = ref<Level[]>([])
const growthRules = ref<GrowthRule[]>([])
const loading = ref(false)
const error = ref('')

const nextLevel = computed(() => {
  if (!info.value) return null
  return levels.value.find((l) => l.needGrowth > info.value!.growth) || null
})

const growthPercent = computed(() => {
  if (!info.value || !nextLevel.value) return 100
  const cur = levels.value.find((l) => l.level === info.value!.level)
  const base = cur ? cur.needGrowth : 0
  const span = nextLevel.value.needGrowth - base
  return Math.min(100, Math.round(((info.value.growth - base) / span) * 100))
})

// ==================== Mock 数据 ====================
const mockLevels: Level[] = [
  { level: 1, levelName: '白银会员', needGrowth: 0, condition: '注册即成为白银会员' },
  { level: 2, levelName: '黄金会员', needGrowth: 1000, condition: '累计消费满 ¥1,000' },
  { level: 3, levelName: '铂金会员', needGrowth: 5000, condition: '累计消费满 ¥5,000' },
  { level: 4, levelName: '黑金会员', needGrowth: 20000, condition: '累计消费满 ¥20,000' },
]

const mockRules: GrowthRule[] = [
  { key: 'order', name: '购物消费', desc: '每实际支付 1 元', growth: 1 },
  { key: 'signin', name: '每日签到', desc: '连续签到有额外加成', growth: 5 },
  { key: 'comment', name: '评价晒单', desc: '每条有效评价', growth: 20 },
]

const mockInfo: MemberInfo = {
  nickname: '晚风',
  avatar: '',
  memberNo: 'NO.88012345',
  level: 2,
  levelName: '黄金会员',
  growth: 3280,
  benefits: [
    { key: 'shipping', name: '免邮特权', desc: '每月 3 张免邮券', unlocked: true },
    { key: 'coupon', name: '专享券包', desc: '每月专享满减券', unlocked: true },
    { key: 'service', name: '专属客服', desc: '优先接入通道', unlocked: true },
    { key: 'gift', name: '生日礼遇', desc: '生日月双倍积分', unlocked: false, unlockLevel: '铂金会员' },
  ],
}

// ==================== 接口调用 ====================
// TODO: 接入真实接口 GET /api/member/info
// 返回：{ info: MemberInfo | null, levels: Level[], growthRules: GrowthRule[] }
// info 为 null 时表示未登录/未开通，进入空态
async function loadInfo() {
  loading.value = true
  error.value = ''
  try {
    await new Promise((r) => setTimeout(r, 600))
    info.value = mockInfo
    levels.value = mockLevels
    growthRules.value = mockRules
  } catch (e) {
    error.value = '网络异常，请稍后重试'
  } finally {
    loading.value = false
  }
}

// TODO: 跳转登录页，登录成功后回调重新 loadInfo
function goLogin() {
  uni.navigateTo({ url: '/pages/login/index' })
}

// TODO: 跳转全部权益说明页
function goBenefits() {
  uni.navigateTo({ url: '/pages/member/benefits' })
}

onMounted(loadInfo)
</script>

<style scoped>
/* ==================== 主题变量（建议同步至 App.vue 全局） ==================== */
.page {
  --c-bg: #ffffff;
  --c-primary: #c8a45d;
  --c-primary-deep: #a8863c;
  --c-primary-bg: #faf5ea;
  --c-text: #1a1a1a;
  --c-text-sub: #999999;
  --c-border: #f0ebe0;
  --r-card: 24rpx;

  min-height: 100vh;
  background: var(--c-bg);
  padding: 24rpx;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
}

.content { flex: 1; }

/* 会员主卡 */
.hero-card {
  background: linear-gradient(135deg, var(--c-primary-bg) 0%, #f3e8cf 100%);
  border: 2rpx solid var(--c-primary);
  border-radius: var(--r-card);
  padding: 40rpx 32rpx;
  margin-bottom: 24rpx;
}
.hero-top { display: flex; align-items: center; gap: 24rpx; margin-bottom: 40rpx; }
.hero-avatar {
  width: 112rpx;
  height: 112rpx;
  border-radius: 50%;
  border: 4rpx solid var(--c-primary);
  background: var(--c-bg);
}
.hero-user { flex: 1; display: flex; flex-direction: column; gap: 8rpx; }
.hero-name-row { display: flex; align-items: center; gap: 16rpx; }
.hero-name { font-size: 36rpx; font-weight: 700; color: var(--c-text); }
.level-badge {
  display: flex;
  align-items: center;
  gap: 6rpx;
  background: linear-gradient(135deg, var(--c-primary), var(--c-primary-deep));
  border-radius: 999rpx;
  padding: 4rpx 16rpx;
}
.level-icon { width: 24rpx; height: 24rpx; }
.level-text { font-size: 20rpx; color: #ffffff; font-weight: 600; }
.hero-no { font-size: 22rpx; color: var(--c-text-sub); }

/* 成长值进度 */
.growth { display: flex; flex-direction: column; gap: 12rpx; }
.growth-info { display: flex; justify-content: space-between; align-items: baseline; }
.growth-current { font-size: 28rpx; font-weight: 600; color: var(--c-primary-deep); }
.growth-target { font-size: 22rpx; color: var(--c-text-sub); }
.growth-bar { height: 16rpx; background: rgba(200, 164, 93, 0.2); border-radius: 8rpx; overflow: hidden; }
.growth-bar-fill {
  height: 100%;
  background: linear-gradient(90deg, var(--c-primary), var(--c-primary-deep));
  border-radius: 8rpx;
  transition: width 0.4s ease;
}
.growth-marks { display: flex; justify-content: space-between; }
.growth-mark { font-size: 20rpx; color: var(--c-text-sub); }

/* 通用区块卡片 */
.section-card {
  background: var(--c-bg);
  border: 2rpx solid var(--c-border);
  border-radius: var(--r-card);
  padding: 32rpx;
  margin-bottom: 24rpx;
}
.section-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 24rpx; }
.section-title { font-size: 32rpx; font-weight: 700; color: var(--c-text); display: block; margin-bottom: 24rpx; }
.section-header .section-title { margin-bottom: 0; }
.section-more { display: flex; align-items: center; gap: 4rpx; }
.section-more-text { font-size: 24rpx; color: var(--c-text-sub); }
.section-more-icon { width: 24rpx; height: 24rpx; }

/* 权益宫格 */
.benefit-grid { display: flex; flex-wrap: wrap; }
.benefit-item {
  width: 25%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8rpx;
  padding: 16rpx 8rpx;
  box-sizing: border-box;
  position: relative;
}
.benefit-item.is-locked { opacity: 0.45; }
.benefit-icon { width: 72rpx; height: 72rpx; }
.benefit-name { font-size: 24rpx; font-weight: 600; color: var(--c-text); }
.benefit-desc { font-size: 18rpx; color: var(--c-text-sub); text-align: center; }
.benefit-lock {
  position: absolute;
  top: 8rpx;
  right: 8rpx;
  font-size: 16rpx;
  color: var(--c-primary-deep);
  background: var(--c-primary-bg);
  border-radius: 8rpx;
  padding: 2rpx 8rpx;
}

/* 等级体系（时间线样式） */
.level-list { display: flex; flex-direction: column; }
.level-item { display: flex; gap: 24rpx; padding: 20rpx 0; position: relative; }
.level-item:not(:last-child)::before {
  content: '';
  position: absolute;
  left: 11rpx;
  top: 56rpx;
  bottom: -20rpx;
  width: 2rpx;
  background: var(--c-border);
}
.level-dot {
  width: 24rpx;
  height: 24rpx;
  border-radius: 50%;
  border: 4rpx solid var(--c-border);
  background: var(--c-bg);
  margin-top: 12rpx;
  flex-shrink: 0;
}
.level-item.is-reached .level-dot { border-color: var(--c-primary); background: var(--c-primary-bg); }
.level-item.is-current .level-dot { border-color: var(--c-primary-deep); background: var(--c-primary); }
.level-body { flex: 1; display: flex; flex-direction: column; gap: 6rpx; }
.level-row { display: flex; align-items: center; gap: 12rpx; }
.level-name { font-size: 28rpx; font-weight: 600; color: var(--c-text); }
.level-item.is-current .level-name { color: var(--c-primary-deep); }
.level-current-tag {
  font-size: 18rpx;
  color: #ffffff;
  background: linear-gradient(135deg, var(--c-primary), var(--c-primary-deep));
  border-radius: 8rpx;
  padding: 2rpx 12rpx;
}
.level-cond { font-size: 22rpx; color: var(--c-text-sub); }

/* 成长值规则 */
.rule-item {
  display: flex;
  align-items: center;
  gap: 20rpx;
  padding: 24rpx 0;
}
.rule-item:not(:last-child) { border-bottom: 2rpx solid var(--c-border); }
.rule-icon { width: 56rpx; height: 56rpx; }
.rule-info { flex: 1; display: flex; flex-direction: column; gap: 4rpx; }
.rule-name { font-size: 28rpx; font-weight: 600; color: var(--c-text); }
.rule-desc { font-size: 22rpx; color: var(--c-text-sub); }
.rule-value { font-size: 32rpx; font-weight: 700; color: var(--c-primary-deep); }

/* 状态区 */
.state-wrap { display: flex; flex-direction: column; gap: 24rpx; }
.state-center { flex: 1; align-items: center; justify-content: center; gap: 16rpx; padding: 80rpx 0; }
.state-icon { width: 200rpx; height: 200rpx; }
.state-title { font-size: 30rpx; font-weight: 600; color: var(--c-text); }
.state-desc { font-size: 24rpx; color: var(--c-text-sub); }
.btn-primary {
  margin-top: 24rpx;
  font-size: 28rpx;
  color: #ffffff;
  background: linear-gradient(135deg, var(--c-primary), var(--c-primary-deep));
  border-radius: 999rpx;
  padding: 0 64rpx;
  height: 80rpx;
  line-height: 80rpx;
  border: none;
}

/* 骨架屏 */
.skeleton { background: linear-gradient(90deg, #f5f2ec 25%, #ece6d8 50%, #f5f2ec 75%); background-size: 200% 100%; animation: shimmer 1.2s infinite; border-radius: var(--r-card); }
.skeleton-hero { height: 320rpx; }
.skeleton-block { height: 240rpx; }
@keyframes shimmer { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }
</style>
