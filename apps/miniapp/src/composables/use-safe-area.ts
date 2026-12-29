/** 安全区域：返回状态栏与导航栏高度，供自定义导航栏页面适配刘海屏。 */
import { ref } from 'vue';

export interface SafeAreaInfo {
  statusBarHeight: number;
  navigationBarHeight: number;
  safeAreaBottom: number;
  /** 屏幕宽度；用于判断自定义顶栏能否同时容纳品牌字与右侧动作。 */
  screenWidth: number;
  /** 微信胶囊宽度；自定义顶栏右侧内容必须避让。 */
  capsuleWidth: number;
  /** 胶囊距屏幕右缘的距离。 */
  capsuleRightGap: number;
}

type SystemInfo = ReturnType<typeof uni.getSystemInfoSync>;
type MenuButtonRect = ReturnType<NonNullable<typeof uni.getMenuButtonBoundingClientRect>>;

const cache = ref<SafeAreaInfo | null>(null);

/**
 * ⚠️ 编译器约束：`try` / `catch` 块内不得声明局部变量。
 * uni-app 用 esbuild 压缩产物时，可能把块级 `const` 压缩成与模块别名相同的短名；
 * 微信开发者工具「ES6 转 ES5」会把块级 `const` 提升为函数顶部的 `var`，从而提前
 * 遮蔽模块别名（本文件即 `cache`），运行时报 `Cannot read properties of undefined`。
 * 因此这里把 `sys` / `menu` 提到函数顶层声明，`try` 内只做赋值。
 */
export function useSafeArea(): SafeAreaInfo {
  if (cache.value) return cache.value;

  let statusBarHeight = 0;
  let navigationBarHeight = 44;
  let safeAreaBottom = 0;
  let screenWidth = 375;
  let capsuleWidth = 87;
  let capsuleRightGap = 7;
  let systemInfo: SystemInfo | undefined;
  let menu: MenuButtonRect | undefined;

  try {
    systemInfo = uni.getSystemInfoSync();
    statusBarHeight = systemInfo.statusBarHeight ?? 0;
    screenWidth = systemInfo.screenWidth || 375;
    safeAreaBottom =
      systemInfo.safeAreaInsets?.bottom ??
      (systemInfo.safeArea?.bottom
        ? Math.max(0, systemInfo.screenHeight - systemInfo.safeArea.bottom)
        : 0);

    menu = uni.getMenuButtonBoundingClientRect?.();
    if (menu && menu.height) {
      navigationBarHeight = (menu.top - statusBarHeight) * 2 + menu.height;
      capsuleWidth = menu.width || capsuleWidth;
      capsuleRightGap = Math.max(0, screenWidth - menu.right);
    } else {
      // 拿不到胶囊时按 iOS 44px + Android 48px 保守估算
      navigationBarHeight = systemInfo.platform === 'ios' ? 44 : 48;
    }
  } catch {
    // 降级到常见刘海屏数值
    statusBarHeight = 44;
    navigationBarHeight = 44;
  }

  const info: SafeAreaInfo = {
    statusBarHeight,
    navigationBarHeight,
    safeAreaBottom,
    screenWidth,
    capsuleWidth,
    capsuleRightGap,
  };
  cache.value = info;
  return info;
}
