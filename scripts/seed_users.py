#!/usr/bin/env python3
"""
scripts/seed_users.py
Seeds standard core users for Geo-Estate:
1. admin@geoestate.com   | Pass: 123456 | Role: ADMIN
2. seller@geoestate.com  | Pass: 123456 | Role: SELLER
3. user@geoestate.com    | Pass: 123456 | Role: END_USER
"""

import os
import sys
import psycopg2
from psycopg2.extras import RealDictCursor

current_dir = os.path.dirname(os.path.abspath(__file__))
server_ai_dir = os.path.join(current_dir, "..", "apps", "server-ai")
sys.path.insert(0, server_ai_dir)

from config import DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD

# Bcrypt hash of '123456' (cost 10, bcryptjs compatible)
DEFAULT_PASSWORD_HASH = "$2b$10$jMF8r7a3C4zTvFe5ZadQfelkKVpIMiB4O8R2OpQN1jvS/jb/lwD.u"

USERS = [
    {
        "email": "admin@geoestate.com",
        "full_name": "Nguyễn Quản Trị (Admin)",
        "role": "ADMIN",
        "phone": "0901112222",
    },
    {
        "email": "seller@geoestate.com",
        "full_name": "Trần Môi Giới (Seller)",
        "role": "SELLER",
        "phone": "0903334444",
    },
    {
        "email": "user@geoestate.com",
        "full_name": "Lê Khách Hàng (User)",
        "role": "END_USER",
        "phone": "0905556666",
    },
]

def seed_users():
    print(f"🔌 Connecting to PostgreSQL at {DB_HOST}:{DB_PORT}/{DB_NAME}...")
    conn = psycopg2.connect(
        host=DB_HOST,
        port=DB_PORT,
        dbname=DB_NAME,
        user=DB_USER,
        password=DB_PASSWORD
    )
    cur = conn.cursor(cursor_factory=RealDictCursor)

    print("👤 Seeding system users...")
    for u in USERS:
        cur.execute("""
            INSERT INTO users (email, password_hash, full_name, role, phone)
            VALUES (%s, %s, %s, %s, %s)
            ON CONFLICT (email) DO UPDATE SET
                full_name = EXCLUDED.full_name,
                role = EXCLUDED.role,
                phone = EXCLUDED.phone
            RETURNING id, email, role;
        """, (u["email"], DEFAULT_PASSWORD_HASH, u["full_name"], u["role"], u["phone"]))
        res = cur.fetchone()
        print(f"  ✅ [{res['role']}] {res['email']} (ID: {res['id']})")

    conn.commit()
    conn.close()
    print("✨ Core users ready. Default password for all accounts: 123456")

if __name__ == "__main__":
    seed_users()
