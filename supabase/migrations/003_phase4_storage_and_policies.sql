-- ============================================================================
-- Migration: 003_phase4_storage_and_policies.sql
-- Project:   Kost SCI Putri
-- Scope:     Fase 4 — Storage Bucket complaint-photos (Private), Policy RLS
--            Storage Granular, Penyempurnaan RLS complaints/announcements/
--            local_umkm, dan Pencabutan Freeform UPDATE leases untuk TENANT
-- ============================================================================

-- ============================================================================
-- 1. PRIVATE STORAGE BUCKET: complaint-photos
--    Konvensi path file: <auth.uid()>/<timestamp>-<random>.<ext>
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'complaint-photos',
  'complaint-photos',
  false,
  5242880, -- Maksimal 5 MB
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET
  public = false,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Hapus policy lama agar digantikan policy granular per role & cabang
DROP POLICY IF EXISTS "storage_complaints_authenticated_access" ON storage.objects;
DROP POLICY IF EXISTS "complaint_photos_admin_all" ON storage.objects;
DROP POLICY IF EXISTS "complaint_photos_tenant_own" ON storage.objects;
DROP POLICY IF EXISTS "complaint_photos_manager_branch_select" ON storage.objects;

-- 1.1 ADMIN: Akses penuh ke seluruh foto komplain
CREATE POLICY "complaint_photos_admin_all"
  ON storage.objects FOR ALL
  TO authenticated
  USING (
    bucket_id = 'complaint-photos'
    AND public.is_admin()
  )
  WITH CHECK (
    bucket_id = 'complaint-photos'
    AND public.is_admin()
  );

-- 1.2 TENANT: Hanya boleh upload & baca foto di foldernya sendiri (<auth.uid()>/*)
CREATE POLICY "complaint_photos_tenant_own"
  ON storage.objects FOR ALL
  TO authenticated
  USING (
    bucket_id = 'complaint-photos'
    AND public.get_my_role() = 'TENANT'
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
  )
  WITH CHECK (
    bucket_id = 'complaint-photos'
    AND public.get_my_role() = 'TENANT'
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
  );

-- 1.3 MANAGER: Boleh membaca foto komplain milik penghuni di cabangnya sendiri
CREATE POLICY "complaint_photos_manager_branch_select"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'complaint-photos'
    AND public.is_manager()
    AND EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id::TEXT = (storage.foldername(name))[1]
        AND p.branch_id = public.get_my_branch_id()
    )
  );

-- ============================================================================
-- 2. KEAMANAN CHECKOUT: CABUT IZIN UPDATE BEBAS PADA `leases` UNTUK TENANT
--    Pengajuan checkout penghuni diproses melalui Server Action tervalidasi
--    agar hanya kolom `status` ('CHECKOUT_REQUESTED') dan
--    `checkout_requested_date` yang bisa diubah.
-- ============================================================================

DROP POLICY IF EXISTS "leases_tenant_request_checkout" ON public.leases;

-- ============================================================================
-- 3. PENYEMPURNAAN & VERIFIKASI RLS: complaints, announcements, local_umkm
-- ============================================================================

-- 3.1 complaints
DROP POLICY IF EXISTS "complaints_admin_all" ON public.complaints;
DROP POLICY IF EXISTS "complaints_manager_select_branch" ON public.complaints;
DROP POLICY IF EXISTS "complaints_manager_update_branch" ON public.complaints;
DROP POLICY IF EXISTS "complaints_tenant_select_own" ON public.complaints;
DROP POLICY IF EXISTS "complaints_tenant_insert_own" ON public.complaints;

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
    public.get_my_role() = 'TENANT'
    AND tenant_id = auth.uid()
    AND branch_id = public.get_my_branch_id()
    AND status = 'OPEN'
  );

-- 3.2 announcements
DROP POLICY IF EXISTS "announcements_admin_all" ON public.announcements;
DROP POLICY IF EXISTS "announcements_manager_select" ON public.announcements;
DROP POLICY IF EXISTS "announcements_manager_insert" ON public.announcements;
DROP POLICY IF EXISTS "announcements_manager_update" ON public.announcements;
DROP POLICY IF EXISTS "announcements_manager_delete" ON public.announcements;
DROP POLICY IF EXISTS "announcements_tenant_select" ON public.announcements;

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

-- 3.3 local_umkm
DROP POLICY IF EXISTS "local_umkm_admin_all" ON public.local_umkm;
DROP POLICY IF EXISTS "local_umkm_manager_all_branch" ON public.local_umkm;
DROP POLICY IF EXISTS "local_umkm_tenant_select_branch" ON public.local_umkm;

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
