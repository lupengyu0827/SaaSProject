/** 微信身份交换端口，隔离微信 API 的具体实现。 */
export const WECHAT_IDENTITY_PORT = Symbol('WECHAT_IDENTITY_PORT');
export interface WechatIdentity {
  openId: string;
  unionId?: string;
}
export interface WechatPhoneNumber {
  phoneNumber: string;
  countryCode: string;
}
export interface WechatCodeExchangeOptions {
  /** 仅供个人主体非生产联调；具体适配器必须自行再次校验服务端运行环境。 */
  allowDevelopmentMock?: boolean;
}
export interface WechatIdentityPort {
  exchangeCode(code: string, options?: WechatCodeExchangeOptions): Promise<WechatIdentity>;
  exchangePhoneCode(phoneCode: string): Promise<WechatPhoneNumber>;
}
