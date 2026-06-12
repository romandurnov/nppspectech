-- Выполните в SQL Editor Supabase, если таблица ещё не создана

CREATE TABLE IF NOT EXISTS tubes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  warehouse_number TEXT NOT NULL UNIQUE,
  diameter_mm NUMERIC NOT NULL,
  wall_thickness_mm NUMERIC NOT NULL,
  steel_grade TEXT NOT NULL,
  melt_number TEXT,
  certificate_number TEXT,
  certificate_date DATE,
  original_length_mm NUMERIC NOT NULL,
  current_length_mm NUMERIC NOT NULL,
  weight_kg NUMERIC,
  status TEXT NOT NULL DEFAULT 'available'
    CHECK (status IN ('available', 'reserved', 'issued', 'remainder', 'scrap')),
  zone TEXT,
  supplier TEXT,
  invoice_number TEXT,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE tubes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tubes_select_anon" ON tubes FOR SELECT TO anon USING (true);
CREATE POLICY "tubes_insert_anon" ON tubes FOR INSERT TO anon WITH CHECK (true);
