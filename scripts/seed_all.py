#!/usr/bin/env python3
"""
scripts/seed_all.py
All-in-one automated database bootstrap & seeding script for Geo-Estate.
Designed for local development and direct VPS production deployment:
1. Auto-detects DB credentials from root .env, apps/server-ai/.env, or system env.
2. Self-healing: Creates database schema & extensions from docker/init.sql if tables are missing.
3. Seeds core users (Admin, Seller, User) with default password '123456'.
4. Seeds 134+ comprehensive POIs across TP.HCM (Hospitals, Schools, Markets, Malls, Parks, Metro).
5. Seeds live verified listings with Geo-Snapping & Gaussian Jitter (with fallback).
6. Outputs a complete verification report.
"""

import os
import sys
import argparse
import asyncio
import psycopg2
from psycopg2.extras import RealDictCursor

# Add script directory and server-ai to sys.path
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.abspath(os.path.join(SCRIPT_DIR, ".."))
SERVER_AI_DIR = os.path.join(ROOT_DIR, "apps", "server-ai")
sys.path.insert(0, SCRIPT_DIR)
sys.path.insert(0, SERVER_AI_DIR)

# --- Environment Variable Discovery ---
def load_env_file(filepath):
    """Simple parser for .env files without extra dependencies"""
    if not os.path.exists(filepath):
        return {}
    env_vars = {}
    with open(filepath, "r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            env_vars[k.strip()] = v.strip().strip('"').strip("'")
    return env_vars

# Load priority: os.environ > root .env > server-ai .env > defaults
file_envs = {}
file_envs.update(load_env_file(os.path.join(SERVER_AI_DIR, ".env")))
file_envs.update(load_env_file(os.path.join(ROOT_DIR, ".env")))

def get_config(key, default):
    return os.environ.get(key) or file_envs.get(key) or default

DB_HOST = get_config("DB_HOST", "localhost")
DB_PORT = int(get_config("DB_PORT", 5433))
DB_NAME = get_config("DB_NAME", "geo_estate")
DB_USER = get_config("DB_USER", "postgres")
DB_PASSWORD = get_config("DB_PASSWORD", "postgrespassword")

def get_connection():
    return psycopg2.connect(
        host=DB_HOST,
        port=DB_PORT,
        dbname=DB_NAME,
        user=DB_USER,
        password=DB_PASSWORD
    )

def ensure_schema_exists(conn):
    """Checks if core tables exist; executes docker/init.sql if missing."""
    cur = conn.cursor()
    cur.execute("""
        SELECT EXISTS (
            SELECT FROM information_schema.tables 
            WHERE table_schema = 'public' AND table_name = 'listings'
        );
    """)
    exists = cur.fetchone()[0]
    if not exists:
        print("⚙️ Tables not found! Bootstrapping database schema from docker/init.sql...")
        sql_path = os.path.join(ROOT_DIR, "docker", "init.sql")
        if os.path.exists(sql_path):
            with open(sql_path, "r", encoding="utf-8") as f:
                schema_sql = f.read()
            cur.execute(schema_sql)
            conn.commit()
            print("✅ Schema, PostGIS, and pgvector initialized successfully.")
        else:
            print("⚠️ docker/init.sql not found! Ensure database schema is migrated.")
    else:
        print("✅ Database schema already exists.")
    cur.close()

def run_seed_users():
    """Seeds Admin, Seller, and End User"""
    print("\n--- [1/3] Seeding Core Users ---")
    import seed_users
    seed_users.seed_users()

def run_seed_pois(force_clean=False):
    """Seeds 134 comprehensive POIs across TP.HCM"""
    print("\n--- [2/3] Seeding Comprehensive POIs ---")
    conn = get_connection()
    cur = conn.cursor()
    cur.execute("SELECT COUNT(*) FROM pois;")
    count = cur.fetchone()[0]
    conn.close()

    if count >= 100 and not force_clean:
        print(f"ℹ️ POIs table already contains {count} items. Skipping POI overwrite (use --force-pois to reseed).")
        return

    import seed_pois
    seed_pois.seed_all_pois()

async def run_seed_listings(target_count=30, clean=False):
    """Seeds listings from Chợ Tốt Mobile API with OSM snapping & CV filtering"""
    print(f"\n--- [3/3] Seeding Real Estate Listings (Target: {target_count}) ---")
    if target_count <= 0:
        print("⏩ Skipping listings seeding as requested.")
        return

    conn = get_connection()
    cur = conn.cursor()
    cur.execute("SELECT COUNT(*) FROM listings;")
    count = cur.fetchone()[0]
    conn.close()

    if count >= 20 and not clean:
        print(f"ℹ️ Listings table already has {count} entries. Adding {target_count} additional listings...")
    
    import seed_hybrid_listings
    await seed_hybrid_listings.seed_hybrid_listings(
        target_count=target_count,
        category_filter="all",
        clean_existing=clean
    )

def print_summary_report():
    """Displays final database status summary"""
    conn = get_connection()
    cur = conn.cursor(cursor_factory=RealDictCursor)
    
    cur.execute("SELECT COUNT(*) as c FROM users;")
    u_count = cur.fetchone()["c"]
    
    cur.execute("SELECT COUNT(*) as c FROM pois;")
    p_count = cur.fetchone()["c"]
    
    cur.execute("SELECT COUNT(*) as c FROM listings;")
    l_count = cur.fetchone()["c"]
    
    cur.execute("SELECT COUNT(*) as c FROM listing_images;")
    i_count = cur.fetchone()["c"]
    
    conn.close()

    print("\n" + "="*60)
    print("🎉 ALL-IN-ONE SEEDING COMPLETED SUCCESSFULLY!")
    print("="*60)
    print(f"📊 DATABASE SUMMARY ({DB_HOST}:{DB_PORT}/{DB_NAME}):")
    print(f"  • Users:          {u_count}")
    print(f"  • POIs:           {p_count} (Hospitals, Schools, Markets, Parks...)")
    print(f"  • Listings:       {l_count} (Published Real Estate)")
    print(f"  • Images:         {i_count} (CV-Verified photos)")
    print("\n🔑 DEFAULT ACCOUNTS (Password: 123456):")
    print("  • Admin:   admin@geoestate.com")
    print("  • Seller:  seller@geoestate.com")
    print("  • User:    user@geoestate.com")
    print("="*60 + "\n")

async def main():
    parser = argparse.ArgumentParser(description="Geo-Estate All-in-One Seed Script for Local & VPS")
    parser.add_argument("--listings", type=int, default=300, help="Number of real listings to fetch and seed (default: 300)")
    parser.add_argument("--skip-listings", action="store_true", help="Skip fetching listings (only seed users & pois)")
    parser.add_argument("--clean", action="store_true", help="Wipe existing listings before seeding")
    parser.add_argument("--force-pois", action="store_true", help="Wipe and re-seed all POIs")
    args = parser.parse_args()

    print("🚀 Starting Geo-Estate All-In-One Database Bootstrap...")
    print(f"📡 Target Database: postgresql://{DB_USER}:***@{DB_HOST}:{DB_PORT}/{DB_NAME}")

    try:
        conn = get_connection()
        ensure_schema_exists(conn)
        conn.close()
    except Exception as e:
        print(f"\n❌ FAILED TO CONNECT TO DATABASE: {e}")
        print("💡 Troubleshooting Tips for VPS/Local:")
        print("  1. Verify your database container or service is running (e.g. docker compose up -d)")
        print("  2. Check DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD in .env or environment variables.")
        sys.exit(1)

    # 1. Seed Users
    run_seed_users()

    # 2. Seed POIs
    run_seed_pois(force_clean=args.force_pois)

    # 3. Seed Listings
    target_listings = 0 if args.skip_listings else args.listings
    await run_seed_listings(target_count=target_listings, clean=args.clean)

    # 4. Summary
    print_summary_report()

if __name__ == "__main__":
    asyncio.run(main())
