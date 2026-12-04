import sys
import os
import asyncio
sys.path.append(os.path.abspath("apps/server-ai"))

from db import get_db_connection
from openrouter_client import get_embedding

async def backfill():
    conn = get_db_connection()
    cur = conn.cursor()
    cur.execute("""
        SELECT id, title, description, price, area, bedrooms, bathrooms, 
               property_type, legal_status, direction, address 
        FROM listings;
    """)
    rows = cur.fetchall()
    print(f"Re-generating comprehensive 1024-dim embeddings for all {len(rows)} listings...")

    for idx, r in enumerate(rows, 1):
        price_ty = f"{round(float(r['price']) / 1e9, 2)} Tỷ VNĐ" if r.get('price') else ""
        text = (
            f"Tiêu đề: {r['title']}. "
            f"Mô tả chi tiết: {r['description'] or ''}. "
            f"Loại BĐS: {r['property_type']}. "
            f"Mức giá: {price_ty}. "
            f"Diện tích: {r['area']}m². "
            f"Số phòng ngủ: {r['bedrooms']} PN, {r['bathrooms']} WC. "
            f"Pháp lý: {r['legal_status']}. "
            f"Hướng: {r['direction'] or 'Đang cập nhật'}. "
            f"Vị trí địa chỉ: {r['address']}."
        )
        print(f"[{idx}/{len(rows)}] Embedding: {r['title'][:35]} | Giá: {price_ty} | Pháp lý: {r['legal_status']}...")
        emb = await get_embedding(text)
        if emb:
            cur.execute("UPDATE listings SET embedding = %s::vector WHERE id = %s;", (emb, r["id"]))
            conn.commit()
            print(f"  --> Updated successfully!")
        else:
            print(f"  --> Failed for {r['id']}")

    conn.close()
    print("All embeddings updated with full properties!")

if __name__ == "__main__":
    asyncio.run(backfill())
