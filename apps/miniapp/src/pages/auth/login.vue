<!-- 消费者登录：生产走微信手机号授权，个人主体开发阶段可显式模拟授权。 -->
<script setup lang="ts">
import { onLoad } from '@dcloudio/uni-app';
import { MINIAPP_DEVELOPMENT_MOCK_PHONE_CODE } from '@saas/contracts';
import { computed, reactive, ref } from 'vue';

import { ApiClientError } from '../../api/errors';
import { ensureCustomerAccessToken } from '../../api/modules/auth.api';
import { useAppTheme } from '../../composables/use-app-theme';
import { useSafeArea } from '../../composables/use-safe-area';
import { getAccessToken, getCurrentStoreCode } from '../../config/runtime';
import { navigateAfterCustomerLogin } from './login-navigation';

interface PhoneNumberAuthEvent {
  detail?: { code?: string; errMsg?: string };
}

interface AgreementChangeEvent {
  detail?: { value?: string[] };
}

const { themeClass } = useAppTheme();
const { statusBarHeight } = useSafeArea();
const isDevelopmentPhoneMock =
  import.meta.env.DEV && import.meta.env.VITE_ENABLE_WECHAT_PHONE_MOCK === 'true';

const isLoggingIn = ref(false);
const hasAcceptedAgreement = ref(false);
const redirectTarget = ref('');
const canGoBack = ref(false);
const phoneAuthFailure = ref<{ reason: string; raw: string } | null>(null);
const loginError = reactive<{ headline: string; detail: string | null; traceId: string | null }>({
  headline: '',
  detail: null,
  traceId: null,
});
const EMPTY_LOGIN_ERROR = { headline: '', detail: null, traceId: null };

const hasError = computed(() => loginError.headline !== '');
const primaryButtonText = computed(() => {
  if (isLoggingIn.value) return '正在验证身份…';
  return isDevelopmentPhoneMock ? '模拟微信手机号一键登录' : '微信手机号一键登录';
});

async function navigateAfterLogin(): Promise<void> {
  await navigateAfterCustomerLogin(redirectTarget.value);
}

async function handleDevelopmentPhoneLogin(): Promise<void> {
  if (!hasAcceptedAgreement.value || isLoggingIn.value) return;
  phoneAuthFailure.value = null;
  await runLogin(MINIAPP_DEVELOPMENT_MOCK_PHONE_CODE);
}

async function handlePhoneNumberAuth(event: PhoneNumberAuthEvent): Promise<void> {
  if (!hasAcceptedAgreement.value || isLoggingIn.value) return;
  const rawCode = event.detail?.code;
  const phoneCode = typeof rawCode === 'string' && rawCode.length > 0 ? rawCode : undefined;
  if (!phoneCode) {
    phoneAuthFailure.value = {
      reason: describePhoneAuthFailure(event.detail?.errMsg ?? ''),
      raw: event.detail?.errMsg ?? 'getPhoneNumber 未返回 detail',
    };
    return;
  }
  phoneAuthFailure.value = null;
  await runLogin(phoneCode);
}

async function handleSilentLogin(): Promise<void> {
  if (!hasAcceptedAgreement.value || isLoggingIn.value) return;
  phoneAuthFailure.value = null;
  await runLogin();
}

function handleAgreementChange(event: AgreementChangeEvent): void {
  hasAcceptedAgreement.value = event.detail?.value?.includes('accepted') ?? false;
}

function handleAlternateLogin(): void {
  void uni.showToast({ title: '当前仅开放微信快捷登录', icon: 'none' });
}

function describePhoneAuthFailure(errMsg: string): string {
  const normalized = errMsg.toLowerCase();
  if (normalized.includes('deny') || normalized.includes('cancel'))
    return '你取消了手机号授权，可重新勾选协议后再次授权。';
  if (normalized.includes('no permission') || normalized.includes('access denied'))
    return '当前小程序主体未开通手机号快速验证，可在开发模式使用模拟授权。';
  if (normalized.includes('freq') || normalized.includes('limit'))
    return '手机号授权请求过于频繁，请稍后再试。';
  if (normalized.includes('not support')) return '当前微信版本不支持手机号快速验证。';
  return '未能拉起微信手机号授权窗。';
}

async function runLogin(phoneCode?: string): Promise<void> {
  isLoggingIn.value = true;
  Object.assign(loginError, EMPTY_LOGIN_ERROR);
  try {
    await ensureCustomerAccessToken(phoneCode);
  } catch (error: unknown) {
    Object.assign(loginError, describeLoginError(error));
    isLoggingIn.value = false;
    return;
  }
  try {
    await navigateAfterLogin();
  } catch (error: unknown) {
    Object.assign(loginError, describeNavigationError(error));
  } finally {
    isLoggingIn.value = false;
  }
}

