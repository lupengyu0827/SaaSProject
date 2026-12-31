/**
 * 售后模块 mock 数据与模拟服务
 *
 * TODO(接口接入)：本文件中的所有 fetch/audit 函数均为 mock 实现，
 * 接入真实后端时，将函数体替换为 uni.request / 封装的 http client 调用即可，
 * 函数签名（入参、返回 Promise 的数据结构）保持不变，页面无需改动：
 *   - fetchAfterSalesList   -> GET  /api/merchant/after-sales?statuses=...
 *   - fetchAfterSalesDetail -> GET  /api/merchant/after-sales/:id
 *   - fetchTabCounts        -> GET  /api/merchant/after-sales/counts
 *   - auditAfterSales       -> POST /api/merchant/after-sales/:id/audit
 *   - fetchRefundQueue      -> GET  /api/merchant/refunds?status=refunding
 *   - auditRefund           -> POST /api/merchant/refunds/:id/audit
 */
import {
  AfterSalesOrder,
  AfterSalesStatus,
  AfterSalesTabKey,
  AfterSalesType,
  AuditAction,
  RefundAuditAction,
  TAB_STATUS_MAP,
} from '../types/after-sales';

/**
 * 错误态调试开关：置为 true 后所有请求会随机失败（约 50% 概率），
 * 用于验证页面的错误状态与重试逻辑。默认为 false。
 */
export const SIMULATE_ERROR = false;

/** 模拟网络延迟（毫秒） */
const MOCK_LATENCY = 350;

function delay<T>(data: T): Promise<T> {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      if (SIMULATE_ERROR && Math.random() < 0.5) {
        reject(new Error('网络异常，请稍后重试'));
        return;
      }
      resolve(data);
    }, MOCK_LATENCY);
  });
}

const now = Date.now();
const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;

