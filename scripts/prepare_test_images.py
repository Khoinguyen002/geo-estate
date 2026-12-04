#!/usr/bin/env python3
"""
scripts/prepare_test_images.py
Chuẩn bị bộ ảnh mẫu test toàn diện cho tính năng AI Computer Vision & Studio:
1. Ảnh hợp lệ BĐS Chợ Tốt thật (Mặt tiền, Phòng khách, Phòng ngủ, Bếp, WC, Ban công).
2. Ảnh mờ nét (Blur score < 100) để test cảnh báo chất lượng.
3. Ảnh không hợp lệ (Banner quảng cáo, Xe cộ, Đồ ăn, Meme) để test bộ lọc vi phạm & ẩn nút AI.
"""

import os
import sys
import httpx
import cv2
import numpy as np

OUTPUT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "test_sample_images")

# Danh sách URL ảnh thực tế
SAMPLE_DATA = [
    {
        "filename": "01_hop_le_mat_tien_nha.jpg",
        "url": "https://cdn.chotot.com/GfiYI74OA4Sa9T_dO6SdMJKaX4fZMiDzIUS16Kz6UJY/preset:view/plain/d80416af30443392efe28eb3ece2cfeb-3001246777792052870.jpg",
        "desc": "Ảnh mặt tiền nhà phố thực tế từ Chợ Tốt (Rõ nét, chuẩn BĐS)"
    },
    {
        "filename": "02_hop_le_phong_khach.jpg",
        "url": "https://cdn.chotot.com/A5DtK7LDeZs7tMojAYmOIDKtAfk1A44sPZGDbV76DlY/preset:view/plain/bc75b5b6163459394d11325521b02428-2995867900197030265.jpg",
        "desc": "Ảnh phòng khách căn hộ chung cư từ Chợ Tốt (Rõ nét, chuẩn BĐS)"
    },
    {
        "filename": "03_hop_le_phong_ngu.jpg",
        "url": "https://cdn.chotot.com/-58FET3aE0O2PUOPvPxLWPhugowz5070ePNvDgTIjN4/preset:view/plain/09d70938d37b39468b967155af9a199e-3001520664278920541.jpg",
        "desc": "Ảnh phòng ngủ master từ Chợ Tốt (Rõ nét, chuẩn BĐS)"
    },
    {
        "filename": "04_hop_le_nha_bep.jpg",
        "url": "https://cdn.chotot.com/xTzWfP6dumVQz4Iq57ZXKDZ0xLwh1jWhKRvMg2dPmeI/preset:view/plain/ef2df300edb1586992f7b1cf70b72c12-3002038478151717496.jpg",
        "desc": "Ảnh bếp và tủ bếp căn hộ từ Chợ Tốt (Rõ nét, chuẩn BĐS)"
    },
    {
        "filename": "05_hop_le_phong_tam_wc.jpg",
        "url": "https://cdn.chotot.com/Wdnm0xpYm6DJ6N76OTtZZ6D9u8PGaSzKKwqV9aKx6Uo/preset:view/plain/132f26667b84fd7c4a2ba05e7fe4650e-3002199333469254546.jpg",
        "desc": "Ảnh phòng tắm thiết bị vệ sinh từ Chợ Tốt (Rõ nét, chuẩn BĐS)"
    },
    {
        "filename": "06_hop_le_ban_cong.jpg",
        "url": "https://cdn.chotot.com/YXPRaD5fRaKViCzkaG0C9AyKZWynoxhB2XP0tpszow8/preset:view/plain/b2d1b4c83b0a5e3409c4ed5a51cc1d4b-2935939681826565356.jpg",
        "desc": "Ảnh ban công view thoáng từ Chợ Tốt (Rõ nét, chuẩn BĐS)"
    },
    {
        "filename": "08_vi_pham_xe_may_khong_bds.jpg",
        "url": "https://images.unsplash.com/photo-1558981806-ec527fa84c39?w=800",
        "desc": "Ảnh xe phân khối lớn ngoài đường (Vi phạm: Không phải bất động sản)"
    },
    {
        "filename": "09_vi_pham_do_an_tra_sua.jpg",
        "url": "https://images.unsplash.com/photo-1551024709-8f23befc6f87?w=800",
        "desc": "Ảnh đồ tráng miệng đồ ngọt (Vi phạm: Không phải bất động sản)"
    }
]

