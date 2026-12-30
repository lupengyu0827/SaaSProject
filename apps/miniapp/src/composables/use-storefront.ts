import { storefrontAssetId } from '@saas/contracts';
import { absolutePublicMediaUrl } from '../utils/product-view';
import { ref, type Ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import { getPublicStore } from '../api/modules/store.api';
import { getCurrentStoreCode } from '../config/runtime';
import type { Storefront, Offer } from '@saas/contracts';
export function useStorefront(): Ref<Storefront | undefined> {
  const config = ref<Storefront>();
  let version = 0;
  onShow(() => {
    void refresh();
  });
  async function refresh(): Promise<void> {
    const code = getCurrentStoreCode(),
      request = ++version;
    config.value = undefined;
    if (!code) return;
    try {
      const data = await getPublicStore(code);
      if (code === getCurrentStoreCode() && request === version) {
        const store = data.storefront;
        if (!store) return;
        const resolve = (value: string) => {
          const id = storefrontAssetId(value);
          return id
            ? absolutePublicMediaUrl(
                '/api/public/stores/' + encodeURIComponent(code) + '/media/' + id + '/content',
              )
            : value;
        };
        config.value = {
          ...store,
          banner: resolve(store.banner),
          shareImage: resolve(store.shareImage),
          categories: store.categories.map((c) => ({ ...c, icon: resolve(c.icon) })),
        };
      }
    } catch {
      if (request === version) config.value = undefined;
    }
  }
  return config;
}
export function shareStore(
  config: Ref<Storefront | undefined>,
  product?: Ref<{ id: string; name: string } | undefined>,
): { title: string; imageUrl: string | undefined; path: string } {
  return {
    title: config.value?.shareTitle || product?.value?.name || '精选好物',
    imageUrl: config.value?.shareImage || undefined,
    path:
      (product?.value
        ? '/pages/product/detail?id=' + encodeURIComponent(product.value.id) + '&'
        : '/pages/index/index?') +
      'storeCode=' +
      encodeURIComponent(getCurrentStoreCode() || ''),
  };
}
export function label(o: Offer): string {
  return '满 ¥' + o.minimum + ' 减 ' + (o.kind === 'fixed' ? '¥' + o.value : o.value + '%');
}
