import { switchCurrentStoreCode } from './runtime';

type LaunchQuery = Record<string, string | undefined>;

/**
 * 从普通分享参数或二维码 scene 中恢复公开店铺上下文。
 * scene 支持 `storeCode=s_xxx`、URL 编码后的同格式以及直接传店铺码。
 */
export function applyStoreContextFromLaunch(query: LaunchQuery | undefined): boolean {
  const storeCode = normalizeStoreCode(query?.storeCode) ?? storeCodeFromScene(query?.scene);
  return storeCode ? switchCurrentStoreCode(storeCode) : false;
}

function storeCodeFromScene(scene: string | undefined): string | null {
  if (!scene) return null;
  let decoded = scene;
  try {
    decoded = decodeURIComponent(scene);
  } catch {
    return null;
  }
  const direct = normalizeStoreCode(decoded);
  if (direct) return direct;
  const params = new URLSearchParams(decoded);
  return normalizeStoreCode(params.get('storeCode') ?? undefined);
}

function normalizeStoreCode(value: string | undefined): string | null {
  const normalized = value?.trim().toLowerCase();
  return normalized && /^s_[a-f0-9]{16}$/.test(normalized) ? normalized : null;
}