/** mock 数据库（模块内可变，操作后直接更新，返回列表时可见最新状态） */
const db: AfterSalesOrder[] = [
  {
    id: 'as-1001',
    afterSalesNo: 'AS202505120001',
    orderNo: 'E20250510102345',
    type: AfterSalesType.RefundOnly,
    status: AfterSalesStatus.Pending,
    reason: '商品质量问题',
    description: '收到商品后发现外壳有明显划痕，影响使用，申请仅退款。',
    evidences: [
      'https://picsum.photos/seed/evidence-a1/600/600',
      'https://picsum.photos/seed/evidence-a2/600/600',
    ],
    applyAmount: 12900,
    applyTime: now - 2 * HOUR,
    goods: {
      id: 'g-001',
      title: '无线蓝牙耳机 主动降噪版',
      sku: '黑色 / 标准版',
      image: 'https://picsum.photos/seed/goods-001/300/300',
      price: 12900,
      quantity: 1,
    },
    customer: { name: '张先生', phone: '138****5678' },
    refund: {
      channel: 'wechat',
      channelLabel: '微信支付',
      accountMasked: '微信零钱（138****5678）',
      amount: 12900,
      expectedArrival: '1-3 个工作日原路退回',
    },
    records: [{ time: now - 2 * HOUR, text: '客户提交售后申请' }],
  },
  {
    id: 'as-1002',
    afterSalesNo: 'AS202505120002',
    orderNo: 'E20250509119876',
    type: AfterSalesType.ReturnRefund,
    status: AfterSalesStatus.Pending,
    reason: '尺码不合适',
    description: '衣服尺码偏小，穿着不合身，申请退货退款。',
    evidences: ['https://picsum.photos/seed/evidence-b1/600/600'],
    applyAmount: 25900,
    applyTime: now - 5 * HOUR,
    goods: {
      id: 'g-002',
      title: '纯棉休闲衬衫 2025 春季新款',
      sku: '白色 / L 码',
      image: 'https://picsum.photos/seed/goods-002/300/300',
      price: 25900,
      quantity: 1,
    },
    customer: { name: '李女士', phone: '137****9021' },
    refund: {
      channel: 'alipay',
      channelLabel: '支付宝',
      accountMasked: '支付宝账户（137****9021）',
      amount: 25900,
      expectedArrival: '1-3 个工作日原路退回',
    },
    records: [{ time: now - 5 * HOUR, text: '客户提交售后申请' }],
  },
  {
    id: 'as-1003',
    afterSalesNo: 'AS202505110089',
    orderNo: 'E20250508105521',
    type: AfterSalesType.Exchange,
    status: AfterSalesStatus.Pending,
    reason: '发错商品',
    description: '收到的颜色与下单不符，申请换货。',
    evidences: [
      'https://picsum.photos/seed/evidence-c1/600/600',
      'https://picsum.photos/seed/evidence-c2/600/600',
      'https://picsum.photos/seed/evidence-c3/600/600',
    ],
    applyAmount: 0,
    applyTime: now - 1 * DAY,
    goods: {
      id: 'g-003',
      title: '便携保温杯 500ml',
      sku: '米白色 / 500ml',
      image: 'https://picsum.photos/seed/goods-003/300/300',
      price: 8900,
      quantity: 2,
    },
    customer: { name: '王先生', phone: '150****3344' },
    records: [{ time: now - 1 * DAY, text: '客户提交售后申请' }],
  },
  {
    id: 'as-1004',
    afterSalesNo: 'AS202505110076',
    orderNo: 'E20250507108899',
    type: AfterSalesType.RefundOnly,
    status: AfterSalesStatus.Refunding,
    reason: '少发/漏发',
    description: '订单中有 1 件商品未收到，申请退还该件商品款项。',
    evidences: ['https://picsum.photos/seed/evidence-d1/600/600'],
    applyAmount: 5900,
    applyTime: now - 2 * DAY,
    goods: {
      id: 'g-004',
      title: '桌面收纳盒三件套',
      sku: '灰色 / 三件套',
      image: 'https://picsum.photos/seed/goods-004/300/300',
      price: 5900,
      quantity: 1,
    },
    customer: { name: '赵女士', phone: '186****2210' },
    refund: {
      channel: 'wechat',
      channelLabel: '微信支付',
      accountMasked: '微信零钱（186****2210）',
      amount: 5900,
      expectedArrival: '1-3 个工作日原路退回',
    },
    records: [
      { time: now - 1 * DAY, text: '商家同意售后申请，进入退款审核' },
      { time: now - 2 * DAY, text: '客户提交售后申请' },
    ],
  },
  {
    id: 'as-1005',
    afterSalesNo: 'AS202505100045',
    orderNo: 'E20250505103342',
    type: AfterSalesType.Exchange,
    status: AfterSalesStatus.Processing,
    reason: '商品质量问题',
    description: '耳机左耳无声，商家已同意换货，等待客户寄回。',
    evidences: ['https://picsum.photos/seed/evidence-e1/600/600'],
    applyAmount: 0,
    applyTime: now - 3 * DAY,
    goods: {
      id: 'g-005',
      title: '有线入耳式耳机',
      sku: '银色 / 3.5mm',
      image: 'https://picsum.photos/seed/goods-005/300/300',
      price: 6900,
      quantity: 1,
    },
    customer: { name: '陈先生', phone: '139****8877' },
    records: [
      { time: now - 2 * DAY - 3 * HOUR, text: '商家同意换货，等待客户寄回商品' },
      { time: now - 3 * DAY, text: '客户提交售后申请' },
    ],
  },
  {
    id: 'as-1006',
    afterSalesNo: 'AS202505090032',
    orderNo: 'E20250503101120',
    type: AfterSalesType.RefundOnly,
    status: AfterSalesStatus.Refunded,
    reason: '多拍/拍错',
    description: '重复下单，申请退掉其中一单。',
    evidences: [],
    applyAmount: 19900,
    applyTime: now - 6 * DAY,
    goods: {
      id: 'g-006',
      title: '机械键盘 87 键',
      sku: '茶轴 / 白色背光',
      image: 'https://picsum.photos/seed/goods-006/300/300',
      price: 19900,
      quantity: 1,
    },
    customer: { name: '刘女士', phone: '135****6690' },
    refund: {
      channel: 'alipay',
      channelLabel: '支付宝',
      accountMasked: '支付宝账户（135****6690）',
      amount: 19900,
      expectedArrival: '已退回原支付账户',
    },
    records: [
      { time: now - 4 * DAY, text: '退款审核通过，退款完成' },
      { time: now - 5 * DAY, text: '商家同意售后申请，进入退款审核' },
      { time: now - 6 * DAY, text: '客户提交售后申请' },
    ],
  },
  {
    id: 'as-1007',
    afterSalesNo: 'AS202505080021',
    orderNo: 'E20250501100078',
    type: AfterSalesType.ReturnRefund,
    status: AfterSalesStatus.Rejected,
    reason: '商品质量问题',
    description: '称商品有瑕疵申请退货退款。',
    evidences: ['https://picsum.photos/seed/evidence-f1/600/600'],
    applyAmount: 34900,
    applyTime: now - 8 * DAY,
    goods: {
      id: 'g-007',
      title: '真皮单肩包',
      sku: '棕色 / 中号',
      image: 'https://picsum.photos/seed/goods-007/300/300',
      price: 34900,
      quantity: 1,
    },
    customer: { name: '孙女士', phone: '152****4488' },
    refund: {
      channel: 'wechat',
      channelLabel: '微信支付',
      accountMasked: '微信零钱（152****4488）',
      amount: 34900,
      expectedArrival: '1-3 个工作日原路退回',
    },
    rejectReason: '经核实商品为正常使用痕迹，非质量问题，不符合退货退款条件。',
    records: [
      { time: now - 7 * DAY, text: '商家拒绝售后申请：不符合退货退款条件' },
      { time: now - 8 * DAY, text: '客户提交售后申请' },
    ],
  },
  {
    id: 'as-1008',
    afterSalesNo: 'AS202505070015',
    orderNo: 'E20250428100056',
    type: AfterSalesType.Exchange,
    status: AfterSalesStatus.Completed,
    reason: '尺码不合适',
    description: '换大一码，已寄出换货商品并签收。',
    evidences: [],
    applyAmount: 0,
    applyTime: now - 10 * DAY,
    goods: {
      id: 'g-008',
      title: '运动跑鞋 轻量缓震',
      sku: '黑色 / 42 码',
      image: 'https://picsum.photos/seed/goods-008/300/300',
      price: 39900,
      quantity: 1,
    },
    customer: { name: '周先生', phone: '187****1133' },
    records: [
      { time: now - 9 * DAY, text: '换货完成，售后单关闭' },
      { time: now - 10 * DAY + 2 * HOUR, text: '商家同意换货' },
      { time: now - 10 * DAY, text: '客户提交售后申请' },
    ],
  },
];

