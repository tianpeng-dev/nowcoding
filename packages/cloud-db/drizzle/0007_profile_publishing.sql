-- A user's pause is independent of administrative moderation (hidden_at).
-- Preserve existing profile URLs and visibility. No private source data is copied.
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS profile_paused_at timestamp with time zone,
  ADD COLUMN IF NOT EXISTS show_live boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS now_text varchar(80),
  ADD COLUMN IF NOT EXISTS card_style varchar(40) NOT NULL DEFAULT 'classic';
