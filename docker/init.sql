CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS unaccent;

-- Wrapper function immutable for unaccent to allow generated stored columns
CREATE OR REPLACE FUNCTION immutable_unaccent(text)
  RETURNS text AS
$func$
SELECT public.unaccent('public.unaccent', $1)
$func$ LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT;

-- Schema creation
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL DEFAULT 'END_USER', -- ADMIN, SELLER, END_USER
    phone VARCHAR(50),
    avatar_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS listings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    seller_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    price NUMERIC(15, 2) NOT NULL,
    area NUMERIC(10, 2) NOT NULL,
    bedrooms INT NOT NULL DEFAULT 1,
    bathrooms INT NOT NULL DEFAULT 1,
    property_type VARCHAR(50) NOT NULL, -- APARTMENT, HOUSE, VILLA, LAND, OFFICE
    legal_status VARCHAR(50) NOT NULL, -- SO_HONG, SO_DO, HOP_DONG_MUA_BAN, DANG_CHO_SO, KHAC
    direction VARCHAR(50), -- DONG, TAY, NAM, BAC, DONG_NAM, etc.
    address TEXT NOT NULL,
    location GEOMETRY(Point, 4326) NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'PENDING', -- DRAFT, PENDING, PUBLISHED, HIDDEN, SOLD, REJECTED
    rejection_reason TEXT,
    embedding VECTOR(1024),
    search_vector TSVECTOR GENERATED ALWAYS AS (
        setweight(to_tsvector('simple', immutable_unaccent(coalesce(title, ''))), 'A') ||
        setweight(to_tsvector('simple', coalesce(title, '')), 'A') ||
        setweight(to_tsvector('simple', immutable_unaccent(coalesce(address, ''))), 'B') ||
        setweight(to_tsvector('simple', coalesce(address, '')), 'B') ||
        setweight(to_tsvector('simple', immutable_unaccent(coalesce(description, ''))), 'C') ||
        setweight(to_tsvector('simple', coalesce(description, '')), 'C')
    ) STORED,
    photo_completeness_score INT DEFAULT 50,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_listings_location ON listings USING GIST (location);
CREATE INDEX IF NOT EXISTS idx_listings_status ON listings (status);
CREATE INDEX IF NOT EXISTS idx_listings_embedding ON listings USING hnsw (embedding vector_cosine_ops);
CREATE INDEX IF NOT EXISTS idx_listings_search_vector ON listings USING GIN (search_vector);

CREATE TABLE IF NOT EXISTS listing_images (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    listing_id UUID NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
    url TEXT NOT NULL,
    room_tag VARCHAR(50) NOT NULL DEFAULT 'OTHER', -- LIVING_ROOM, BEDROOM, KITCHEN, etc.
    is_thumbnail BOOLEAN NOT NULL DEFAULT FALSE,
    blur_score NUMERIC(10, 2) DEFAULT 0,
    is_blurry BOOLEAN NOT NULL DEFAULT FALSE,
    order_index INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS pois (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    category VARCHAR(50) NOT NULL, -- SCHOOL, HOSPITAL, MARKET, MALL, PARK, BUS_STATION
    location GEOMETRY(Point, 4326) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_pois_location ON pois USING GIST (location);

CREATE TABLE IF NOT EXISTS user_interactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    session_id VARCHAR(100),
    listing_id UUID REFERENCES listings(id) ON DELETE CASCADE,
    action_type VARCHAR(50) NOT NULL, -- SEARCH, VIEW, CLICK, SAVE
    properties JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_user_or_session CHECK (user_id IS NOT NULL OR session_id IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_interactions_session_created 
    ON user_interactions (session_id, created_at DESC) WHERE session_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_interactions_user_created 
    ON user_interactions (user_id, created_at DESC) WHERE user_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_interactions_dedup 
    ON user_interactions (COALESCE(user_id::text, session_id), listing_id, action_type, created_at DESC) WHERE listing_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_interactions_dedup_search 
    ON user_interactions (COALESCE(user_id::text, session_id), created_at DESC) WHERE action_type = 'SEARCH';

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

