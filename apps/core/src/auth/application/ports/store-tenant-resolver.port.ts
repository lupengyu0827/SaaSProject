export const STORE_TENANT_RESOLVER_PORT = Symbol('STORE_TENANT_RESOLVER_PORT');

/** 消费者入口店铺码解析端口；返回值只在服务端认证用例内使用。 */
export interface StoreTenantResolverPort {
  resolveTenantId(storeCode: string): Promise<string>;
}
