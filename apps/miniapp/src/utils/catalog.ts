import type { PublicProductResponse } from '@saas/contracts';
import { absolutePublicMediaUrl } from './product-view';
import { computed, ref, type Ref, type ComputedRef } from 'vue';
import { onShow, onReachBottom } from '@dcloudio/uni-app';
import { listActiveProducts } from '../api/modules/product.api';
import { getPublicStore, listPublicCategories } from '../api/modules/store.api';
import { getCurrentStoreCode, resetToDefaultStoreCode } from '../config/runtime';
import { ApiClientError } from '../api/errors';

type ProductCard = PublicProductResponse & { imageUrl: string; subtitle: string };
interface Catalog {
  products: Ref<ProductCard[]>;
  loading: Ref<boolean>;
  error: Ref<string>;
  total: Ref<number>;
  hasMore: ComputedRef<boolean>;
  load: (keyword?: string, append?: boolean) => Promise<void>;
  more: () => Promise<void>;
  retry: () => Promise<void>;
}
const demo = ['bag', 'watch', 'shoes', 'hero'];
export function demoImage(id: string): string {
  if (import.meta.env.VITE_USE_MOCK_DATA !== 'true') return '';
  const index = Array.from(id).reduce((sum, c) => sum + c.charCodeAt(0), 0);
  return '/static/demo/' + demo[index % demo.length] + '.jpg';
}
export function card(product: PublicProductResponse): ProductCard {
  return {
    ...product,
    imageUrl: absolutePublicMediaUrl(
      product.primaryImage || product.images.find((i) => i.url)?.url || demoImage(product.id),
    ),
    subtitle: [product.attributes.material, product.attributes.color].filter(Boolean).join(' · '),
  };
}
export function goDetail(id: string): void {
  void uni.navigateTo({ url: '/pages/product/detail?id=' + encodeURIComponent(id) });
}
export function openSearch(): void {
  void uni.navigateTo({ url: '/pages/search/index' });
}
export function useStoreName(): Ref<string> {
  const name = ref('精选好物');
  async function refresh(): Promise<void> {
    const code = getCurrentStoreCode();
    name.value = '精选好物';
    if (!code) return;
    try {
      const store = await getPublicStore(code);
      if (code === getCurrentStoreCode() && store.name) name.value = store.open===false?store.name+' · 休息中':store.name;
    } catch {
      name.value = '精选好物';
    }
  }
  onShow(() => {
    void refresh();
  });
  return name;
}

export const pendingCategory = ref<string | null>(null);
export function useCatalog(category?: Ref<string>, pageSize = 20): Catalog {
  const products = ref<ReturnType<typeof card>[]>([]);
  const loading = ref(false);
  const error = ref('');
  const total = ref(0);
  const hasMore = computed(() => products.value.length < total.value);
  let page = 0;
  let version = 0;
  let query = '';
  let scope = '';
  let retryAppend = false;
  async function load(keyword = '', append = false): Promise<void> {
    const request = ++version;
    const code = getCurrentStoreCode();
    query = keyword;
    error.value = '';
    loading.value = true;
    const nextScope = JSON.stringify([code, category?.value, keyword]);
    if (scope !== nextScope) {
      scope = nextScope;
      append = false;
      products.value = [];
      total.value = 0;
      page = 0;
    }
    retryAppend = append;
    try {
      const data = await listActiveProducts({
        page: append ? page + 1 : 1,
        pageSize,
        categoryId: category?.value || undefined,
        keyword: keyword || undefined,
        sortBy: 'createdAt',
        sortOrder: 'desc',
      });
      if (request !== version || code !== getCurrentStoreCode()) return;
      const rows = data.list.map(card);
      products.value = append ? products.value.concat(rows) : rows;
      total.value = data.list.length ? data.total : products.value.length;
      page = data.page;
    } catch (e) {
      if (request !== version || code !== getCurrentStoreCode()) return;
      // 本地缓存的店铺码失效（404）时自动回落默认店重试一次，避免卡在“店铺不存在”。
      if (e instanceof ApiClientError && e.code === 40400 && resetToDefaultStoreCode()) {
        loading.value = false;
        return load(keyword, false);
      }
      if (request === version) error.value = e instanceof Error ? e.message : '商品加载失败';
    } finally {
      if (request === version) loading.value = false;
    }
  }
  async function more(): Promise<void> {
    if (error.value && !loading.value) return retry();
    if (hasMore.value && !loading.value) return load(query, true);
  }
  function retry(): Promise<void> {
    return load(query, retryAppend);
  }
  onReachBottom(more);
  return { products, loading, error, total, hasMore, load, more, retry };
}

export function useCategories(): {
  categories: Ref<Awaited<ReturnType<typeof listPublicCategories>>>;
  failed: Ref<boolean>;
  refreshCategories: () => Promise<void>;
} {
  const categories = ref<Awaited<ReturnType<typeof listPublicCategories>>>([]);
  const failed = ref(false);
  let version = 0;
  let store: string | null = null;
  async function refreshCategories(): Promise<void> {
    const current = ++version;
    const code = getCurrentStoreCode();
    failed.value = false;
    if (store !== code) categories.value = [];
    store = code;
    if (!code) return;
    try {
      const rows = await listPublicCategories(code);
      if (current === version && code === getCurrentStoreCode()) categories.value = rows;
    } catch {
      if (current === version) failed.value = true;
    }
  }
  return { categories, refreshCategories, failed };
}