function describeNavigationError(error: unknown): {
  headline: string;
  detail: string | null;
  traceId: null;
} {
  const detail =
    error instanceof Error
      ? error.message
      : typeof error === 'object' && error !== null && 'errMsg' in error
        ? String(error.errMsg)
        : null;
  return {
    headline: '登录已成功，但页面跳转失败',
    detail,
    traceId: null,
  };
}

function describeLoginError(error: unknown): {
  headline: string;
  detail: string | null;
  traceId: string | null;
} {
  if (error instanceof ApiClientError) {
    return {
      headline: describeLoginStatus(error.statusCode, error.message),
      detail: error.message && error.message !== 'Internal server error' ? error.message : null,
      traceId: error.traceId ?? null,
    };
  }
  return {
    headline: error instanceof Error ? error.message : '登录失败，请稍后重试',
    detail: null,
    traceId: null,
  };
}

function describeLoginStatus(status: number | undefined, message: string): string {
  if (status === 503) return '微信登录服务暂时不可用，请稍后重试';
  if (status === 502 || status === 500) return '登录服务异常，请联系店铺客服处理';
  if (status === 401 || status === 403) return '身份校验未通过，请退出小程序后重新进入';
  if (status === 400) return '当前店铺登录配置有误，请联系店铺客服';
  return message || '登录失败，请稍后重试';
}

function handleGoBack(): void {
  if (canGoBack.value) void uni.navigateBack({ delta: 1 });
}

function readRedirectFromQuery(query: Record<string, unknown> | undefined): string {
  if (!query) return '';
  return typeof query.redirect === 'string' ? query.redirect : '';
}

onLoad((query) => {
  redirectTarget.value = readRedirectFromQuery(query);
  canGoBack.value = getCurrentPages().length > 1;
  if (getAccessToken() && getCurrentStoreCode()) void navigateAfterLogin();
});
</script>

<template>
  <view class="login-page" :class="themeClass">
    <view class="top-shell">
      <view class="status-bar" :style="{ height: `${statusBarHeight}px` }" />
      <view class="top-bar">
        <button
          class="icon-button"
          :class="{ 'icon-button--hidden': !canGoBack }"
          :disabled="!canGoBack"
          aria-label="返回"
          @click="handleGoBack"
        >
          <view class="back-chevron" />
        </button>
        <text class="top-title">QUICK LOGIN</text>
        <view class="account-mark" aria-hidden="true">
          <view class="account-head" />
          <view class="account-body" />
        </view>
      </view>
    </view>

    <scroll-view class="login-scroll" scroll-y>
      <view class="login-content">
        <view class="brand-lockup">
          <view class="brand-seal"><text>✓</text></view>
          <text class="brand-name">精选好物</text>
          <text class="brand-caption">CURATED ARCHIVE · 典藏臻品</text>
        </view>

        <view class="authorization-card">
          <text class="authorization-kicker">
            {{ isDevelopmentPhoneMock ? '开发环境 · 模拟微信快捷绑定' : '微信账号快捷绑定' }}
          </text>
          <view class="phone-row">
            <view class="phone-glyph" aria-hidden="true" />
            <text class="phone-number">188 **** 8820</text>
          </view>
          <text class="authorization-description">
            检测到当前微信绑定手机号，点击即可一键验证并尊享专属鉴藏档案
          </text>

          <button
            v-if="isDevelopmentPhoneMock"
            class="primary-button"
            :loading="isLoggingIn"
            :disabled="isLoggingIn || !hasAcceptedAgreement"
            @click="handleDevelopmentPhoneLogin"
          >
            {{ primaryButtonText }}
          </button>
          <button
            v-else
            class="primary-button"
            :loading="isLoggingIn"
            :disabled="isLoggingIn || !hasAcceptedAgreement"
            open-type="getPhoneNumber"
            @getphonenumber="handlePhoneNumberAuth"
          >
            {{ primaryButtonText }}
          </button>
          <button class="alternate-button" :disabled="isLoggingIn" @click="handleAlternateLogin">
            输入其他手机号验证码登录
          </button>
        </view>

        <view v-if="phoneAuthFailure" class="feedback-panel feedback-panel--warning">
          <text class="feedback-title">{{ phoneAuthFailure.reason }}</text>
          <text class="feedback-detail">微信返回：{{ phoneAuthFailure.raw }}</text>
          <button class="silent-button" :disabled="isLoggingIn" @click="handleSilentLogin">
            仅用微信身份进入
          </button>
        </view>

        <view v-if="hasError" class="feedback-panel feedback-panel--error">
          <text class="feedback-title">{{ loginError.headline }}</text>
          <text v-if="loginError.detail" class="feedback-detail">{{ loginError.detail }}</text>
          <text v-if="loginError.traceId" class="feedback-trace">
            问题编号 {{ loginError.traceId }}
          </text>
        </view>

        <view class="trust-grid">
          <view class="trust-item">
            <view class="trust-icon"><text>CCIC</text></view>
            <text class="trust-title">CCIC国家质检</text>
            <text class="trust-description">一物一码溯源</text>
          </view>
          <view class="trust-item">
            <view class="trust-icon trust-icon--large"><text>✓</text></view>
            <text class="trust-title">正品终身保障</text>
            <text class="trust-description">双重严苛复核</text>
          </view>
          <view class="trust-item">
            <view class="trust-icon trust-icon--large"><text>□</text></view>
            <text class="trust-title">恒温私密典藏</text>
            <text class="trust-description">白手套特约交付</text>
          </view>
        </view>

        <checkbox-group class="agreement-row" @change="handleAgreementChange">
          <label class="agreement-label">
            <checkbox class="agreement-checkbox" value="accepted" />
            <text>登录即代表您已阅读并完全同意《用户服务协议》与《隐私保护政策》</text>
          </label>
        </checkbox-group>

        <view class="security-note">
          <view class="security-lock" aria-hidden="true" />
          <text>由微信开放平台提供加密授权，竭力保障您的资产与账户安全</text>
        </view>
      </view>
    </scroll-view>
  </view>
