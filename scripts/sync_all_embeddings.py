import sys
import os
import asyncio
sys.path.append(os.path.abspath("apps/server-ai"))

from db import get_db_connection
from openrouter_client import get_embedding

async def sync():
    conn = get_db_connection()
    cur = conn.cursor()
    cur.execute("""
        SELECT id, title, description, price, area, bedrooms, bathrooms, 
               property_type, legal_status, direction, address 
        FROM listings 
        WHERE embedding IS NULL AND status = 'PUBLISHED';
    """)
    rows = cur.fetchall()
    print(f"Total {len(rows)} listings to sync embeddings...")

    success = 0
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
        try:
            emb = await get_embedding(text)
            if emb:
                cur.execute("UPDATE listings SET embedding = %s::vector WHERE id = %s;", (emb, r["id"]))
                conn.commit()
                success += 1
                if idx % 10 == 0 or idx == len(rows):
                    print(f"  [Progress] Synced {success}/{len(rows)} listings...")
            await asyncio.sleep(0.3)
        except Exception as e:
            print(f"Error at {r['id']}: {e}")
            await asyncio.sleep(1.0)

    conn.close()
    print(f"Embedding sync completed! Successfully synced: {success}/{len(rows)}")

if __name__ == "__main__":
    asyncio.run(sync())
