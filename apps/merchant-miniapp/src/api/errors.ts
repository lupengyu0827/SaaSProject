/** 商家小程序统一 API 错误。 */
export class MerchantApiError extends Error {
  constructor(
    message: string,
    readonly statusCode?: number,
    readonly traceId?: string,
    /** 失败信封的 data（如商品资料校验 issues），供调用方展开明细。 */
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'MerchantApiError';
  }
}