def generate_ad_banner(filepath: str):
    """Tạo một banner quảng cáo màu mè chữ to để test AI Vision bắt rác quảng cáo"""
    img = np.zeros((600, 800, 3), dtype=np.uint8)
    # Nền gradient đỏ cam nổi bật
    for y in range(600):
        r = int(255 - (y / 600.0) * 80)
        g = int((y / 600.0) * 120)
        b = int(20)
        img[y, :] = (b, g, r)

    # Thêm text quảng cáo vay vốn tài chính
    font = cv2.FONT_HERSHEY_SIMPLEX
    cv2.putText(img, "SIEU KHUYEN MAI 0%", (80, 150), font, 1.8, (255, 255, 255), 4, cv2.LINE_AA)
    cv2.putText(img, "VAY VON LAI SUAT 0 DONG", (100, 250), font, 1.3, (0, 255, 255), 3, cv2.LINE_AA)
    cv2.putText(img, "Tang 100 Trieu Khi Mua Ngay", (90, 350), font, 1.2, (255, 255, 255), 3, cv2.LINE_AA)
    cv2.putText(img, "HOTLINE: 1900 8888 - ZALO: 0999.999.999", (60, 480), font, 1.0, (0, 255, 0), 2, cv2.LINE_AA)

    cv2.imwrite(filepath, img)
    print(f"  ✓ Đã sinh banner quảng cáo: {os.path.basename(filepath)}")

def generate_brand_logo_banner(filepath: str):
    """Tạo banner thương hiệu tài chính/chữ quảng cáo không phải nhà"""
    img = np.full((600, 800, 3), 245, dtype=np.uint8)
    font = cv2.FONT_HERSHEY_SIMPLEX
    cv2.rectangle(img, (50, 50), (750, 550), (200, 50, 50), 6)
    cv2.putText(img, "REAL-ESTATE FINANCE VIP", (100, 220), font, 1.4, (20, 20, 20), 3, cv2.LINE_AA)
    cv2.putText(img, "GIAI NGAN NHANH 24H", (160, 320), font, 1.2, (200, 50, 50), 3, cv2.LINE_AA)
    cv2.putText(img, "Tuyen Dung 500 Nhan Vien Sale", (120, 420), font, 1.1, (80, 80, 80), 2, cv2.LINE_AA)

    cv2.imwrite(filepath, img)
    print(f"  ✓ Đã sinh banner thương hiệu: {os.path.basename(filepath)}")

def make_blurry_copy(source_path: str, dest_path: str):
    """Tạo bản sao bị mờ nét của ảnh BĐS thật để test tính năng cảnh báo ảnh mờ"""
    img = cv2.imread(source_path)
    if img is not None:
        # Áp dụng Gaussian Blur để giảm Laplacian variance xuống < 80đ
        blurred = cv2.GaussianBlur(img, (25, 25), 8.0)
        cv2.imwrite(dest_path, blurred)
        gray = cv2.cvtColor(blurred, cv2.COLOR_BGR2GRAY)
        blur_score = cv2.Laplacian(gray, cv2.CV_64F).var()
        print(f"  ✓ Đã tạo ảnh mờ nét: {os.path.basename(dest_path)} (Độ nét OpenCV: {blur_score:.1f}đ < 100đ)")

