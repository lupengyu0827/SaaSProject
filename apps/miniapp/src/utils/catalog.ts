import type { PublicProductResponse } from '@saas/contracts';
import { computed, ref, type Ref, type ComputedRef } from 'vue';
import { onShow, onReachBottom } from '@dcloudio/uni-app';
import { listActiveProducts } from '../api/modules/product.api';
import { getPublicStore } from '../api/modules/store.api';
import { getApiBaseUrl, getCurrentStoreCode, resetToDefaultStoreCode } from '../config/runtime';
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
  const index = Array.from(id).reduce((sum, c) => sum + c.charCodeAt(0), 0);
  return '/static/demo/' + demo[index % demo.length] + '.jpg';
}
function absoluteImageUrl(url: string): string {
  if (!url || url.startsWith('http') || url.startsWith('/static/')) return url;
  return getApiBaseUrl() + url.replace(/^\/api/, '');
}
export function card(product: PublicProductResponse): ProductCard {
  return {
    ...product,
    imageUrl: absoluteImageUrl(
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
      if (code === getCurrentStoreCode() && store.name) name.value = store.name;
    } catch {
      name.value = '精选好物';
    }
  }
  onShow(() => {
    void refresh();
  });
  return name;
}

export const pendingCategory = ref('');
export function useCatalog(paginate = true): Catalog {
  const products = ref<ReturnType<typeof card>[]>([]);
  const loading = ref(false);
  const error = ref('');
  const total = ref(0);
  const hasMore = computed(() => products.value.length < total.value);
  let page = 0;
  let version = 0;
  let query = '';
  async function load(keyword = '', append = false): Promise<void> {
    const request = ++version;
    const code = getCurrentStoreCode();
    query = keyword;
    error.value = '';
    loading.value = true;
    if (!append) {
      products.value = [];
      total.value = 0;
      page = 0;
    }
    try {
      const data = await listActiveProducts({
        page: page + 1,
        pageSize: 20,
        keyword: keyword || undefined,
        sortBy: 'createdAt',
        sortOrder: 'desc',
      });
      if (request !== version || code !== getCurrentStoreCode()) return;
      products.value.push(...data.list.map(card));
      total.value = data.list.length ? data.total : products.value.length;
      page = data.page;
    } catch (e) {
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
    if (hasMore.value && !loading.value) return load(query, true);
  }
  function retry(): Promise<void> {
    return load(query, page > 0);
  }
  if (paginate) onReachBottom(more);
  return { products, loading, error, total, hasMore, load, more, retry };
}

// 公开契约只返回分类和品牌 ID。没有可读名称时用序号显示，避免暴露内部编号。
export function groupKey(p: PublicProductResponse): string {
  if (p.categoryId) return 'category:' + p.categoryId;
  if (p.brandId) return 'brand:' + p.brandId;
  return 'tag:' + (p.attributes.material || p.attributes.color || '其他');
}
export function groupProducts(rows: PublicProductResponse[]): { id: string; name: string }[] {
  return [...new Set(rows.map(groupKey))].map((id, index) => ({
    id,
    name: id.startsWith('tag:')
      ? id.slice(4)
      : (id.startsWith('category:') ? '分类 ' : '品牌 ') + (index + 1),
  }));
}
