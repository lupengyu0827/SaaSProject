/**
 * 子页面（品牌/系列/型号选择等）回传结果给父页面的统一通道。
 *
 * 微信端语义：通过 uni.navigateTo({ events }) 打开的子页面，用当前页面实例的
 * getOpenerEventChannel() 获取与 opener 之间的 channel（微信基础库 2.7.3+，
 * 即微信文档 Page.getOpenerEventChannel）。uni-app 运行时只把该方法挂在页面
 * 实例 ctx 上，uni 全局并不存在 getOpenerEventChannel，因此从
 * getCurrentPages() 末位（当前被打开页）获取。
 * 非小程序端不存在该 API 时，退回上一页实例的 eventChannel。
 */
interface OpenerEventChannel {
  emit(eventName: string, data?: unknown): void;
}

interface OpenerPageLike {
  getOpenerEventChannel?: () => OpenerEventChannel;
  eventChannel?: OpenerEventChannel;
}

export function emitToOpener(eventName: string, data: unknown): void {
  const pages = getCurrentPages();
  const current = pages[pages.length - 1] as OpenerPageLike | undefined;
  if (typeof current?.getOpenerEventChannel === 'function') {
    try {
      current.getOpenerEventChannel().emit(eventName, data);
      return;
    } catch {
      // channel 不可用时退回旧路径；旧路径不可用则本次回写静默失败。
    }
  }
  const opener = pages[pages.length - 2] as OpenerPageLike | undefined;
  opener?.eventChannel?.emit(eventName, data);
}