</template>

<style scoped lang="scss">
@use '../../styles/tokens.scss' as *;

.login-page {
  --archive-surface: var(--theme-background);
  --archive-secondary: var(--theme-primary);
  --archive-primary: var(--theme-ink);
  display: flex;
  height: 100vh;
  flex-direction: column;
  color: var(--archive-on-surface);
  background: var(--archive-surface);
  font-family: $font-sans;
}
.top-shell {
  flex-shrink: 0;
  background: var(--archive-surface-container-lowest);
  box-shadow: 0 6rpx 20rpx rgba(28, 28, 24, 0.06);
}
.status-bar {
  width: 100%;
}
.top-bar {
  display: flex;
  height: 88rpx;
  align-items: center;
  justify-content: space-between;
  padding: 0 32rpx;
}
.icon-button,
.account-mark {
  position: relative;
  display: flex;
  width: 56rpx;
  height: 56rpx;
  box-sizing: border-box;
  align-items: center;
  justify-content: center;
}
.icon-button {
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  &::after {
    border: 0;
  }
}
.icon-button--hidden {
  opacity: 0;
}
.back-chevron {
  width: 18rpx;
  height: 18rpx;
  border-bottom: 3rpx solid var(--archive-on-surface);
  border-left: 3rpx solid var(--archive-on-surface);
  transform: rotate(45deg);
}
.top-title {
  font-family: $font-display;
  font-size: 28rpx;
  font-weight: 700;
  letter-spacing: 3rpx;
}
.account-mark {
  border-radius: 12rpx;
  background: var(--archive-primary);
}
.account-head {
  position: absolute;
  top: 12rpx;
  width: 12rpx;
  height: 12rpx;
  border: 2rpx solid var(--archive-on-primary);
  border-radius: 50%;
}
.account-body {
  position: absolute;
  bottom: 11rpx;
  width: 24rpx;
  height: 12rpx;
  border: 2rpx solid var(--archive-on-primary);
  border-radius: 14rpx 14rpx 6rpx 6rpx;
}
.login-scroll {
  min-height: 0;
  flex: 1;
}
.login-content {
  padding: 52rpx 32rpx calc(28rpx + env(safe-area-inset-bottom));
}
.brand-lockup {
  display: flex;
  flex-direction: column;
  align-items: center;
}
.brand-seal {
  display: flex;
  width: 76rpx;
  height: 76rpx;
  align-items: center;
  justify-content: center;
  border-radius: 18rpx;
  color: var(--archive-secondary);
  background: var(--archive-surface-container-low);
  font-family: $font-display;
  font-size: 30rpx;
}
.brand-name {
  margin-top: 30rpx;
  font-family: $font-display;
  font-size: 42rpx;
  font-weight: 700;
  letter-spacing: 9rpx;
}
.brand-caption {
  margin-top: 8rpx;
  color: var(--archive-secondary);
  font-size: 17rpx;
  font-weight: 700;
  letter-spacing: 3rpx;
}
.authorization-card {
  display: flex;
  margin-top: 54rpx;
  flex-direction: column;
  align-items: center;
  padding: 38rpx 32rpx 30rpx;
  border-radius: 16rpx;
  background: var(--archive-surface-container-low);
}
.authorization-kicker {
  color: var(--archive-on-surface-variant);
  font-size: 20rpx;
  letter-spacing: 1rpx;
}
.phone-row {
  display: flex;
  margin-top: 16rpx;
  align-items: center;
  gap: 14rpx;
  padding: 8rpx 20rpx;
  background: var(--archive-surface-container-highest);
}
.phone-glyph {
  width: 13rpx;
  height: 24rpx;
  box-sizing: border-box;
  border: 2rpx solid var(--archive-secondary);
  border-radius: 3rpx;
}
.phone-number {
  font-family: $font-mono;
  font-size: 36rpx;
  font-weight: 700;
  letter-spacing: 3rpx;
}
.authorization-description {
  max-width: 550rpx;
  margin-top: 18rpx;
  color: var(--archive-on-surface-variant);
  font-size: 22rpx;
  line-height: 1.65;
  text-align: center;
}
.primary-button,
.alternate-button,
.silent-button {
  width: 100%;
  box-sizing: border-box;
  margin: 0;
  border: 0;
  border-radius: 0;
  &::after {
    border: 0;
  }
}
.primary-button {
  min-height: 88rpx;
  margin-top: 32rpx;
  color: var(--archive-on-primary);
  background: var(--archive-primary);
  font-size: 24rpx;
  font-weight: 700;
  line-height: 88rpx;
}
.primary-button[disabled] {
  color: var(--archive-on-primary);
  background: var(--archive-primary);
  opacity: 0.42;
}
.alternate-button {
  min-height: 72rpx;
  color: var(--archive-on-surface);
  background: transparent;
  font-size: 21rpx;
  line-height: 72rpx;
}
.feedback-panel {
  display: flex;
  margin-top: 20rpx;
  flex-direction: column;
  gap: 10rpx;
  padding: 20rpx 24rpx;
  border: 1rpx solid var(--archive-outline-variant);
  background: var(--archive-surface-container-lowest);
}
.feedback-panel--warning {
  border-color: var(--archive-secondary);
}
.feedback-panel--error {
  border-color: var(--archive-error);
  background: var(--archive-error-container);
}
.feedback-title {
  font-size: 22rpx;
  font-weight: 700;
  line-height: 1.55;
}
.feedback-detail,
.feedback-trace {
  color: var(--archive-on-surface-variant);
  font-family: $font-mono;
  font-size: 19rpx;
  line-height: 1.5;
  overflow-wrap: anywhere;
}
.silent-button {
  min-height: 76rpx;
  margin-top: 8rpx;
  border: 1rpx solid var(--archive-on-surface);
  color: var(--archive-on-surface);
  background: transparent;
  font-size: 22rpx;
  line-height: 74rpx;
}
.trust-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  margin-top: 52rpx;
}
.trust-item {
  display: flex;
  min-width: 0;
  flex-direction: column;
  align-items: center;
  padding: 0 12rpx;
  text-align: center;
}
.trust-item + .trust-item {
  border-left: 1rpx solid var(--archive-outline-variant);
}
.trust-icon {
  display: flex;
  height: 34rpx;
  align-items: center;
  color: var(--archive-secondary);
  font-family: $font-display;
  font-size: 16rpx;
  font-weight: 700;
}
.trust-icon--large {
  font-size: 28rpx;
}
.trust-title {
  margin-top: 14rpx;
  font-size: 19rpx;
  font-weight: 700;
  line-height: 1.35;
}
.trust-description {
  margin-top: 5rpx;
  color: var(--archive-on-surface-variant);
  font-size: 17rpx;
  line-height: 1.35;
}
.agreement-row {
  display: block;
  margin-top: 72rpx;
}
.agreement-label {
  display: flex;
  align-items: flex-start;
  gap: 12rpx;
  color: var(--archive-on-surface-variant);
  font-size: 19rpx;
  line-height: 1.65;
}
.agreement-checkbox {
  flex-shrink: 0;
  transform: scale(0.72);
  transform-origin: left top;
}
.security-note {
  display: flex;
  margin-top: 22rpx;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  color: var(--archive-secondary);
  font-size: 17rpx;
  line-height: 1.45;
  text-align: center;
}
.security-lock {
  position: relative;
  width: 13rpx;
  height: 13rpx;
  flex-shrink: 0;
  border: 2rpx solid var(--archive-secondary);
  border-radius: 2rpx;
  &::before {
    position: absolute;
    top: -10rpx;
    left: 1rpx;
    width: 7rpx;
    height: 8rpx;
    border: 2rpx solid var(--archive-secondary);
    border-bottom: 0;
    border-radius: 7rpx 7rpx 0 0;
    content: '';
  }
}
</style>
