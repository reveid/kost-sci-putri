-- ============================================================================
-- Migration: 005_umkm_read_all_branches.sql
-- Project:   Kost SCI Putri
-- Scope:     Izinkan seluruh user login (TENANT, MANAGER, ADMIN) membaca
--            seluruh data `local_umkm` lintas cabang (Kost SCI 1-4) beserta
--            nama cabang di `branches`, tanpa mengubah policy INSERT/UPDATE/DELETE.
-- ============================================================================

-- 1. Perbarui policy SELECT pada `local_umkm` agar dapat dibaca lintas cabang
--    (Policy INSERT/UPDATE/DELETE pada local_umkm_admin_all dan
--     local_umkm_manager_all_branch TIDAK diubah)
DROP POLICY IF EXISTS "local_umkm_tenant_select_branch" ON public.local_umkm;
DROP POLICY IF EXISTS "local_umkm_authenticated_select_all" ON public.local_umkm;

CREATE POLICY "local_umkm_authenticated_select_all"
  ON public.local_umkm FOR SELECT
  TO authenticated
  USING (true);

-- 2. Izinkan user terautentikasi membaca daftar cabang (`branches`) agar label
--    cabang & filter chip Kost SCI 1-4 tampil pada Direktori UMKM lintas cabang
--    (Policy write pada branches_admin_all TIDAK diubah — tetap khusus ADMIN)
DROP POLICY IF EXISTS "branches_manager_tenant_select" ON public.branches;
DROP POLICY IF EXISTS "branches_authenticated_select_all" ON public.branches;

CREATE POLICY "branches_authenticated_select_all"
  ON public.branches FOR SELECT
  TO authenticated
  USING (true);
