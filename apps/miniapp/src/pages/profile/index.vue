<script setup lang="ts">
import { ref } from 'vue';

/* ================= 类型定义 ================= */

interface UserInfo {
  nickname: string;
  avatarUrl: string;
  memberId: string;
}

interface OrderEntry {
  key: string;
  label: string;
  icon: string; // 图标占位字符
  badge: number; // 角标数量，0 表示不显示
}

interface FeatureItem {
  key: string;
  label: string;
  desc: string;
}

/* ================= 常量 ================= */

/** 生成内联占位图；生产环境替换为真实头像 / CDN 图 */
function buildPlaceholder(text: string): string {
  const svg =
    `<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240'>` +
    `<rect width='100%' height='100%' fill='%23f5f0e8'/>` +
    `<text x='50%' y='52%' font-size='22' fill='%23b8935e' text-anchor='middle' font-family='sans-serif'>${text}</text>` +
    `</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const FALLBACK_IMAGE: string = buildPlaceholder('头像');

const VERSION = '1.0.0';

/* ================= 页面状态 ================= */

/** TODO(接口对接点)：登录后由用户接口 GET /api/user/profile 回填 */
const userInfo = ref<UserInfo>({
  nickname: '林小满',
  avatarUrl: buildPlaceholder('头像'),
  memberId: 'No.20240001',
});

/**
 * TODO(接口对接点)：角标数量由订单统计接口 GET /api/orders/summary 返回，
 * 页面 onShow 时刷新。
 */
const orderEntries = ref<OrderEntry[]>([
  { key: 'pending_payment', label: '待付款', icon: '付', badge: 0 },
  { key: 'pending_shipment', label: '待发货', icon: '发', badge: 0 },
  { key: 'pending_receipt', label: '待收货', icon: '收', badge: 0 },
  { key: 'review', label: '待评价', icon: '评', badge: 0 },
  { key: 'after_sale', label: '退款/售后', icon: '退', badge: 0 },
]);

const features: FeatureItem[] = [
  { key: 'address', label: '收货地址', desc: '管理常用地址' },
  { key: 'favorite', label: '我的收藏', desc: '心仪好物清单' },
  { key: 'footprint', label: '我的足迹', desc: '最近浏览记录' },
  { key: 'service', label: '联系客服', desc: '在线解答疑问' },
  { key: 'settings', label: '设置', desc: '账号与偏好' },
];

/* ================= 交互 ================= */

function onAvatarError(): void {
  userInfo.value.avatarUrl = FALLBACK_IMAGE;
}

/** 点击头像昵称区：未登录跳登录，已登录进个人资料 */
function onUserTap(): void {
  // TODO: 未登录 uni.navigateTo({ url: '/pages/login/index' })
  uni.showToast({ title: '个人资料开发中', icon: 'none' });
}

/** 订单五宫格入口：跳订单列表并携带状态筛选 */
function onEntryTap(entry: OrderEntry): void {
  // TODO: 订单列表页支持 url 参数 activeTab 后打开对应 Tab
  if (entry.key === 'review' || entry.key === 'after_sale') {
    uni.showToast({ title: '功能开发中', icon: 'none' });
    return;
  }
  uni.navigateTo({ url: `/pages/orders/index?status=${entry.key}` });
}

/** 查看全部订单 */
function onAllOrdersTap(): void {
  uni.navigateTo({ url: '/pages/orders/index' });
}

function onFeatureTap(feature: FeatureItem): void {
  switch (feature.key) {
    case 'address':
      uni.navigateTo({ url: '/pages/address/index' });
      break;
    case 'settings':
      // TODO: uni.navigateTo({ url: '/pages/settings/index' });
      uni.showToast({ title: '设置开发中', icon: 'none' });
      break;
    default:
      uni.showToast({ title: `${feature.label}开发中`, icon: 'none' });
  }
}

/** 角标展示：超过 99 显示 99+ */
function badgeText(badge: number): string {
  return badge > 99 ? '99+' : String(badge);
}
</script>

<template>
  <view class="profile-page">
    <!-- 装饰光斑（衬托磨砂卡片） -->
    <view class="decor decor--a"></view>
    <view class="decor decor--b"></view>

    <scroll-view class="profile-scroll" scroll-y enhanced show-scrollbar="false">
      <view class="profile-body">
        <!-- 头像昵称区 -->
        <view class="user-card" @tap="onUserTap">
          <image
            class="user-card__avatar"
            :src="userInfo.avatarUrl"
            mode="aspectFill"
            lazy-load
            @error="onAvatarError"
          />
          <view class="user-card__info">
            <text class="user-card__nickname">{{ userInfo.nickname }}</text>
            <text class="user-card__id">{{ userInfo.memberId }}</text>
          </view>
          <text class="user-card__arrow">›</text>
        </view>

        <!-- 订单入口五宫格 -->
        <view class="glass-card">
          <view class="glass-card__head">
            <text class="glass-card__title">我的订单</text>
            <view class="glass-card__more" @tap="onAllOrdersTap">
              <text class="glass-card__more-text">全部订单</text>
              <text class="glass-card__more-arrow">›</text>
            </view>
          </view>
          <view class="order-grid">
            <view
              v-for="entry in orderEntries"
              :key="entry.key"
              class="order-grid__item"
              @tap="onEntryTap(entry)"
            >
              <view class="order-grid__icon-wrap">
                <view class="order-grid__icon">{{ entry.icon }}</view>
                <view v-if="entry.badge > 0" class="order-grid__badge">
                  {{ badgeText(entry.badge) }}
                </view>
              </view>
              <text class="order-grid__label">{{ entry.label }}</text>
            </view>
          </view>
        </view>

        <!-- 功能列表 -->
        <view class="glass-card glass-card--list">
          <template v-for="feature in features" :key="feature.key">
            <!-- 联系客服使用 open-type="contact" 原生能力 -->
            <button
              v-if="feature.key === 'service'"
              class="feature-row feature-row--btn"
              open-type="contact"
            >
              <view class="feature-row__main">
                <text class="feature-row__label">{{ feature.label }}</text>
                <text class="feature-row__desc">{{ feature.desc }}</text>
              </view>
              <text class="feature-row__arrow">›</text>
            </button>
            <view v-else class="feature-row" @tap="onFeatureTap(feature)">
              <view class="feature-row__main">
                <text class="feature-row__label">{{ feature.label }}</text>
                <text class="feature-row__desc">{{ feature.desc }}</text>
              </view>
              <text class="feature-row__arrow">›</text>
            </view>
          </template>
        </view>

        <!-- 版本号 -->
        <text class="version">Version {{ VERSION }}</text>
      </view>
    </scroll-view>
  </view>
</template>

<style scoped>
page {
  --theme-accent: #b8935e;
  --theme-accent-soft: rgba(184, 147, 94, 0.12);
  --theme-accent-faint: rgba(184, 147, 94, 0.06);
  --theme-text: #1a1614;
  --theme-text-secondary: #6e6459;
  --theme-text-muted: #a79b8e;
  --theme-line: rgba(26, 22, 20, 0.08);
  --theme-glass: rgba(255, 255, 255, 0.72);
  --theme-badge: #c0524a;
  background: #fff;
}

.profile-page {
  position: relative;
  height: 100vh;
  background: #fff;
  overflow: hidden;
}

/* ---- 装饰光斑 ---- */
.decor {
  position: absolute;
  border-radius: 50%;
  pointer-events: none;
}

.decor--a {
  top: -160rpx;
  right: -120rpx;
  width: 420rpx;
  height: 420rpx;
  background: radial-gradient(circle, var(--theme-accent-soft), transparent 70%);
}

.decor--b {
  top: 480rpx;
  left: -180rpx;
  width: 380rpx;
  height: 380rpx;
  background: radial-gradient(circle, var(--theme-accent-faint), transparent 70%);
}

.profile-scroll {
  position: relative;
  height: 100%;
}

.profile-body {
  padding: 40rpx 24rpx 220rpx;
}

/* ---- 头像昵称区 ---- */
.user-card {
  display: flex;
  align-items: center;
  padding: 24rpx 12rpx 48rpx;
}

.user-card__avatar {
  width: 128rpx;
  height: 128rpx;
  flex-shrink: 0;
  border-radius: 50%;
  border: 4rpx solid var(--theme-accent-soft);
  background: var(--theme-accent-soft);
}

.user-card__info {
  flex: 1;
  display: flex;
  flex-direction: column;
  margin-left: 28rpx;
}

.user-card__nickname {
  font-size: 40rpx;
  font-weight: 600;
  color: var(--theme-text);
}

.user-card__id {
  margin-top: 10rpx;
  font-size: 24rpx;
  color: var(--theme-text-muted);
}

.user-card__arrow {
  font-size: 44rpx;
  line-height: 1;
  color: var(--theme-text-muted);
}

/* ---- 磨砂卡片 ---- */
.glass-card {
  margin-bottom: 24rpx;
  padding: 28rpx;
  border: 1rpx solid var(--theme-line);
  border-radius: 28rpx;
  background: var(--theme-glass);
  backdrop-filter: blur(24rpx);
  -webkit-backdrop-filter: blur(24rpx);
}

.glass-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 24rpx;
}

.glass-card__title {
  font-size: 30rpx;
  font-weight: 600;
  color: var(--theme-text);
}

.glass-card__more {
  display: flex;
  align-items: center;
}

.glass-card__more-text {
  font-size: 24rpx;
  color: var(--theme-text-muted);
}

.glass-card__more-arrow {
  margin-left: 4rpx;
  font-size: 32rpx;
  line-height: 1;
  color: var(--theme-text-muted);
}

/* ---- 订单五宫格 ---- */
.order-grid {
  display: flex;
}

.order-grid__item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.order-grid__icon-wrap {
  position: relative;
}

.order-grid__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 72rpx;
  height: 72rpx;
  border-radius: 50%;
  font-size: 28rpx;
  color: var(--theme-accent);
  background: var(--theme-accent-soft);
}

.order-grid__badge {
  position: absolute;
  top: -8rpx;
  right: -16rpx;
  min-width: 32rpx;
  height: 32rpx;
  padding: 0 8rpx;
  border-radius: 16rpx;
  border: 2rpx solid #fff;
  font-size: 20rpx;
  line-height: 28rpx;
  text-align: center;
  color: #fff;
  background: var(--theme-badge);
  box-sizing: border-box;
}

.order-grid__label {
  margin-top: 12rpx;
  font-size: 24rpx;
  color: var(--theme-text-secondary);
}

/* ---- 功能列表 ---- */
.glass-card--list {
  padding: 8rpx 28rpx;
}

.feature-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 28rpx 0;
  border-bottom: 1rpx solid var(--theme-line);
}

.feature-row:last-child {
  border-bottom: none;
}

.feature-row--btn {
  width: 100%;
  margin: 0;
  padding-left: 0;
  padding-right: 0;
  border-radius: 0;
  text-align: left;
  background: transparent;
}

.feature-row--btn::after {
  border: none;
}

.feature-row__main {
  display: flex;
  flex-direction: column;
}

.feature-row__label {
  font-size: 28rpx;
  color: var(--theme-text);
}

.feature-row__desc {
  margin-top: 8rpx;
  font-size: 22rpx;
  color: var(--theme-text-muted);
}

.feature-row__arrow {
  font-size: 40rpx;
  line-height: 1;
  color: var(--theme-text-muted);
}

/* ---- 版本号 ---- */
.version {
  display: block;
  margin-top: 48rpx;
  text-align: center;
  font-size: 22rpx;
  color: var(--theme-text-muted);
}
</style>
