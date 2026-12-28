-- 0010 — a khaka pattern is not a photograph
--
-- `media_kind` only knew photo | video | sketch, so every image attached to a
-- design was stored as `photo`. The product page then had to guess which images
-- were khaka patterns by assuming "everything that is not the cover" was one.
-- That guess breaks the moment a real second photograph of the blouse is
-- uploaded: the photo would be shown to customers under the heading "Actual
-- Khaka Patterns" — the exact mixing the catalogue must never do.
--
-- This migration adds the missing kind. The backfill is deliberately a separate
-- migration: Postgres will not let a new enum value be used in the same
-- transaction that creates it.

alter type public.media_kind add value if not exists 'pattern';
