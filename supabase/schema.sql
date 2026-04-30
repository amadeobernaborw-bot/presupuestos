-- ============================================================
-- TallerPro — Schema SQL para Supabase
-- Ejecutar en: Supabase Dashboard > SQL Editor
-- ============================================================

-- Perfil del taller (uno por usuario)
CREATE TABLE IF NOT EXISTS workshop_profile (
  id          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id     UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL UNIQUE,
  name        TEXT NOT NULL DEFAULT '',
  cuit        TEXT DEFAULT '',
  address     TEXT DEFAULT '',
  phone       TEXT DEFAULT '',
  email       TEXT DEFAULT '',
  logo_url    TEXT DEFAULT '',
  social_links JSONB DEFAULT '{"instagram":"","facebook":"","whatsapp":""}',
  notes       TEXT DEFAULT '',
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

-- Clientes
CREATE TABLE IF NOT EXISTS clients (
  id         UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id    UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  name       TEXT NOT NULL,
  phone      TEXT DEFAULT '',
  email      TEXT DEFAULT '',
  address    TEXT DEFAULT '',
  notes      TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Vehículos (pertenecen a un cliente)
CREATE TABLE IF NOT EXISTS vehicles (
  id            UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  client_id     UUID REFERENCES clients(id) ON DELETE CASCADE NOT NULL,
  user_id       UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  brand         TEXT NOT NULL,
  model         TEXT NOT NULL,
  year          INTEGER,
  license_plate TEXT DEFAULT '',
  color         TEXT DEFAULT '',
  vin           TEXT DEFAULT '',
  notes         TEXT DEFAULT '',
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

-- Servicios / Lista de precios
CREATE TABLE IF NOT EXISTS services (
  id          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id     UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  description TEXT NOT NULL,
  price       DECIMAL(12,2) NOT NULL DEFAULT 0,
  category    TEXT DEFAULT '',
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- Presupuestos
CREATE TABLE IF NOT EXISTS budgets (
  id             UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id        UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  client_id      UUID REFERENCES clients(id) ON DELETE SET NULL,
  vehicle_id     UUID REFERENCES vehicles(id) ON DELETE SET NULL,
  budget_number  TEXT NOT NULL,
  status         TEXT DEFAULT 'pending'
                   CHECK (status IN ('pending','approved','rejected','completed')),
  notes          TEXT DEFAULT '',
  discount       DECIMAL(12,2) DEFAULT 0,
  total_amount   DECIMAL(12,2) DEFAULT 0,
  valid_until    DATE,
  created_at     TIMESTAMPTZ DEFAULT NOW(),
  updated_at     TIMESTAMPTZ DEFAULT NOW()
);

-- Ítems de cada presupuesto
CREATE TABLE IF NOT EXISTS budget_items (
  id          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  budget_id   UUID REFERENCES budgets(id) ON DELETE CASCADE NOT NULL,
  service_id  UUID REFERENCES services(id) ON DELETE SET NULL,
  description TEXT NOT NULL,
  quantity    DECIMAL(10,2) DEFAULT 1,
  unit_price  DECIMAL(12,2) NOT NULL DEFAULT 0,
  subtotal    DECIMAL(12,2) NOT NULL DEFAULT 0
);

-- ============================================================
-- Row Level Security (RLS)
-- ============================================================
ALTER TABLE workshop_profile ENABLE ROW LEVEL SECURITY;
ALTER TABLE clients          ENABLE ROW LEVEL SECURITY;
ALTER TABLE vehicles         ENABLE ROW LEVEL SECURITY;
ALTER TABLE services         ENABLE ROW LEVEL SECURITY;
ALTER TABLE budgets          ENABLE ROW LEVEL SECURITY;
ALTER TABLE budget_items     ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own_workshop"      ON workshop_profile FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "own_clients"       ON clients          FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "own_vehicles"      ON vehicles         FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "own_services"      ON services         FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "own_budgets"       ON budgets          FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "own_budget_items"  ON budget_items     FOR ALL USING (
  EXISTS (SELECT 1 FROM budgets b WHERE b.id = budget_items.budget_id AND b.user_id = auth.uid())
);

-- ============================================================
-- Storage — bucket para logos del taller
-- Ejecutar en Supabase Dashboard > Storage > New Bucket:
--   Nombre: workshop-assets  |  Public: true
-- Luego agregar estas policies en Storage > Policies:
-- ============================================================

-- Subir logos (solo el dueño)
CREATE POLICY "upload_own_logo"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'workshop-assets' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Ver logos (público)
CREATE POLICY "read_logos"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'workshop-assets');

-- Actualizar logos (solo el dueño)
CREATE POLICY "update_own_logo"
  ON storage.objects FOR UPDATE
  USING (bucket_id = 'workshop-assets' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Eliminar logos (solo el dueño)
CREATE POLICY "delete_own_logo"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'workshop-assets' AND auth.uid()::text = (storage.foldername(name))[1]);

-- ============================================================
-- Triggers para updated_at automático
-- ============================================================
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_workshop_updated_at
  BEFORE UPDATE ON workshop_profile
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_budgets_updated_at
  BEFORE UPDATE ON budgets
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();
