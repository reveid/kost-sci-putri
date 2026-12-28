-- ============================================================================
-- Migration: 004_umkm_maps_url.sql
-- Project:   Kost SCI Putri
-- Scope:     Tambahkan kolom `maps_url` (nullable) & pastikan `whatsapp_number`
--            nullable pada tabel `local_umkm`, plus validasi protokol http/https
-- ============================================================================

ALTER TABLE public.local_umkm
  ADD COLUMN IF NOT EXISTS maps_url TEXT;

ALTER TABLE public.local_umkm
  ALTER COLUMN whatsapp_number DROP NOT NULL;

-- Pastikan nilai maps_url (jika diisi) hanya menerima protokol http:// atau https://
ALTER TABLE public.local_umkm
  DROP CONSTRAINT IF EXISTS chk_local_umkm_maps_url_protocol;

ALTER TABLE public.local_umkm
  ADD CONSTRAINT chk_local_umkm_maps_url_protocol
  CHECK (maps_url IS NULL OR maps_url ~* '^https?://');