/**
 * 按 tab 获取售后单列表
 * TODO(接口接入)：替换为 GET /api/merchant/after-sales?statuses=pending,refunding
 */
export function fetchAfterSalesList(
  tab: AfterSalesTabKey,
): Promise<AfterSalesOrder[]> {
  const statuses = TAB_STATUS_MAP[tab];
  const list = db
    .filter((item) => statuses.includes(item.status))
    .sort((a, b) => b.applyTime - a.applyTime)
    .map((item) => ({ ...item }));
  return delay(list);
}

/**
 * 获取各 tab 的数量徽标
 * TODO(接口接入)：替换为 GET /api/merchant/after-sales/counts
 */
export function fetchTabCounts(): Promise<Record<AfterSalesTabKey, number>> {
  const counts: Record<AfterSalesTabKey, number> = {
    audit: 0,
    processing: 0,
    done: 0,
  };
  (Object.keys(TAB_STATUS_MAP) as AfterSalesTabKey[]).forEach((tab) => {
    counts[tab] = db.filter((item) =>
      TAB_STATUS_MAP[tab].includes(item.status),
    ).length;
  });
  return delay(counts);
}

/**
 * 获取售后单详情
 * TODO(接口接入)：替换为 GET /api/merchant/after-sales/:id
 */
export function fetchAfterSalesDetail(id: string): Promise<AfterSalesOrder> {
  const found = db.find((item) => item.id === id);
  if (!found) {
    return new Promise((_, reject) =>
      setTimeout(() => reject(new Error('售后单不存在或已被删除')), MOCK_LATENCY),
    );
  }
  return delay({ ...found });
}

/**
 * 售后审核（同意 / 拒绝）
 * 状态流转见 types/after-sales.ts 顶部注释。
 * TODO(接口接入)：替换为 POST /api/merchant/after-sales/:id/audit
 */
export function auditAfterSales(
  id: string,
  action: AuditAction,
  reason?: string,
): Promise<AfterSalesOrder> {
  const target = db.find((item) => item.id === id);
  if (!target) {
    return Promise.reject(new Error('售后单不存在'));
  }
  if (target.status !== AfterSalesStatus.Pending) {
    return Promise.reject(new Error('当前状态不支持审核操作'));
  }
  if (action === 'approve') {
    // 换货进入处理中；退款类进入退款审核
    target.status =
      target.type === AfterSalesType.Exchange
        ? AfterSalesStatus.Processing
        : AfterSalesStatus.Refunding;
    target.records.unshift({
      time: Date.now(),
      text:
        target.type === AfterSalesType.Exchange
          ? '商家同意换货，进入处理中'
          : '商家同意售后申请，进入退款审核',
    });
  } else {
    target.status = AfterSalesStatus.Rejected;
    target.rejectReason = reason;
    target.records.unshift({
      time: Date.now(),
      text: `商家拒绝售后申请：${reason}`,
    });
  }
  return delay({ ...target });
}

/**
 * 获取退款审核队列（状态为 refunding 的售后单）
 * TODO(接口接入)：替换为 GET /api/merchant/refunds?status=refunding
 */
export function fetchRefundQueue(): Promise<AfterSalesOrder[]> {
  const list = db
    .filter((item) => item.status === AfterSalesStatus.Refunding)
    .sort((a, b) => b.applyTime - a.applyTime)
    .map((item) => ({ ...item }));
  return delay(list);
}

/**
 * 退款审核（通过 / 驳回）
 * 通过 -> refunded；驳回 -> processing（售后单回到处理中，可再次处理）
 * TODO(接口接入)：替换为 POST /api/merchant/refunds/:id/audit
 */
export function auditRefund(
  id: string,
  action: RefundAuditAction,
  reason?: string,
): Promise<AfterSalesOrder> {
  const target = db.find((item) => item.id === id);
  if (!target) {
    return Promise.reject(new Error('售后单不存在'));
  }
  if (target.status !== AfterSalesStatus.Refunding) {
    return Promise.reject(new Error('当前状态不支持退款审核操作'));
  }
  if (action === 'approve') {
    target.status = AfterSalesStatus.Refunded;
    if (target.refund) {
      target.refund.expectedArrival = '已退回原支付账户';
    }
    target.records.unshift({ time: Date.now(), text: '退款审核通过，退款完成' });
  } else {
    target.status = AfterSalesStatus.Processing;
    target.refundRejectReason = reason;
    target.records.unshift({
      time: Date.now(),
      text: `退款审核被驳回：${reason}，售后单回到处理中`,
    });
  }
  return delay({ ...target });
}
