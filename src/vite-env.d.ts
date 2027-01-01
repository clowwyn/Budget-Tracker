/// <reference types="vite/client" />

declare const __APP_VERSION__: string;
declare const __COMMIT_HASH__: string;
declare const __COMMIT_NAME__: string;

interface Window {
  /** Native Android bridge injected by MainActivity. */
  BloomNative?: {
    setLightStatusBars?: (light: boolean) => void;
  };
  __bloomApplyInsets?: (top: number, bottom: number, left: number, right: number) => void;
}
