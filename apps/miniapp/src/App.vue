<script setup lang="ts">
import { onLaunch, onShow } from '@dcloudio/uni-app';

import { applyStoreContextFromLaunch } from './config/store-context';

type AppOptions = { query?: Record<string, string | undefined> };

/** 首次启动和已运行时再次从分享进入，都刷新可信公开店铺上下文。 */
function restoreStoreContext(options?: AppOptions): void {
  applyStoreContextFromLaunch(options?.query);
}

onLaunch(restoreStoreContext);
onShow(restoreStoreContext);
</script>

<style lang="scss">
@use './styles/tokens.scss' as *;
@use './styles/themes.scss';

view,
text,
button {
  box-sizing: border-box;
}
</style>

<style>
@import './styles/icons.css';
page::-webkit-scrollbar,
scroll-view::-webkit-scrollbar {
  display: none;
  width: 0;
  height: 0;
}

page {
  --theme-ink: #1a1614;
  --theme-brown: #2c2420;
  --theme-taupe: #8b7e74;
  --theme-white: #ffffff;
  --theme-cream: #f5f0e8;
  --theme-background: #ffffff;
  --theme-text: #1a1614;
  --theme-surface: #ffffff;
  --theme-primary: #b8935e;
  --muted: #8b7e74;
  --line: rgba(44, 36, 32, 0.1);
  background: var(--theme-background);
  color: var(--theme-text);
  font:
    28rpx/1.6 -apple-system,
    BlinkMacSystemFont,
    'PingFang SC',
    sans-serif;
}
.page {
  --theme-ink: #1a1614;
  --theme-brown: #2c2420;
  --theme-taupe: #8b7e74;
  --theme-white: #ffffff;
  --theme-cream: #f5f0e8;
  min-height: 100vh;
  box-sizing: border-box;
  padding: 48rpx 40rpx calc(220rpx + env(safe-area-inset-bottom));
  background: var(--theme-background);
  color: var(--theme-text);
}
.font-serif-display,
.title,
.panel-title,
.product-name,
.img-placeholder,
.price,
.state-title {
  font-family: 'Times New Roman', 'Songti SC', serif;
  letter-spacing: 3rpx;
  font-weight: normal;
}
.title {
  display: block;
  font-size: 56rpx;
  margin: 8rpx 0 48rpx;
}
.eyebrow {
  display: block;
  color: var(--theme-primary);
  font-size: 20rpx;
  letter-spacing: 6rpx;
  text-transform: uppercase;
}
.row,
.panel-head,
.section-head,
.result-head,
.block-head,
.item-top,
.item-bottom,
.quantity-panel {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}
.panel-title,
.state-title {
  font-size: 36rpx;
}
.panel {
  border-top: 1rpx solid var(--line);
  padding: 36rpx 0;
}
.muted,
.state-text,
.section-count,
.result-count,
.load-more,
.spec-empty,
.spec-hint,
.item-spec,
.panel-more {
  font-size: 24rpx;
  color: var(--muted);
}
.state-box {
  padding: 140rpx 0;
  display: flex;
  flex-direction: column;
  gap: 24rpx;
  align-items: center;
  text-align: center;
}
.state-btn,
.primary,
.action-btn,
.checkout-btn {
  background: var(--theme-text);
  color: var(--theme-surface);
  text-align: center;
  padding: 28rpx 36rpx;
  font-size: 26rpx;
  letter-spacing: 4rpx;
  border-radius: 0;
}
.dock,
.checkout-bar,
.action-bar {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  z-index: 5;
  padding: 28rpx 36rpx calc(28rpx + env(safe-area-inset-bottom));
  background: var(--theme-surface);
  border-top: 1rpx solid var(--line);
  display: flex;
  gap: 20rpx;
  align-items: center;
  justify-content: space-between;
}
.product-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 48rpx 24rpx;
  margin: 36rpx 0;
  align-items: start;
}
.product-cover {
  background: var(--theme-surface);
  height: 400rpx;
}
.product-img,
.item-img,
.img-placeholder {
  display: block;
  width: 100%;
  height: 100%;
}
.img-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 64rpx;
  color: var(--muted);
  background: linear-gradient(145deg, #ffffff, rgba(184, 147, 94, 0.24));
}
.product-card:nth-child(even) .img-placeholder {
  background: linear-gradient(130deg, #8b7e74, #2c2420);
  color: #f5f0e8;
}
.product-name {
  display: block;
  margin: 20rpx 0 8rpx;
  font-size: 30rpx;
}
.product-price,
.price {
  font-family: 'Times New Roman', 'Songti SC', serif;
  font-size: 32rpx;
}
.load-more {
  text-align: center;
  padding: 40rpx;
}
.stepper {
  display: flex;
  align-items: center;
  border: 1rpx solid var(--line);
}
.stepper-btn,
.stepper-count {
  width: 56rpx;
  line-height: 60rpx;
  text-align: center;
}
.card {
  padding: 36rpx;
  margin: 24rpx 0;
  background: var(--theme-surface);
}
.badge {
  color: var(--theme-primary);
  border: 1rpx solid currentColor;
  padding: 4rpx 14rpx;
  font-size: 22rpx;
}
.tabs {
  white-space: nowrap;
  border-bottom: 1rpx solid var(--line);
}
.tab {
  display: inline-block;
  margin-right: 48rpx;
  padding: 22rpx 0;
  color: var(--muted);
}
.tab.active {
  color: var(--theme-text);
  border-bottom: 3rpx solid currentColor;
}
</style>
