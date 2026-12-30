interface MenuEntry {
  label: string;
  icon: string;
  route: string;
}

function entry(label: string, icon: string, path: string): MenuEntry {
  return { label, icon: '/static/merchant/' + icon + '.png', route: '/pages/' + path };
}

export const tradeTools = [
  entry('订单管理', 'orders', 'order/list'),
  entry('购买意向', 'intent', 'intents/index'),
  entry('销售单据', 'receipt', 'sales/index'),
  entry('锁单中', 'lock', 'lock/list'),
];
export const categories = entry('分类管理', 'categories', 'products/categories');
export const catalogTools = [
  entry('在售商品', 'active', 'products/active'),
  entry('仓库', 'warehouse', 'warehouse/list'),
  entry('商品管理', 'products', 'products/index'),
  categories,
];
export const campaign = entry('店铺运营', 'campaign', 'profile/campaign');
export const ownerTools = [
  entry('员工管理', 'staff', 'profile/staff'),
  entry('店铺设置', 'settings', 'profile/contact-settings'),
];
export function navigateTool(item: MenuEntry): void {
  void uni.navigateTo({ url: item.route });
}
