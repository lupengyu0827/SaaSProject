interface TabPage {
  getTabBar?: () => { setData?: (state: { selected: number }) => void } | undefined;
}
export function syncTab(selected: number): void {
  const page = getCurrentPages().slice(-1)[0] as TabPage | undefined;
  page?.getTabBar?.()?.setData?.({ selected });
}
