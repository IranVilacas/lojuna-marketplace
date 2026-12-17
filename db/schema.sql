-- Lojuna — PostgreSQL schema (marketplace + afiliados)
-- Dinheiro em NUMERIC(12,2). Em produção, checkout roda em transação com
-- SELECT ... FOR UPDATE nas variantes para nunca vender acima do estoque.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,               -- Argon2/bcrypt, nunca texto puro
  roles TEXT[] NOT NULL DEFAULT '{comprador}', -- comprador|vendedor|afiliado|admin
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE shops (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES users(id),
  name TEXT NOT NULL,
  rating NUMERIC(2,1) NOT NULL DEFAULT 5.0,
  city TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES shops(id),
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  price NUMERIC(12,2) NOT NULL CHECK (price > 0),
  old_price NUMERIC(12,2),
  description TEXT NOT NULL DEFAULT '',
  free_shipping BOOLEAN NOT NULL DEFAULT FALSE,
  sold INTEGER NOT NULL DEFAULT 0,
  commission_rate NUMERIC(5,4) NOT NULL DEFAULT 0.10
    CHECK (commission_rate >= 0 AND commission_rate <= 0.5),
  commission_fixed NUMERIC(12,2),            -- se preenchido, vale o valor fixo/unidade
  flash_ends_at TIMESTAMPTZ,                 -- Oferta Relâmpago
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_products_category ON products(category) WHERE active;
CREATE INDEX idx_products_flash ON products(flash_ends_at) WHERE active;

CREATE TABLE product_variants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  label TEXT NOT NULL,                       -- ex.: 'Preto · 42'
  price_delta NUMERIC(12,2) NOT NULL DEFAULT 0,
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  UNIQUE (product_id, label)
);

CREATE TABLE coupons (
  code TEXT PRIMARY KEY,
  rate NUMERIC(5,4) NOT NULL DEFAULT 0 CHECK (rate >= 0 AND rate <= 1),
  free_shipping BOOLEAN NOT NULL DEFAULT FALSE,
  active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE cart_items (
  user_id UUID NOT NULL REFERENCES users(id),
  variant_id UUID NOT NULL REFERENCES product_variants(id),
  qty INTEGER NOT NULL CHECK (qty > 0),
  selected BOOLEAN NOT NULL DEFAULT TRUE,
  PRIMARY KEY (user_id, variant_id)
);

CREATE TABLE affiliate_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES users(id),
  code TEXT NOT NULL UNIQUE,                 -- ex.: IRAN10 (?ref=IRAN10)
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE affiliate_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  affiliate_id UUID NOT NULL REFERENCES affiliate_profiles(id),
  product_id UUID REFERENCES products(id),
  shop_id UUID REFERENCES shops(id),
  slug TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE affiliate_clicks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  link_id UUID NOT NULL REFERENCES affiliate_links(id),
  affiliate_id UUID NOT NULL REFERENCES affiliate_profiles(id),
  visitor_key TEXT NOT NULL,                 -- cookie first-party / device id
  ip_hash TEXT,                              -- hash, nunca IP puro (LGPD)
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_clicks_attribution
  ON affiliate_clicks(visitor_key, created_at DESC); -- last-click 30 dias

CREATE TABLE orders (
  id TEXT PRIMARY KEY,                       -- ex.: LJ...
  buyer_id UUID NOT NULL REFERENCES users(id),
  affiliate_id UUID REFERENCES affiliate_profiles(id),
  status TEXT NOT NULL CHECK (status IN
    ('aguardando_pagamento','em_preparacao','enviado','entregue','cancelado','reembolsado')),
  method TEXT NOT NULL CHECK (method IN ('Pix','Cartão de crédito','Boleto')),
  coupon_code TEXT REFERENCES coupons(code),
  subtotal NUMERIC(12,2) NOT NULL,
  discount NUMERIC(12,2) NOT NULL DEFAULT 0,
  shipping NUMERIC(12,2) NOT NULL DEFAULT 0,
  total NUMERIC(12,2) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE order_items (
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  variant_id UUID NOT NULL REFERENCES product_variants(id),
  shop_id UUID NOT NULL REFERENCES shops(id),
  qty INTEGER NOT NULL CHECK (qty > 0),
  unit_price NUMERIC(12,2) NOT NULL,
  PRIMARY KEY (order_id, variant_id)
);

CREATE TABLE reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES products(id),
  user_id UUID NOT NULL REFERENCES users(id),
  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (product_id, user_id)
);

CREATE TABLE affiliate_commissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  affiliate_id UUID NOT NULL REFERENCES affiliate_profiles(id),
  order_id TEXT NOT NULL REFERENCES orders(id),
  product_id UUID NOT NULL REFERENCES products(id),
  amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  status TEXT NOT NULL DEFAULT 'pendente' CHECK (status IN
    ('pendente','aprovada','paga','cancelada')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_commissions_affiliate ON affiliate_commissions(affiliate_id, status);

CREATE TABLE affiliate_payouts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  affiliate_id UUID NOT NULL REFERENCES affiliate_profiles(id),
  amount NUMERIC(12,2) NOT NULL CHECK (amount >= 20),
  status TEXT NOT NULL DEFAULT 'solicitado' CHECK (status IN
    ('solicitado','aprovado','pago','recusado')),
  requested_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  paid_at TIMESTAMPTZ
);
