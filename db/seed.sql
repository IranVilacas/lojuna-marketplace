-- Seed mínimo (o seed completo de demonstração vive em src/marketplace.ts)
INSERT INTO coupons (code, rate, free_shipping) VALUES
  ('BEMVINDO10', 0.10, FALSE),
  ('LOJUNA20',   0.20, FALSE),
  ('FRETEGRATIS', 0,   TRUE)
ON CONFLICT (code) DO NOTHING;
