/** 商家媒体 API：创建会话、上传文件并确认租户级临时资产。 */
import type {
  ConfirmMediaUploadRequest,
  CreateMediaUploadSessionRequest,
  MediaAssetResponse,
  MediaUploadSessionResponse,
} from '@saas/contracts';

import { absoluteMediaUrl } from '../../utils/media-url';
import { buildAuthHeaders, request } from '../client';
import { unwrapApiData } from '../envelope';
import { MerchantApiError } from '../errors';

const MEDIA_SOURCE = 'merchant-media';

/** 创建短时上传会话。 */
export function createMediaUploadSession(
  input: CreateMediaUploadSessionRequest,
): Promise<MediaUploadSessionResponse> {
  if (input.purpose === 'product' && (input.mimeType === 'image/webp' || /\.webp$/i.test(input.fileName))) {
    return Promise.reject(new Error('为兼容微信客户端，请先将 WebP 转为 JPG 或 PNG'));
  }
  return request<MediaUploadSessionResponse>({
    path: '/media/upload-sessions',
    method: 'POST',
    data: input,
    source: MEDIA_SOURCE,
    fallbackMessage: '图片上传失败，请稍后重试',
  });
}

/** 将手机本地文件上传到已创建的会话。 */
export function uploadMediaFile(
  session: MediaUploadSessionResponse,
  filePath: string,
  onProgress: (progress: number) => void,
): { task: UniApp.UploadTask; result: Promise<MediaUploadSessionResponse> } {
  let task!: UniApp.UploadTask;
  const result = new Promise<MediaUploadSessionResponse>((resolve, reject) => {
    task = uni.uploadFile({
      url: absoluteMediaUrl(session.uploadUrl),
      filePath,
      name: 'file',
      timeout: 60_000,
      header: buildAuthHeaders(MEDIA_SOURCE),
      success: (response) => parseUploadResponse(response, resolve, reject),
      fail: (failure) => reject(new MerchantApiError(failure.errMsg || '图片上传失败')),
    });
    task.onProgressUpdate(({ progress }) => onProgress(progress));
  });
  return { task, result };
}

/** 确认对象完整性并生成可绑定业务的临时媒体资产。 */
export function confirmMediaUpload(
  sessionId: string,
  input: ConfirmMediaUploadRequest = {},
): Promise<MediaAssetResponse> {
  return request<MediaAssetResponse>({
    path: `/media/upload-sessions/${sessionId}/confirm`,
    method: 'POST',
    data: input,
    source: MEDIA_SOURCE,
    fallbackMessage: '图片上传失败，请稍后重试',
  });
}

function parseUploadResponse<T>(
  response: UniApp.UploadFileSuccessCallbackResult,
  resolve: (value: T) => void,
  reject: (error: MerchantApiError) => void,
): void {
  const payload = parseJson(response.data);
  if (response.statusCode >= 200 && response.statusCode < 300) {
    resolve(unwrapApiData(payload) as T);
  } else {
    const message =
      typeof payload === 'object' && payload !== null && 'message' in payload
        ? (payload as { message?: unknown }).message
        : undefined;
    reject(new MerchantApiError(typeof message === 'string' ? message : '图片上传失败', response.statusCode));
  }
}

function parseJson(value: string): unknown {
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return { message: value || '服务返回内容无法解析' };
  }
}
