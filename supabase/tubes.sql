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
  ntd TEXT,
  batch_number TEXT,
  manufacturer_tube_number TEXT,
  strength_class TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE tubes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tubes_select_anon" ON tubes FOR SELECT TO anon USING (true);
CREATE POLICY "tubes_insert_anon" ON tubes FOR INSERT TO anon WITH CHECK (true);

-- Миграция для существующей таблицы
ALTER TABLE tubes
  ADD COLUMN IF NOT EXISTS ntd TEXT,
  ADD COLUMN IF NOT EXISTS batch_number TEXT,
  ADD COLUMN IF NOT EXISTS manufacturer_tube_number TEXT,
  ADD COLUMN IF NOT EXISTS strength_class TEXT,
  ADD COLUMN IF NOT EXISTS manufacturer_id UUID REFERENCES manufacturers(id);

CREATE SEQUENCE IF NOT EXISTS tubes_warehouse_seq START 1;

CREATE OR REPLACE FUNCTION next_warehouse_number()
RETURNS TEXT
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT 'ТР-' || LPAD(nextval('tubes_warehouse_seq')::text, 4, '0');
$$;

GRANT EXECUTE ON FUNCTION next_warehouse_number() TO anon;
