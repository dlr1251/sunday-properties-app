/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUNNY_CHAT_ENABLED?: string;
  /** Dev only: shared password of the seed accounts, kept in .env.local. */
  readonly VITE_SEED_PASSWORD?: string;
  /** Dev only: account for the navbar quick-login button (default superadmin@sunday.com). */
  readonly VITE_DEV_LOGIN_EMAIL?: string;
  readonly VITE_SUNNY_AGENT_NAME?: string;
  readonly VITE_TURNSTILE_SITE_KEY?: string;
  readonly VITE_PUBLIC_SITE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
