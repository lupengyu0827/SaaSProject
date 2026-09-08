/** 商家库存命令 API：调用 Gateway 转发至 Core 的库存账目操作。 */
import type {
  InventoryBalanceResponse,
  InventoryCommandRequest,
  InventoryOperation,
  InventoryTransactionResponse,
} from '@saas/contracts';

import { request } from '../client';

const INVENTORY_SOURCE = 'merchant-inventory';

/** 查询变体的库存余额（在手 / 锁定 / 可用）。 */
export function getInventoryBalance(variantId: string): Promise<InventoryBalanceResponse> {
  return request<InventoryBalanceResponse>({
    path: `/commerce/inventory/${variantId}`,
    source: INVENTORY_SOURCE,
    fallbackMessage: '库存操作失败',
  });
}

/**
 * 提交库存账目命令（lock / unlock / in / out / adjustment / refund）。
 * 参考号 referenceType+referenceId 组成幂等键，相同组合重试只返回原事务。
 */
export function executeInventoryCommand(
  operation: InventoryOperation,
  input: InventoryCommandRequest,
): Promise<InventoryTransactionResponse> {
  return request<InventoryTransactionResponse>({
    path: `/commerce/inventory/${operation}`,
    method: 'POST',
    data: input,
    source: INVENTORY_SOURCE,
    fallbackMessage: '库存操作失败',
  });
}

/** 锁单：quantity 件商品从可用库存转入锁定库存。 */
export function lockInventory(
  variantId: string,
  quantity: number,
  options: { referenceType?: string; referenceId?: string; reason?: string } = {},
): Promise<InventoryTransactionResponse> {
  return executeInventoryCommand('lock', {
    variantId,
    quantity,
    referenceType: options.referenceType ?? 'manual_lock',
    referenceId: options.referenceId ?? variantId,
    reason: options.reason ?? '商家端手动锁单',
  });
}

/** 解锁：quantity 件商品从锁定库存返还可用库存。 */
export function unlockInventory(
  variantId: string,
  quantity: number,
  options: { referenceType?: string; referenceId?: string; reason?: string } = {},
): Promise<InventoryTransactionResponse> {
  return executeInventoryCommand('unlock', {
    variantId,
    quantity,
    referenceType: options.referenceType ?? 'manual_unlock',
    referenceId: options.referenceId ?? variantId,
    reason: options.reason ?? '商家端手动解锁',
  });
}
