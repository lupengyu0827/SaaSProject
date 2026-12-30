import type {
  MerchantOverview,
  MerchantStore,
  StaffInput,
  StaffMember,
  CreateShipmentRequest,
  ShipmentResponse,
  OrderPageResponse,
  OrderResponse,
  PosSaleRequest,
  ConfirmPrivateSaleResponse,
} from '@saas/contracts';
import { request } from '../client';
const base = '/commerce/';
export const overview = (): Promise<MerchantOverview> =>
  request<MerchantOverview>({ path: base + 'merchant-overview' });
export const settings = (data?: MerchantStore): Promise<MerchantStore> =>
  request<MerchantStore>({ path: base + 'store-settings', method: data ? 'PUT' : 'GET', data });
export const staff = (data?: StaffInput): Promise<StaffMember[]> =>
  request<StaffMember[]>({ path: base + 'staff', method: data ? 'POST' : 'GET', data });
export const disable = (id: string): Promise<StaffMember[]> =>
  request<StaffMember[]>({
    path: base + 'staff/' + encodeURIComponent(id) + '/disable',
    method: 'POST',
  });
export const sell = (data: PosSaleRequest): Promise<ConfirmPrivateSaleResponse> =>
  request<ConfirmPrivateSaleResponse>({ path: base + 'private-sales', method: 'POST', data });
export const orders = (cursor?: string): Promise<OrderPageResponse> =>
  request<OrderPageResponse>({ path: base + 'orders', query: { cursor, limit: 30 } });
const path = (id: string): string => base + 'orders/' + encodeURIComponent(id);
export const order = (id: string): Promise<OrderResponse> =>
  request<OrderResponse>({ path: path(id) });
export const shipments = (id: string): Promise<ShipmentResponse[]> =>
  request<ShipmentResponse[]>({ path: path(id) + '/shipments' });
export const ship = (id: string, data: CreateShipmentRequest): Promise<ShipmentResponse> =>
  request<ShipmentResponse>({ path: path(id) + '/shipments', method: 'POST', data });

import type {CampaignReport,StoreCampaign} from '@saas/contracts';
export const campaign=(data?:StoreCampaign):Promise<CampaignReport>=>request<CampaignReport>({path:base+'campaign',method:data?'PUT':'GET',data});