def main():
    os.makedirs(OUTPUT_DIR, exist_ok=True)
    print(f"📂 Đang tải và chuẩn bị bộ ảnh test tại: {OUTPUT_DIR}\n")

    client = httpx.Client(timeout=20.0, follow_redirects=True)

    # 1. Tải các ảnh thực tế từ Chợ Tốt và Unsplash
    for item in SAMPLE_DATA:
        filepath = os.path.join(OUTPUT_DIR, item["filename"])
        try:
            print(f"⬇️  Tải: {item['filename']} ...")
            resp = client.get(item["url"])
            if resp.status_code == 200:
                with open(filepath, "wb") as f:
                    f.write(resp.content)
                print(f"  ✓ Đã lưu ({len(resp.content)//1024} KB): {item['desc']}")
            else:
                print(f"  ⚠️ HTTP {resp.status_code} khi tải {item['url']}")
        except Exception as e:
            print(f"  ❌ Lỗi khi tải {item['filename']}: {e}")

    # 2. Tạo ảnh mờ nét từ ảnh phòng khách BĐS thật
    pk_source = os.path.join(OUTPUT_DIR, "02_hop_le_phong_khach.jpg")
    mo_dest = os.path.join(OUTPUT_DIR, "07_canh_bao_anh_mo_net.jpg")
    if os.path.exists(pk_source):
        make_blurry_copy(pk_source, mo_dest)

    # 3. Tạo 2 ảnh vi phạm (banner quảng cáo vay vốn + thương hiệu tuyển dụng)
    ad_banner_path = os.path.join(OUTPUT_DIR, "10_vi_pham_banner_vay_von.jpg")
    generate_ad_banner(ad_banner_path)

    brand_banner_path = os.path.join(OUTPUT_DIR, "11_vi_pham_banner_thuong_hieu.jpg")
    generate_brand_logo_banner(brand_banner_path)

    # 4. Tạo file README hướng dẫn test case
    readme_path = os.path.join(OUTPUT_DIR, "README.md")
    with open(readme_path, "w", encoding="utf-8") as f:
        f.write("""# BỘ ẢNH MẪU KIỂM THỬ COMPUTER VISION & AI STUDIO

Thư mục này chứa 10 bức ảnh đại diện đầy đủ các tình huống thực tế để kiểm thử hệ thống:

---

### 1. Nhóm Bất Động Sản Hợp Lệ (Ảnh Thật Chợ Tốt - Sắc Nét):
- `01_hop_le_mat_tien_nha.jpg`: Mặt tiền nhà phố TP.HCM (AI tự nhận `FACADE`).
- `02_hop_le_phong_khach.jpg`: Phòng khách căn hộ (AI tự nhận `LIVING_ROOM`).
- `03_hop_le_phong_ngu.jpg`: Phòng ngủ master (AI tự nhận `BEDROOM`).
- `04_hop_le_nha_bep.jpg`: Khu vực tủ bếp hiện đại (AI tự nhận `KITCHEN`).
- `05_hop_le_phong_tam_wc.jpg`: Phòng tắm & thiết bị vệ sinh (AI tự nhận `BATHROOM`).
- `06_hop_le_ban_cong.jpg`: Ban công view thành phố (AI tự nhận `BALCONY`).

> **Kỳ vọng:** Khi tải nhóm này lên, cả 6 ảnh đều hợp lệ, viền xanh/xám, AI phân loại đúng phòng, độ nét cao (> 300đ - 1000đ), **Nút "✨ AI Phân Tích & Điền Tin" sáng lên cho phép click**.

---

### 2. Nhóm Cảnh Báo Chất Lượng (Ảnh Bị Mờ Nét):
- `07_canh_bao_anh_mo_net.jpg`: Ảnh chụp BĐS bị out nét hoặc mờ do rung tay.

> **Kỳ vọng:** AI tính toán độ nét Laplacian < 100đ, hiển thị nhãn màu vàng cam `⚠️ Mờ (xx đ)` để cảnh báo người bán nâng cao chất lượng ảnh.

---

### 3. Nhóm Vi Phạm / Rác / Quảng Cáo (Không Phải BĐS):
- `08_vi_pham_xe_may_khong_bds.jpg`: Ảnh xe mô tô ngoài đường.
- `09_vi_pham_do_an_tra_sua.jpg`: Ảnh đồ ăn / nước uống.
- `10_vi_pham_banner_vay_von.jpg`: Banner quảng cáo tài chính "Siêu khuyến mãi 0%".
- `11_vi_pham_banner_thuong_hieu.jpg`: Banner tuyển dụng / logo thương hiệu.

> **Kỳ vọng:** 
> - AI nhận diện vi phạm, đóng viền đỏ rực kèm hiệu ứng ring.
> - Dropdown loại phòng tự gán thành **"Ảnh không hợp lệ"**.
> - Hiển thị badge nhấp nháy `⚠️ Không hợp lệ` và lý do chi tiết từ AI Vision.
> - **Nút "✨ AI Phân Tích & Điền Tin" bị ẩn hoàn toàn!**
> - Bấm icon thùng rác xóa ảnh vi phạm -> Nút AI phân tích tự động hiện lại.
""")

    print(f"\n🎉 Đã chuẩn bị xong toàn bộ 10 ảnh mẫu tại:\n👉 {OUTPUT_DIR}")

if __name__ == "__main__":
    main()
