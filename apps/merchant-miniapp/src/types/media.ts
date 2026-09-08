/** 商品媒体上传条目：入库表单与图片网格组件共享。 */
export interface ImageItem {
  path: string;
  assetId: string;
  uploading: boolean;
  progress: number;
  error: boolean;
}

/** 入库表单的图片分组（key 对应提交字段）。 */
export type ImageGroupKey = 'product' | 'detail' | 'recycling' | 'warranty' | 'remark';
