-- Migration: Add photo_completeness_score, user_interactions updates, ai_benchmark_snapshots, user_personas
-- Applied on running database instance

-- 1. photo_completeness_score cho listings
ALTER TABLE listings ADD COLUMN IF NOT EXISTS photo_completeness_score INT DEFAULT 50;

-- Backfill photo_completeness_score cho các listings hiện có dựa theo số lượng ảnh
UPDATE listings l
SET photo_completeness_score = (
  SELECT CASE 
    WHEN COUNT(*) >= 6 THEN 85
    WHEN COUNT(*) >= 4 THEN 75
    WHEN COUNT(*) >= 2 THEN 60
    ELSE 40
  END
  FROM listing_images img 
  WHERE img.listing_id = l.id
)
WHERE photo_completeness_score IS NULL OR photo_completeness_score = 50;

-- 2. Cập nhật user_interactions nếu thiếu session_id hoặc properties
ALTER TABLE user_interactions ALTER COLUMN listing_id DROP NOT NULL;
ALTER TABLE user_interactions ADD COLUMN IF NOT EXISTS session_id VARCHAR(100);
ALTER TABLE user_interactions ADD COLUMN IF NOT EXISTS properties JSONB DEFAULT '{}'::jsonb;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_user_or_session') THEN
        ALTER TABLE user_interactions ADD CONSTRAINT chk_user_or_session CHECK (user_id IS NOT NULL OR session_id IS NOT NULL);
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_interactions_session_created 
    ON user_interactions (session_id, created_at DESC) WHERE session_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_interactions_user_created 
    ON user_interactions (user_id, created_at DESC) WHERE user_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_interactions_dedup 
    ON user_interactions (COALESCE(user_id::text, session_id), listing_id, action_type, created_at DESC) WHERE listing_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_interactions_dedup_search 
    ON user_interactions (COALESCE(user_id::text, session_id), created_at DESC) WHERE action_type = 'SEARCH';

-- 3. ai_benchmark_snapshots
CREATE TABLE IF NOT EXISTS ai_benchmark_snapshots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    nlp_f1 NUMERIC(5,4),
    nlp_accuracy NUMERIC(5,4),
    cv_accuracy NUMERIC(5,4),
    search_ndcg5 NUMERIC(5,4),
    search_mrr NUMERIC(5,4),
    rec_hit_rate NUMERIC(5,4),
    latency_p95_ms NUMERIC(8,2),
    details JSONB
);

-- 4. user_personas
CREATE TABLE IF NOT EXISTS user_personas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    session_id VARCHAR(100) UNIQUE,
    persona_title VARCHAR(255) NOT NULL,
    persona_profile JSONB NOT NULL,
    cached_recommendations JSONB NOT NULL,
    interaction_count_at_sync INT DEFAULT 0,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP WITH TIME ZONE DEFAULT (CURRENT_TIMESTAMP + INTERVAL '7 days'),
    CONSTRAINT chk_persona_user_or_session CHECK (user_id IS NOT NULL OR session_id IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_personas_session ON user_personas (session_id);
CREATE INDEX IF NOT EXISTS idx_personas_user ON user_personas (user_id);
CREATE INDEX IF NOT EXISTS idx_personas_expires ON user_personas (expires_at);
