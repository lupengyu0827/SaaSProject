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

page {
  min-height: 100%;
  color: $text-primary;
  background: $bg-base;
  font-family: 'PingFang SC', system-ui, sans-serif;
}

view,
text,
button {
  box-sizing: border-box;
}
</style>
