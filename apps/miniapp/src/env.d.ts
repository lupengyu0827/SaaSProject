/// <reference types="@dcloudio/types" />
/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_DEMO_STORE_CODE?: string;
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_DEMO_ACCESS_TOKEN?: string;
  readonly VITE_USE_MOCK_DATA?: string;
  readonly VITE_ENABLE_WECHAT_PHONE_MOCK?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare module '*.vue' {
  import type { DefineComponent } from 'vue';

  const component: DefineComponent<Record<string, never>, Record<string, never>, unknown>;
  export default component;
}
