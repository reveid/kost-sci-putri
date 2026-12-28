-- ============================================================================
-- Migration: 002_storage_and_phase2.sql
-- Project:   Kost SCI Putri
-- Scope:     Fase 2 — Storage Bucket ktp-documents (Private), RLS Granular,
--            dan Proteksi Kolom Tarif Kamar untuk Role MANAGER
-- ============================================================================

-- ============================================================================
-- 1. STORAGE BUCKET PRIVATE: ktp-documents
--    Konvensi path file: <branch_id>/<tenant_id>/<filename>
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'ktp-documents',
  'ktp-documents',
  false,
  5242880, -- Maksimal 5 MB
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO UPDATE
SET
  public = false,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Hapus policy lama dari 001 agar digantikan oleh policy granular per cabang
DROP POLICY IF EXISTS "storage_ktp_admin_manager_all" ON storage.objects;
DROP POLICY IF EXISTS "ktp_documents_admin_all" ON storage.objects;
DROP POLICY IF EXISTS "ktp_documents_manager_branch_all" ON storage.objects;
DROP POLICY IF EXISTS "ktp_documents_tenant_select_own" ON storage.objects;

-- 1.1 ADMIN: Akses penuh ke seluruh file KTP di bucket ktp-documents
CREATE POLICY "ktp_documents_admin_all"
  ON storage.objects FOR ALL
  TO authenticated
  USING (
    bucket_id = 'ktp-documents'
    AND public.is_admin()
  )
  WITH CHECK (
    bucket_id = 'ktp-documents'
    AND public.is_admin()
  );

-- 1.2 MANAGER: Hanya boleh mengakses/mengunggah KTP pada folder cabangnya sendiri
--     Format path: <branch_id>/<tenant_id>/<filename>
CREATE POLICY "ktp_documents_manager_branch_all"
  ON storage.objects FOR ALL
  TO authenticated
  USING (
    bucket_id = 'ktp-documents'
    AND public.is_manager()
    AND (storage.foldername(name))[1] = public.get_my_branch_id()::TEXT
  )
  WITH CHECK (
    bucket_id = 'ktp-documents'
    AND public.is_manager()
    AND (storage.foldername(name))[1] = public.get_my_branch_id()::TEXT
  );

-- 1.3 TENANT: Hanya dapat melihat KTP miliknya sendiri via signed URL
CREATE POLICY "ktp_documents_tenant_select_own"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'ktp-documents'
    AND public.get_my_role() = 'TENANT'
    AND (storage.foldername(name))[2] = auth.uid()::TEXT
  );

-- ============================================================================
-- 2. PROTEKSI KOLOM TARIF KAMAR UNTUK ROLE MANAGER
--    Pengelola hanya boleh mengubah status kamar, tidak boleh mengubah harga,
--    nomor kamar, lantai, atau cabang.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.prevent_manager_tariff_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Lewati validasi jika dipanggil oleh service_role (auth.uid() IS NULL) atau ADMIN
  IF auth.uid() IS NULL OR public.is_admin() THEN
    RETURN NEW;
  END IF;

  IF public.is_manager() THEN
    IF NEW.branch_id IS DISTINCT FROM OLD.branch_id
       OR NEW.room_number IS DISTINCT FROM OLD.room_number
       OR NEW.floor IS DISTINCT FROM OLD.floor
       OR NEW.price_1m IS DISTINCT FROM OLD.price_1m
       OR NEW.price_3m IS DISTINCT FROM OLD.price_3m
       OR NEW.price_6m IS DISTINCT FROM OLD.price_6m
       OR NEW.price_12m IS DISTINCT FROM OLD.price_12m THEN
      RAISE EXCEPTION 'Pengelola hanya diizinkan mengubah status kamar, bukan tarif atau detail unit.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_rooms_prevent_manager_tariff_change ON public.rooms;

CREATE TRIGGER trg_rooms_prevent_manager_tariff_change
  BEFORE UPDATE ON public.rooms
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_manager_tariff_change();
