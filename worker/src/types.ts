export interface Env {
  DB: D1Database;
  MEDIA: R2Bucket;
  // vars
  APP_NAME: string;
  ALLOWED_ORIGIN: string;
  PUBLIC_MEDIA_BASE: string;
  PAYMENT_MODE: 'sandbox' | 'live';
  DEFAULT_COMMISSION_RATE: string;
  DEFAULT_CURRENCY: string;
  // secrets (set with `wrangler secret put`, or worker/.dev.vars locally)
  JWT_SECRET: string;
  MPESA_CONSUMER_KEY?: string;
  MPESA_CONSUMER_SECRET?: string;
  MPESA_SHORTCODE?: string;
  MPESA_PASSKEY?: string;
  TIGO_API_KEY?: string;
  AIRTEL_CLIENT_ID?: string;
  AIRTEL_CLIENT_SECRET?: string;
  HALOPESA_API_KEY?: string;
  STRIPE_SECRET_KEY?: string;
  STRIPE_WEBHOOK_SECRET?: string;
  FLUTTERWAVE_SECRET_KEY?: string;
}

export type Role = 'admin' | 'seller' | 'customer';

export interface AuthUser {
  id: number;
  email: string;
  full_name: string;
  role: Role;
  sellerId?: number;
  storeId?: number;
}

export type AppEnv = {
  Bindings: Env;
  Variables: {
    user: AuthUser | null;
  };
};
