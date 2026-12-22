/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** The pronunciation assess function, e.g. https://<app>.azurewebsites.net/api/assess. */
  readonly VITE_ASSESS_URL?: string;
}
