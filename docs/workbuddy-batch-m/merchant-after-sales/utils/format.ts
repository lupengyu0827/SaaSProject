/**
 * 格式化工具：金额 / 时间 / 状态标签样式
 * 与客户端使用同一套格式化口径，保证两端展示一致。
 */
import {
  AfterSalesStatus,
  STATUS_COLOR,
  STATUS_LABEL,
} from '../types/after-sales';

/**
 * 金额格式化：分 -> ¥xx,xxx.xx
 * @param fen 金额（单位：分）
 */
export function formatAmount(fen: number): string {
  if (!Number.isFinite(fen)) return '¥0.00';
  const fixed = (Math.abs(fen) / 100).toFixed(2);
  const [intPart, decPart] = fixed.split('.');
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${fen < 0 ? '-' : ''}¥${grouped}.${decPart}`;
}

/**
 * 时间格式化：毫秒时间戳 -> YYYY-MM-DD HH:mm
 */
export function formatTime(ts: number): string {
  if (!Number.isFinite(ts)) return '--';
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}`;
}

/**
 * 状态中文文案（与客户端共用同一映射）
 */
export function statusLabel(status: AfterSalesStatus): string {
  return STATUS_LABEL[status] ?? status;
}

/**
 * 状态标签内联样式（文字色 + 浅底色，色板与 CSS 变量 --as-status-* 一致）
 */
export function statusTagStyle(
  status: AfterSalesStatus,
): Record<string, string> {
  const color = STATUS_COLOR[status] ?? '#4e5969';
  return {
    color,
    backgroundColor: `${color}1a`,
    borderColor: `${color}55`,
  };
}
