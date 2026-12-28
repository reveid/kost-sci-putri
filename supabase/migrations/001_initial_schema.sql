-- ============================================================================
-- Migration: 001_initial_schema.sql
-- Project:   Kost SCI Putri (Multi-Branch Boarding House Management PWA)
-- Scope:     Fase 1 — ENUMs, 9 Tabel Utama, Trigger Profiles, RLS, Storage & Seed
-- ============================================================================

-- ============================================================================
-- 1. ENUM TYPES
-- ============================================================================

CREATE TYPE public.user_role AS ENUM ('ADMIN', 'MANAGER', 'TENANT');
CREATE TYPE public.room_status AS ENUM ('AVAILABLE', 'OCCUPIED', 'MAINTENANCE');
CREATE TYPE public.deposit_status AS ENUM ('NONE', 'HELD', 'REFUNDED', 'DEDUCTED');
CREATE TYPE public.lease_status AS ENUM ('ACTIVE', 'CHECKOUT_REQUESTED', 'ENDED');
CREATE TYPE public.invoice_type AS ENUM ('RENT', 'VOLUNTARY_FEE', 'DEPOSIT');
CREATE TYPE public.invoice_status AS ENUM ('UNPAID', 'PAID', 'EXPIRED');
CREATE TYPE public.complaint_status AS ENUM ('OPEN', 'IN_PROGRESS', 'RESOLVED');

-- ============================================================================
-- 2. TABLES (9 TABEL UTAMA)
-- ============================================================================

-- 2.1 branches: Daftar cabang Kost SCI Putri (Kost SCI 1 - 4)
CREATE TABLE public.branches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  address TEXT,
  is_deposit_enabled BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2.2 profiles: Profil pengguna terhubung ke auth.users
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL,
  phone TEXT,
  role public.user_role NOT NULL DEFAULT 'TENANT',
  branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
  ktp_url TEXT,
  must_change_password BOOLEAN NOT NULL DEFAULT true,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2.3 rooms: Daftar kamar dan tarif per paket durasi (1, 3, 6, 12 bulan)
CREATE TABLE public.rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id UUID NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  room_number TEXT NOT NULL,
  floor INT NOT NULL DEFAULT 1,
  price_1m INT NOT NULL DEFAULT 0 CHECK (price_1m >= 0),
  price_3m INT NOT NULL DEFAULT 0 CHECK (price_3m >= 0),
  price_6m INT NOT NULL DEFAULT 0 CHECK (price_6m >= 0),
  price_12m INT NOT NULL DEFAULT 0 CHECK (price_12m >= 0),
  status public.room_status NOT NULL DEFAULT 'AVAILABLE',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (branch_id, room_number)
);

-- 2.4 leases: Kontrak sewa aktif maupun riwayat sewa penghuni
CREATE TABLE public.leases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE RESTRICT,
  branch_id UUID NOT NULL REFERENCES public.branches(id) ON DELETE RESTRICT,
  billing_cycle_months INT NOT NULL CHECK (billing_cycle_months IN (1, 3, 6, 12)),
  start_date DATE NOT NULL,
  next_due_date DATE NOT NULL,
  deposit_amount INT NOT NULL DEFAULT 0 CHECK (deposit_amount >= 0),
  deposit_status public.deposit_status NOT NULL DEFAULT 'NONE',
  contract_pdf_url TEXT,
  status public.lease_status NOT NULL DEFAULT 'ACTIVE',
  checkout_requested_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2.5 invoices: Tagihan sewa, iuran sukarela (dispenser & gas), dan deposit
