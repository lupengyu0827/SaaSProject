/** 小程序商品 Mock：用于无后端环境下完整演示首页、搜索与商品详情。 */
import type {
  PublicProductListQuery,
  PublicProductPageResponse,
  PublicProductResponse,
} from '@saas/contracts';

const MOCK_CREATED_AT = '2026-08-20T08:00:00.000Z';

export const MOCK_PRODUCTS: PublicProductResponse[] = [
  createMockProduct({
    id: 'mock-diamond-ring',
    code: 'OBJ-2608-001',
    name: '祖母绿切割钻石铂金戒指',
    description: '主石采用经典祖母绿切割，阶梯式刻面呈现清澈光影，适合日常珍藏与重要纪念。',
    image: '/static/images/mock/diamond-ring.jpg',
    price: '128000.00',
    originalPrice: '148000.00',
    rating: 4.9,
    reviewCount: 124,
    category: '高级珠宝',
    condition: '臻品 · 近新',
  }),
  createMockProduct({
    id: 'mock-vintage-watch',
    code: 'OBJ-2608-018',
    name: '黄金方形手动上链古董腕表',
    description: '复古比例的黄金方形表壳，搭配深棕皮革表带，保留温润自然的岁月质感。',
    image: '/static/images/mock/vintage-watch.jpg',
    price: '46500.00',
    originalPrice: '52000.00',
    rating: 4.7,
    reviewCount: 86,
    category: '典藏腕表',
    condition: '中古 · 优良',
  }),
  createMockProduct({
    id: 'mock-black-handbag',
    code: 'OBJ-2608-027',
    name: '黑色粒面皮革金扣手提包',
    description: '克制利落的廓形，粒面皮革搭配哑光金色五金，兼顾收藏价值与日常使用。',
    image: '/static/images/mock/black-handbag.jpg',
    price: '32800.00',
    originalPrice: '36800.00',
    rating: 4.8,
    reviewCount: 203,
    category: '经典箱包',
    condition: '臻品 · 轻微使用',
  }),
];

/** 按关键词返回 Mock 商品列表。 */
export function listMockProducts(query: PublicProductListQuery = {}): PublicProductPageResponse {
  const keyword = query.keyword?.trim().toLocaleLowerCase();
  const list = keyword
    ? MOCK_PRODUCTS.filter((product) =>
        [product.name, product.code, product.description ?? ''].some((value) =>
          value.toLocaleLowerCase().includes(keyword),
        ),
      )
    : MOCK_PRODUCTS;
  return { list, total: list.length, page: query.page ?? 1, pageSize: query.pageSize ?? 20 };
}

/** 根据 ID 读取 Mock 商品。 */
export function getMockProduct(productId: string): PublicProductResponse | null {
  return MOCK_PRODUCTS.find((product) => product.id === productId) ?? null;
}

interface MockProductInput {
  id: string;
  code: string;
  name: string;
  description: string;
  image: string;
  price: string;
  category: string;
  condition: string;
  originalPrice?: string;
  rating?: number;
  reviewCount?: number;
}

function createMockProduct(input: MockProductInput): PublicProductResponse {
  return {
    id: input.id,
    code: input.code,
    name: input.name,
    description: input.description,
    categoryId: null,
    brandId: null,
    attributes: {
      material: input.category,
      conditionGrade: 'excellent',
    },
    variants: [
      {
        id: `${input.id}-default`,
        specs: { 品相: input.condition },
        price: input.price,
        originalPrice: input.originalPrice ?? null,
        availableStockQty: 1,
      },
    ],
    images: [
      {
        id: `${input.id}-image`,
        assetId: null,
        url: input.image,
        altText: input.name,
        sortOrder: 0,
        isPrimary: true,
        sizeBytes: 1,
        mimeType: 'image/jpeg',
      },
    ],
    detailMedia: [],
    primaryImage: input.image,
    availableStockQty: 1,
    minimumPrice: input.price,
    maximumPrice: input.price,
    rating: input.rating ?? null,
    reviewCount: input.reviewCount ?? null,
    createdAt: MOCK_CREATED_AT,
  };
}
