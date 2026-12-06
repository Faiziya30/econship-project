export interface TradeTrustRuntimeConfig {
  apiUrl: string;
  socketUrl: string;
}

declare global {
  var __TRADETRUST_CONFIG__: TradeTrustRuntimeConfig | undefined;
}

const runtime = globalThis.__TRADETRUST_CONFIG__;

export const environment = {
  production: false,
  apiUrl: runtime?.apiUrl ?? 'http://localhost:5000/api',
  socketUrl: runtime?.socketUrl ?? 'http://localhost:5000'
};
