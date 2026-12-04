# THƯ VIỆN ẢNH TEST AI STUDIO & COMPUTER VISION (27 ẢNH)

Toàn bộ ảnh mẫu phục vụ kiểm thử AI Studio được phân loại chi tiết theo từng loại hình BĐS và tình huống kiểm định AI:

---

## 📁 bo_anh_test_kiem_dinh (Bộ 12 ảnh Test Toàn Diện AI Studio & Thước Đo Thị Giác)
*Thư mục phục vụ test toàn bộ tính năng kiểm định, thước đo thị giác, ảnh mờ, ảnh trùng lặp và ảnh rác:*
1. `01_mat_tien_toa_nha.jpg`: Mặt tiền tòa nhà chung cư (**AI nhận FACADE & làm Ảnh Bìa**).
2. `02_phong_khach_chinh.jpg`: Phòng khách góc nhìn chính (**AI nhận LIVING_ROOM**).
3. `03_phong_ngu_master.jpg`: Phòng ngủ chính master (**AI nhận BEDROOM**).
4. `04_phong_ngu_nho.jpg`: Phòng ngủ phụ thứ 2 (**AI nhận BEDROOM**).
5. `05_phong_ngu_3_sang_trong.jpg`: **Phòng ngủ thứ 3 sang trọng (**AI nhận BEDROOM**)**.
6. `06_phong_bep_hop_le.jpg`: **Khu vực bếp nấu hiện đại, tủ bếp cao cấp chuẩn kiến trúc BĐS ~512KB (**AI nhận KITCHEN đạt chuẩn**)**.
7. `07_phong_tam_wc.jpg`: Phòng tắm thiết bị vệ sinh cao cấp (**AI nhận BATHROOM**).
8. `08_ban_cong_view.jpg`: Ban công thoáng mát ngắm skyline thành phố (**AI nhận BALCONY**).
9. `09_phong_khach_trung_lap.jpg`: Bản sao cùng góc phòng khách của tấm 02 (**Test phát hiện TRÙNG LẶP**).
10. `10_anh_bi_mo_net_blurry.jpg`: Ảnh mờ nét do rung tay (**Test cảnh báo MỜ NÉT**).
11. `11_banner_quang_cao_rac_spam.jpg`: Banner quảng cáo tài chính (**Test cảnh báo SPAM/RÁC & cấm nộp**).
12. `12_vi_pham_anh_lifestyle_nguoi_nau.jpg`: Ảnh người mẫu đứng nấu ăn (**Test phát hiện ẢNH LIFESTYLE/STOCK MODEL**).

---

## 📁 01_can_ho_chung_cu (Dành cho Case 1: Chung cư Masteri / Căn hộ cao cấp)
1. `01_facade_mat_tien_toa_nha.jpg`: Tòa tháp chung cư cao cấp nhìn từ ngoài (**AI tự nhận FACADE & gán Ảnh Bìa**).
2. `02_phong_khach_view_thoang.jpg`: Phòng khách sofa hiện đại, ánh sáng tự nhiên (**AI nhận LIVING_ROOM**).
3. `03_phong_ngu_master_view_dep.jpg`: Phòng ngủ master phong cách tối giản (**AI nhận BEDROOM**).
4. `04_phong_bep_tu_bep_chau_rua.jpg`: Khu vực bếp nấu và tủ bếp tiện nghi (**AI nhận KITCHEN**).
5. `05_phong_tam_wc_voi_sen.jpg`: Phòng tắm vách kính thiết bị cao cấp (**AI nhận BATHROOM**).
6. `06_ban_cong_skyline_ngam_canh.jpg`: Ban công thoáng mát ngắm sông/thành phố (**AI nhận BALCONY**).

---

## 📁 02_nha_pho_do_thi (Dành cho Case 2: Nhà phố Lê Văn Sỹ Q3)
1. `01_facade_mat_tien_nha_pho.jpg`: Mặt tiền nhà phố 3 tầng khang trang (**AI nhận FACADE & gán Ảnh Bìa**).
2. `02_phong_khach_nha_ong.jpg`: Phòng khách nhà ống ấm cúng (**AI nhận LIVING_ROOM**).
3. `03_phong_ngu_san_go.jpg`: Phòng ngủ lát sàn gỗ đón nắng (**AI nhận BEDROOM**).
4. `04_phong_bep_ban_an.jpg`: Bếp và bàn ăn gia đình liền kề (**AI nhận KITCHEN**).
5. `05_san_thuong_ban_cong.jpg`: Sân thượng trồng cây đón gió (**AI nhận BALCONY**).

---

## 📁 03_biet_thu_villa (Dành cho Case 3: Biệt thự Thảo Điền)
1. `01_facade_biet_thu_san_vuon.jpg`: Biệt thự đơn lập sân vườn hồ bơi (**AI nhận FACADE & gán Ảnh Bìa**).
2. `02_phong_khach_sieu_sang.jpg`: Phòng khách thông tầng siêu sang (**AI nhận LIVING_ROOM**).
3. `03_phong_ngu_tong_thong.jpg`: Phòng ngủ master view hồ bơi (**AI nhận BEDROOM**).
4. `04_ho_boi_san_vuon_bbq.jpg`: Khu vực hồ bơi ngoài trời & BBQ (**AI nhận BALCONY/OTHER**).
5. `05_khong_gian_bep_villa.jpg`: Bếp đảo phong cách châu Âu (**AI nhận KITCHEN**).
6. `06_ban_cong_san_thuong_villa.jpg`: Ban công sân thượng biệt thự view thoáng (**AI nhận BALCONY**).

---

## 📁 04_dat_nen_du_an (Dành cho Case 4: Đất nền Nhà Bè / Shophouse)
1. `01_facade_lo_dat_mat_tien_duong.jpg`: Lô đất bằng phẳng, đường nhựa rộng (**AI nhận FACADE**).
2. `02_khu_dan_cu_ha_tang_dong_bo.jpg`: Khu dân cư phân lô hạ tầng hoàn chỉnh (**AI nhận OTHER**).
3. `03_van_phong_mat_bang_shophouse.jpg`: Mặt bằng thương mại kinh doanh (**AI nhận FACADE/OTHER**).

---

## 📁 05_vi_pham_va_canh_bao (Dành cho Test Cảnh báo & Lọc rác)
- **Cảnh báo chất lượng (Ảnh mờ nét):**
  1. `01_canh_bao_anh_mo_nhe.jpg`: Ảnh mờ nét nhẹ (Laplacian < 100đ -> Badge vàng `⚠️ Mờ nét`).
  2. `02_canh_bao_anh_cuc_mo_rung_tay.jpg`: Ảnh rung nhòe nặng (Laplacian < 30đ -> Badge vàng `⚠️ Mờ nét`).

- **Vi phạm tiêu chuẩn (Không phải BĐS - Bị khóa submit / cảnh báo từ chối):**
  3. `03_vi_pham_xe_may_duong_pho.jpg`: Xe máy ngoài đường phố.
  4. `04_vi_pham_do_an_tra_sua.jpg`: Đồ ăn tráng miệng / trà sữa.
  5. `05_vi_pham_thu_cung_cho_meo.jpg`: Thú cưng / động vật.
  6. `06_vi_pham_screenshot_dien_thoai.jpg`: Ảnh chụp màn hình điện thoại.
  7. `07_vi_pham_banner_vay_lai_suat_0.jpg`: Banner tài chính chữ to giật gân "Vay vốn 0%".
  8. `08_vi_pham_banner_tuyen_dung.jpg`: Banner tuyển dụng nhân viên sale 500 người.
