import type { ProductImageResponse } from '@saas/contracts';

/** 比较编辑器图片顺序与服务端绑定结果，避免遗漏新增图片或顺序调整。 */
export function needsDraftMediaBinding(
  serverImages: ProductImageResponse[],
  editorAssetIds: string[],
): boolean {
  const serverAssetIds = serverImages.flatMap(({ assetId }) => (assetId ? [assetId] : []));
  return (
    serverAssetIds.length !== editorAssetIds.length ||
    serverAssetIds.some((assetId, index) => assetId !== editorAssetIds[index])
  );
}