CREATE TABLE public.invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_number TEXT NOT NULL UNIQUE,
  lease_id UUID REFERENCES public.leases(id) ON DELETE SET NULL,
  tenant_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  branch_id UUID NOT NULL REFERENCES public.branches(id) ON DELETE RESTRICT,
  type public.invoice_type NOT NULL,
  amount INT NOT NULL CHECK (amount > 0),
  due_date DATE NOT NULL,
  status public.invoice_status NOT NULL DEFAULT 'UNPAID',
  payment_gateway_ref TEXT,
  payment_url TEXT,
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2.6 complaints: Tiket komplain & laporan kerusakan fasilitas
CREATE TABLE public.complaints (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE RESTRICT,
  branch_id UUID NOT NULL REFERENCES public.branches(id) ON DELETE RESTRICT,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  photo_url TEXT,
  status public.complaint_status NOT NULL DEFAULT 'OPEN',
  manager_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2.7 announcements: Pengumuman kost (branch_id NULL = semua cabang)
CREATE TABLE public.announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id UUID REFERENCES public.branches(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2.8 local_umkm: Direktori UMKM sekitar cabang kost
CREATE TABLE public.local_umkm (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id UUID NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  address TEXT,
  whatsapp_number TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2.9 notifications: Notifikasi In-App & status pengiriman WhatsApp
CREATE TABLE public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT false,
  wa_sent BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- 3. INDEXES
-- ============================================================================

CREATE INDEX idx_profiles_role ON public.profiles(role);
CREATE INDEX idx_profiles_branch_id ON public.profiles(branch_id);
CREATE INDEX idx_rooms_branch_id ON public.rooms(branch_id);
CREATE INDEX idx_rooms_status ON public.rooms(status);
CREATE INDEX idx_leases_tenant_id ON public.leases(tenant_id);
CREATE INDEX idx_leases_room_id ON public.leases(room_id);
CREATE INDEX idx_leases_branch_id ON public.leases(branch_id);
CREATE INDEX idx_leases_status ON public.leases(status);
CREATE INDEX idx_invoices_tenant_id ON public.invoices(tenant_id);
CREATE INDEX idx_invoices_branch_id ON public.invoices(branch_id);
CREATE INDEX idx_invoices_lease_id ON public.invoices(lease_id);
CREATE INDEX idx_invoices_status_due ON public.invoices(status, due_date);
CREATE INDEX idx_complaints_branch_id ON public.complaints(branch_id);
CREATE INDEX idx_complaints_tenant_id ON public.complaints(tenant_id);
CREATE INDEX idx_announcements_branch_id ON public.announcements(branch_id);
CREATE INDEX idx_local_umkm_branch_id ON public.local_umkm(branch_id);
CREATE INDEX idx_notifications_user_id ON public.notifications(user_id, is_read);

-- ============================================================================
-- 4. TRIGGERS & FUNCTIONS
-- ============================================================================

-- 4.1 Auto-update updated_at pada tabel complaints
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_complaints_updated_at
  BEFORE UPDATE ON public.complaints
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 4.2 Auto-insert ke public.profiles saat user baru dibuat di auth.users
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role public.user_role := 'TENANT';
  v_raw_role TEXT;
  v_branch_id UUID := NULL;
  v_must_change BOOLEAN := true;
BEGIN
  v_raw_role := UPPER(COALESCE(NEW.raw_user_meta_data->>'role', 'TENANT'));
  IF v_raw_role IN ('ADMIN', 'MANAGER', 'TENANT') THEN
    v_role := v_raw_role::public.user_role;
  END IF;

  IF NULLIF(NEW.raw_user_meta_data->>'branch_id', '') IS NOT NULL THEN
    v_branch_id := (NEW.raw_user_meta_data->>'branch_id')::UUID;
  END IF;

  IF NEW.raw_user_meta_data ? 'must_change_password' THEN
    v_must_change := (NEW.raw_user_meta_data->>'must_change_password')::BOOLEAN;
  END IF;

  INSERT INTO public.profiles (
    id,
    full_name,
    email,
    phone,
    role,
    branch_id,
    must_change_password,
    is_active
  )
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    COALESCE(NEW.email, ''),
    NEW.raw_user_meta_data->>'phone',
    v_role,
    v_branch_id,
    v_must_change,
    true
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- 4.3 Helper Functions SECURITY DEFINER untuk RLS (mencegah infinite recursion)
CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.get_my_branch_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT branch_id FROM public.profiles WHERE id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'ADMIN' AND is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.is_manager()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'MANAGER' AND is_active = true
  );
$$;

-- ============================================================================
-- 5. ROW LEVEL SECURITY (RLS) — WAJIB AKTIF PADA SEMUA TABEL
-- ============================================================================

ALTER TABLE public.branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.local_umkm ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 5.1 Policies: branches
-- ----------------------------------------------------------------------------
CREATE POLICY "branches_admin_all"
  ON public.branches FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "branches_manager_tenant_select"
  ON public.branches FOR SELECT
  TO authenticated
  USING (id = public.get_my_branch_id());

-- ----------------------------------------------------------------------------
-- 5.2 Policies: profiles
-- ----------------------------------------------------------------------------
CREATE POLICY "profiles_admin_all"
  ON public.profiles FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "profiles_select_self"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (id = auth.uid());

CREATE POLICY "profiles_update_self"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (id = auth.uid())
  WITH CHECK (
    id = auth.uid()
    AND role = public.get_my_role()
    AND branch_id IS NOT DISTINCT FROM public.get_my_branch_id()
  );

CREATE POLICY "profiles_manager_select_branch_tenants"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (
    public.is_manager()
    AND role = 'TENANT'
    AND branch_id = public.get_my_branch_id()
  );

CREATE POLICY "profiles_manager_update_branch_tenants"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (
    public.is_manager()
    AND role = 'TENANT'
    AND branch_id = public.get_my_branch_id()
  )
  WITH CHECK (
    public.is_manager()
    AND role = 'TENANT'
    AND branch_id = public.get_my_branch_id()
  );

-- ----------------------------------------------------------------------------
-- 5.3 Policies: rooms
-- ----------------------------------------------------------------------------
CREATE POLICY "rooms_admin_all"
  ON public.rooms FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "rooms_manager_select_branch"
  ON public.rooms FOR SELECT
  TO authenticated
  USING (public.is_manager() AND branch_id = public.get_my_branch_id());

CREATE POLICY "rooms_manager_update_branch"
  ON public.rooms FOR UPDATE
  TO authenticated
  USING (public.is_manager() AND branch_id = public.get_my_branch_id())
  WITH CHECK (public.is_manager() AND branch_id = public.get_my_branch_id());

CREATE POLICY "rooms_tenant_select_own_or_branch"
  ON public.rooms FOR SELECT
  TO authenticated
  USING (
    public.get_my_role() = 'TENANT'
    AND (
      branch_id = public.get_my_branch_id()
      OR EXISTS (
        SELECT 1 FROM public.leases
        WHERE leases.room_id = rooms.id
          AND leases.tenant_id = auth.uid()
      )
    )
  );

-- ----------------------------------------------------------------------------
-- 5.4 Policies: leases
-- ----------------------------------------------------------------------------
CREATE POLICY "leases_admin_all"
  ON public.leases FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "leases_manager_select_branch"
  ON public.leases FOR SELECT
  TO authenticated
  USING (public.is_manager() AND branch_id = public.get_my_branch_id());

CREATE POLICY "leases_manager_insert_branch"
  ON public.leases FOR INSERT
  TO authenticated
  WITH CHECK (public.is_manager() AND branch_id = public.get_my_branch_id());

CREATE POLICY "leases_manager_update_branch"
  ON public.leases FOR UPDATE
  TO authenticated
  USING (public.is_manager() AND branch_id = public.get_my_branch_id())
  WITH CHECK (public.is_manager() AND branch_id = public.get_my_branch_id());

CREATE POLICY "leases_tenant_select_own"
  ON public.leases FOR SELECT
  TO authenticated
  USING (tenant_id = auth.uid());

CREATE POLICY "leases_tenant_request_checkout"
  ON public.leases FOR UPDATE
  TO authenticated
  USING (tenant_id = auth.uid() AND status = 'ACTIVE')
  WITH CHECK (
    tenant_id = auth.uid()
    AND status = 'CHECKOUT_REQUESTED'
  );

-- ----------------------------------------------------------------------------
-- 5.5 Policies: invoices
-- ----------------------------------------------------------------------------
CREATE POLICY "invoices_admin_all"
  ON public.invoices FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "invoices_manager_select_branch"
  ON public.invoices FOR SELECT
  TO authenticated
  USING (public.is_manager() AND branch_id = public.get_my_branch_id());

CREATE POLICY "invoices_manager_insert_branch"
  ON public.invoices FOR INSERT
  TO authenticated
  WITH CHECK (public.is_manager() AND branch_id = public.get_my_branch_id());

CREATE POLICY "invoices_manager_update_branch"
  ON public.invoices FOR UPDATE
  TO authenticated
  USING (public.is_manager() AND branch_id = public.get_my_branch_id())
  WITH CHECK (public.is_manager() AND branch_id = public.get_my_branch_id());

CREATE POLICY "invoices_tenant_select_own"
  ON public.invoices FOR SELECT
  TO authenticated
  USING (tenant_id = auth.uid());

CREATE POLICY "invoices_tenant_insert_voluntary"
  ON public.invoices FOR INSERT
  TO authenticated
  WITH CHECK (
    tenant_id = auth.uid()
    AND branch_id = public.get_my_branch_id()
    AND type = 'VOLUNTARY_FEE'
  );

-- ----------------------------------------------------------------------------
-- 5.6 Policies: complaints
-- ----------------------------------------------------------------------------
CREATE POLICY "complaints_admin_all"
  ON public.complaints FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "complaints_manager_select_branch"
  ON public.complaints FOR SELECT
  TO authenticated
  USING (public.is_manager() AND branch_id = public.get_my_branch_id());

CREATE POLICY "complaints_manager_update_branch"
  ON public.complaints FOR UPDATE
  TO authenticated
  USING (public.is_manager() AND branch_id = public.get_my_branch_id())
  WITH CHECK (public.is_manager() AND branch_id = public.get_my_branch_id());

CREATE POLICY "complaints_tenant_select_own"
  ON public.complaints FOR SELECT
  TO authenticated
  USING (tenant_id = auth.uid());

CREATE POLICY "complaints_tenant_insert_own"
  ON public.complaints FOR INSERT
  TO authenticated
  WITH CHECK (
    tenant_id = auth.uid()
    AND branch_id = public.get_my_branch_id()
  );

-- ----------------------------------------------------------------------------
-- 5.7 Policies: announcements
-- ----------------------------------------------------------------------------
CREATE POLICY "announcements_admin_all"
  ON public.announcements FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "announcements_manager_select"
  ON public.announcements FOR SELECT
  TO authenticated
  USING (
    public.is_manager()
    AND (branch_id IS NULL OR branch_id = public.get_my_branch_id())
  );

CREATE POLICY "announcements_manager_insert"
  ON public.announcements FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_manager()
    AND branch_id = public.get_my_branch_id()
    AND created_by = auth.uid()
  );

CREATE POLICY "announcements_manager_update"
  ON public.announcements FOR UPDATE
  TO authenticated
  USING (public.is_manager() AND branch_id = public.get_my_branch_id())
  WITH CHECK (public.is_manager() AND branch_id = public.get_my_branch_id());

CREATE POLICY "announcements_manager_delete"
  ON public.announcements FOR DELETE
  TO authenticated
  USING (public.is_manager() AND branch_id = public.get_my_branch_id());

CREATE POLICY "announcements_tenant_select"
  ON public.announcements FOR SELECT
  TO authenticated
  USING (
    public.get_my_role() = 'TENANT'
    AND (branch_id IS NULL OR branch_id = public.get_my_branch_id())
  );

-- ----------------------------------------------------------------------------
-- 5.8 Policies: local_umkm
-- ----------------------------------------------------------------------------
CREATE POLICY "local_umkm_admin_all"
  ON public.local_umkm FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "local_umkm_manager_all_branch"
  ON public.local_umkm FOR ALL
  TO authenticated
  USING (public.is_manager() AND branch_id = public.get_my_branch_id())
  WITH CHECK (public.is_manager() AND branch_id = public.get_my_branch_id());

CREATE POLICY "local_umkm_tenant_select_branch"
  ON public.local_umkm FOR SELECT
  TO authenticated
  USING (
    public.get_my_role() = 'TENANT'
    AND branch_id = public.get_my_branch_id()
  );

-- ----------------------------------------------------------------------------
-- 5.9 Policies: notifications
-- ----------------------------------------------------------------------------
CREATE POLICY "notifications_admin_all"
  ON public.notifications FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "notifications_select_own"
  ON public.notifications FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "notifications_update_own"
  ON public.notifications FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- ============================================================================
-- 6. PRIVATE STORAGE BUCKETS (Sesuai PRD 4.2)
-- ============================================================================

INSERT INTO storage.buckets (id, name, public)
VALUES
  ('ktp-documents', 'ktp-documents', false),
  ('complaint-photos', 'complaint-photos', false)
ON CONFLICT (id) DO NOTHING;

-- Storage RLS: Admin & Manager dapat mengelola file di ktp-documents & complaint-photos
CREATE POLICY "storage_ktp_admin_manager_all"
  ON storage.objects FOR ALL
  TO authenticated
  USING (
    bucket_id = 'ktp-documents'
    AND (public.is_admin() OR public.is_manager())
  )
  WITH CHECK (
    bucket_id = 'ktp-documents'
    AND (public.is_admin() OR public.is_manager())
  );

CREATE POLICY "storage_complaints_authenticated_access"
  ON storage.objects FOR ALL
  TO authenticated
  USING (
    bucket_id = 'complaint-photos'
    AND (
      public.is_admin()
      OR public.is_manager()
      OR (storage.foldername(name))[1] = auth.uid()::TEXT
    )
  )
  WITH CHECK (
    bucket_id = 'complaint-photos'
    AND (
      public.is_admin()
      OR public.is_manager()
      OR (storage.foldername(name))[1] = auth.uid()::TEXT
    )
  );

-- ============================================================================
-- 7. SEED DATA — 4 CABANG KOST SCI PUTRI
-- ============================================================================

INSERT INTO public.branches (name, address, is_deposit_enabled)
VALUES
  ('Kost SCI 1', 'Alamat Kost SCI 1 (perbarui di menu Cabang)', false),
  ('Kost SCI 2', 'Alamat Kost SCI 2 (perbarui di menu Cabang)', false),
  ('Kost SCI 3', 'Alamat Kost SCI 3 (perbarui di menu Cabang)', false),
  ('Kost SCI 4', 'Alamat Kost SCI 4 (perbarui di menu Cabang)', false)
ON CONFLICT (name) DO NOTHING;
