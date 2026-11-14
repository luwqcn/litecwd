export type Bindings = {
  LITECWD_DB: D1Database
  LITECWD_AUTH_KV: KVNamespace;
  ALLOW_ORIGIN: string
  MAIL_GATEWAY_URL?: string
  MAIL_GATEWAY_TOKEN?: string
  ADMIN_NAME: string
  ADMIN_PASSWORD: string
}
