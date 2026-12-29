/**
 * 媒体 URL 解析器：解决新上传媒体在 <image>/<video> 组件中无法显示的问题。
 *
 * 根因（后端序列化缺陷，建议后端修）：
 *   1. 新上传资产 visibility ≠ 'public'，但商品图片序列化仍无条件输出
 *      `/api/media/public/assets/{id}/content`（product.service L328/L585）
 *      → public 端点 readPublic 对非公开资产返回 404 → <image> 不显示；
 *   2. detailMedia 按 visibility 输出（L1125），非 public 资产输出私有路径
 *      `/api/media/assets/{id}/content` → <image> 无法带鉴权头 → 403。
 *
 * 前端兜底策略：
 *   - 私有路径（/api/media/assets/）：直接 downloadFile 带 Bearer + X-Tenant-Id
 *     下载到本地临时文件渲染，结果按 URL 会话级缓存；
 *   - public 路径：先直连（正常时最优）；<image> 加载失败（onError）触发
 *     fallback —— 转私有端点带鉴权下载后再渲染；
 *   - downloadFile 严格校验 statusCode 2xx，避免把 403 的空 tempFilePath 当成功。
 */
import { reactive } from 'vue';

import { getMerchantAccessToken, getMerchantTenantId } from '../config/runtime';
import { absoluteMediaUrl } from '../utils/media-url';

/** 会话级下载缓存：私有端点绝对 URL → 本地临时路径。 */
const privateDownloadCache = new Map<string, string>();

/** public URL → 私有端点（downloadFile 需鉴权访问）。 */
function toPrivateEndpoint(path: string): string {
  return path.replace(/\/api\/media\/public\/assets\//, '/api/media/assets/');
}

/** 是否为私有媒体路径（需鉴权，<image> 直连必 403）。 */
function isPrivateMedia(path: string): boolean {
  return path.includes('/api/media/assets/') && !path.includes('/api/media/public/');
}

/** 带鉴权下载私有资产到本地临时文件，严格校验 statusCode。 */
async function downloadPrivate(absoluteUrl: string): Promise<string> {
  const cached = privateDownloadCache.get(absoluteUrl);
  if (cached) return cached;
  const token = getMerchantAccessToken();
  const tenantId = getMerchantTenantId();
  const header: Record<string, string> = {};
  if (token) header.Authorization = `Bearer ${token}`;
  if (tenantId) header['X-Tenant-Id'] = tenantId;
  const tempFilePath: string = await new Promise<string>((resolve, reject) => {
    uni.downloadFile({
      url: absoluteUrl,
      header,
      success: (res) => {
        if (res.statusCode >= 200 && res.statusCode < 300 && res.tempFilePath) {
          resolve(res.tempFilePath);
        } else {
          reject(new Error(`媒体下载失败 HTTP ${res.statusCode ?? 'unknown'}`));
        }
      },
      fail: reject,
    });
  });
  privateDownloadCache.set(absoluteUrl, tempFilePath);
  return tempFilePath;
}

/** 解析一批媒体路径：私有路径异步下载到本地，其余保持直连。 */
export function useMediaResolver(): {
  resolve: (paths: Array<string | null | undefined>) => Promise<void>;
  /** <image> 加载失败兜底：public URL 404 时转私有端点下载。 */
  fallback: (path?: string | null) => Promise<void>;
  /** 渲染用 URL：已下载返回本地临时文件，否则返回绝对地址。 */
  srcOf: (path?: string | null) => string;
} {
  const resolved = reactive<Record<string, string>>({});

  async function resolve(paths: Array<string | null | undefined>): Promise<void> {
    const jobs: Array<Promise<void>> = [];
    for (const raw of paths) {
      if (!raw) continue;
      if (!isPrivateMedia(raw)) continue;
      const absolute = absoluteMediaUrl(raw);
      if (privateDownloadCache.has(absolute) || resolved[absolute]) continue;
      jobs.push(
        (async (): Promise<void> => {
          try {
            resolved[absolute] = await downloadPrivate(absolute);
          } catch {
            // 下载失败保留原 URL（后端 public 化后自动恢复直连）。
          }
        })(),
      );
    }
    await Promise.all(jobs);
  }

  async function fallback(path?: string | null): Promise<void> {
    if (!path) return;
    const absolute = absoluteMediaUrl(path);
    if (resolved[absolute] || privateDownloadCache.has(absolute)) return;
    try {
      const privateAbsolute = absoluteMediaUrl(toPrivateEndpoint(path));
      resolved[absolute] = await downloadPrivate(privateAbsolute);
    } catch {
      // 保持原 URL（此时可能仍不可见，后端修复 visibility 后直连恢复）。
    }
  }

  function srcOf(path?: string | null): string {
    if (!path) return '';
    const absolute = absoluteMediaUrl(path);
    return resolved[absolute] ?? absolute;
  }

  return { resolve, fallback, srcOf };
}
