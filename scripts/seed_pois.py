#!/usr/bin/env python3
"""
scripts/seed_pois.py
Seeds 100+ comprehensive Points of Interest (POIs) across all districts of TP.HCM:
- HOSPITAL (Bệnh viện lớn, bệnh viện quận, bệnh viện quốc tế)
- SCHOOL (Đại học, trường THPT, trường quốc tế, Vinschool)
- MARKET (Chợ dân sinh, chuỗi siêu thị tiện ích WinMart+, Circle K, GS25, Bách Hóa Xanh, Co.op Food)
- MALL (Trung tâm thương mại lớn khắp TP.HCM)
- PARK & BUS_STATION (Công viên xanh, Ga Metro số 1, Bến xe trung chuyển)
"""

import os
import sys
import psycopg2
from psycopg2.extras import RealDictCursor

current_dir = os.path.dirname(os.path.abspath(__file__))
root_dir = os.path.abspath(os.path.join(current_dir, ".."))
server_ai_dir = os.path.join(root_dir, "apps", "server-ai")
sys.path.insert(0, server_ai_dir)

def load_env_file(filepath):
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

file_envs = {}
file_envs.update(load_env_file(os.path.join(server_ai_dir, ".env")))
file_envs.update(load_env_file(os.path.join(root_dir, ".env")))

def get_config(key, default):
    return os.environ.get(key) or file_envs.get(key) or default

DB_HOST = get_config("DB_HOST", "localhost")
DB_PORT = int(get_config("DB_PORT", 5433))
DB_NAME = get_config("DB_NAME", "geo_estate")
DB_USER = get_config("DB_USER", "postgres")
DB_PASSWORD = get_config("DB_PASSWORD", "postgrespassword")

ALL_POIS = [
    # ==================== 1. HOSPITALS (Bệnh viện) ====================
    {"name": "Bệnh viện Chợ Rẫy", "category": "HOSPITAL", "lat": 10.7554, "lon": 106.6601},
    {"name": "Bệnh viện Từ Dũ", "category": "HOSPITAL", "lat": 10.7686, "lon": 106.6874},
    {"name": "Bệnh viện Đại học Y Dược TP.HCM", "category": "HOSPITAL", "lat": 10.7559, "lon": 106.6657},
    {"name": "Bệnh viện Đa khoa Quốc tế Vinmec Central Park", "category": "HOSPITAL", "lat": 10.7930, "lon": 106.7215},
    {"name": "Bệnh viện Pháp Việt (FV Hospital)", "category": "HOSPITAL", "lat": 10.7285, "lon": 106.7198},
    {"name": "Bệnh viện Tim Tâm Đức", "category": "HOSPITAL", "lat": 10.7295, "lon": 106.7185},
    {"name": "Bệnh viện Nhân Dân Gia Định", "category": "HOSPITAL", "lat": 10.8038, "lon": 106.6948},
    {"name": "Bệnh viện Ung Bướu TP.HCM (Cơ sở 1)", "category": "HOSPITAL", "lat": 10.8030, "lon": 106.6955},
    {"name": "Bệnh viện Ung Bướu TP.HCM (Cơ sở 2 Thủ Đức)", "category": "HOSPITAL", "lat": 10.8625, "lon": 106.8280},
    {"name": "Bệnh viện Nhi Đồng 1", "category": "HOSPITAL", "lat": 10.7685, "lon": 106.6685},
    {"name": "Bệnh viện Nhi Đồng 2", "category": "HOSPITAL", "lat": 10.7801, "lon": 106.7020},
    {"name": "Bệnh viện Nhân Dân 115", "category": "HOSPITAL", "lat": 10.7735, "lon": 106.6605},
    {"name": "Bệnh viện Thống Nhất", "category": "HOSPITAL", "lat": 10.7915, "lon": 106.6545},
    {"name": "Bệnh viện Quân Y 175", "category": "HOSPITAL", "lat": 10.8210, "lon": 106.6785},
    {"name": "Bệnh viện Đa khoa Khu vực Thủ Đức", "category": "HOSPITAL", "lat": 10.8580, "lon": 106.7620},
    {"name": "Bệnh viện Quốc tế Hoàn Mỹ Sài Gòn", "category": "HOSPITAL", "lat": 10.7965, "lon": 106.6835},
    {"name": "Bệnh viện Phụ sản Hùng Vương", "category": "HOSPITAL", "lat": 10.7540, "lon": 106.6610},
    {"name": "Bệnh viện Lê Văn Thịnh (BV Quận 2)", "category": "HOSPITAL", "lat": 10.7815, "lon": 106.7725},
    {"name": "Bệnh viện Quận 7", "category": "HOSPITAL", "lat": 10.7385, "lon": 106.7280},
    {"name": "Bệnh viện Đa khoa Bình Tân", "category": "HOSPITAL", "lat": 10.7620, "lon": 106.5980},
    {"name": "Bệnh viện Đa khoa Tân Phú", "category": "HOSPITAL", "lat": 10.7860, "lon": 106.6340},
    {"name": "Bệnh viện Tai Mũi Họng TP.HCM", "category": "HOSPITAL", "lat": 10.7845, "lon": 106.6820},
    {"name": "Bệnh viện Mắt TP.HCM", "category": "HOSPITAL", "lat": 10.7780, "lon": 106.6870},
    {"name": "Bệnh viện Bình Dân", "category": "HOSPITAL", "lat": 10.7720, "lon": 106.6780},
    {"name": "Bệnh viện Da Liễu TP.HCM", "category": "HOSPITAL", "lat": 10.7830, "lon": 106.6875},
    {"name": "Bệnh viện Quận 12", "category": "HOSPITAL", "lat": 10.8620, "lon": 106.6510},
    {"name": "Bệnh viện Đa khoa Tâm Trí Sài Gòn (Q12)", "category": "HOSPITAL", "lat": 10.8290, "lon": 106.6210},
    {"name": "Bệnh viện Đa khoa Gò Vấp", "category": "HOSPITAL", "lat": 10.8460, "lon": 106.6620},
    {"name": "Bệnh viện Quốc tế Vũ Anh (Gò Vấp)", "category": "HOSPITAL", "lat": 10.8320, "lon": 106.6710},
    {"name": "Bệnh viện Đa khoa Quốc tế Nam Sài Gòn", "category": "HOSPITAL", "lat": 10.7250, "lon": 106.6980},

    # ==================== 2. SCHOOLS (Trường học các cấp) ====================
    {"name": "Đại học Bách Khoa TP.HCM (CS1)", "category": "SCHOOL", "lat": 10.7725, "lon": 106.6578},
    {"name": "Đại học Bách Khoa TP.HCM (CS2 KTX Thủ Đức)", "category": "SCHOOL", "lat": 10.8805, "lon": 106.8055},
    {"name": "Đại học Khoa Học Tự Nhiên TP.HCM", "category": "SCHOOL", "lat": 10.7632, "lon": 106.6822},
    {"name": "Đại học Khoa Học Xã Hội & Nhân Văn", "category": "SCHOOL", "lat": 10.7875, "lon": 106.7015},
    {"name": "Đại học Kinh Tế TP.HCM (UEH)", "category": "SCHOOL", "lat": 10.7825, "lon": 106.6955},
    {"name": "Đại học Y Dược TP.HCM", "category": "SCHOOL", "lat": 10.7565, "lon": 106.6610},
    {"name": "Đại học Sư Phạm TP.HCM", "category": "SCHOOL", "lat": 10.7605, "lon": 106.6815},
    {"name": "Đại học Ngoại Thương (Cơ sở 2)", "category": "SCHOOL", "lat": 10.8035, "lon": 106.7115},
    {"name": "Đại học Sư Phạm Kỹ Thuật TP.HCM", "category": "SCHOOL", "lat": 10.8510, "lon": 106.7720},
    {"name": "Đại học FPT TP.HCM (Khu CNC Q9)", "category": "SCHOOL", "lat": 10.8415, "lon": 106.8100},
    {"name": "Đại học RMIT Việt Nam (Nam Sài Gòn)", "category": "SCHOOL", "lat": 10.7300, "lon": 106.6935},
    {"name": "Đại học Tôn Đức Thắng", "category": "SCHOOL", "lat": 10.7325, "lon": 106.6990},
    {"name": "Đại học Quốc Tế - ĐHQG TP.HCM", "category": "SCHOOL", "lat": 10.8780, "lon": 106.8030},
    {"name": "Đại học Luật TP.HCM (CS1 Q4)", "category": "SCHOOL", "lat": 10.7640, "lon": 106.7075},
    {"name": "Đại học Văn Lang (Cơ sở chính Gò Vấp)", "category": "SCHOOL", "lat": 10.8280, "lon": 106.6980},
    {"name": "Đại học Công Nghiệp TP.HCM (Gò Vấp)", "category": "SCHOOL", "lat": 10.8220, "lon": 106.6875},
    {"name": "Đại học Giao Thông Vận Tải (Cơ sở 3 - Q12)", "category": "SCHOOL", "lat": 10.8550, "lon": 106.6190},
    {"name": "Cao đẳng FPT Polytechnic (Công viên PM Quang Trung Q12)", "category": "SCHOOL", "lat": 10.8530, "lon": 106.6270},
    {"name": "Đại học Hoa Sen (Cơ sở Q12)", "category": "SCHOOL", "lat": 10.8520, "lon": 106.6290},
    {"name": "Trường Quốc Tế Anh (BIS Thảo Điền)", "category": "SCHOOL", "lat": 10.8080, "lon": 106.7380},
    {"name": "Trường Quốc Tế Úc (AIS Thủ Thiêm)", "category": "SCHOOL", "lat": 10.7890, "lon": 106.7620},
    {"name": "Trường Quốc Tế Nam Sài Gòn (SSIS Phú Mỹ Hưng)", "category": "SCHOOL", "lat": 10.7250, "lon": 106.7140},
    {"name": "Trường Phổ Thông Vinschool Central Park", "category": "SCHOOL", "lat": 10.7925, "lon": 106.7205},
    {"name": "Trường Phổ Thông Vinschool Grand Park", "category": "SCHOOL", "lat": 10.8465, "lon": 106.8420},
    {"name": "THPT Chuyên Lê Hồng Phong", "category": "SCHOOL", "lat": 10.7610, "lon": 106.6800},
    {"name": "THPT Chuyên Trần Đại Nghĩa", "category": "SCHOOL", "lat": 10.7795, "lon": 106.7025},
    {"name": "THPT Nguyễn Thị Minh Khai", "category": "SCHOOL", "lat": 10.7750, "lon": 106.6900},
    {"name": "THPT Gia Định", "category": "SCHOOL", "lat": 10.8085, "lon": 106.7110},
    {"name": "THPT Nguyễn Thượng Hiền", "category": "SCHOOL", "lat": 10.7930, "lon": 106.6540},
    {"name": "THPT Nguyễn Công Trứ (Gò Vấp)", "category": "SCHOOL", "lat": 10.8350, "lon": 106.6710},
    {"name": "THPT Võ Trường Toản (Quận 12)", "category": "SCHOOL", "lat": 10.8650, "lon": 106.6450},
    {"name": "THPT Bùi Thị Xuân", "category": "SCHOOL", "lat": 10.7705, "lon": 106.6910},
    {"name": "Đại học Sài Gòn (Cơ sở chính)", "category": "SCHOOL", "lat": 10.7595, "lon": 106.6830},
    {"name": "Đại học Ngân Hàng TP.HCM", "category": "SCHOOL", "lat": 10.8600, "lon": 106.7630},

    # ==================== 3. MARKETS & CONVENIENCE STORES (Chợ, Siêu thị, Tiện lợi) ====================
    {"name": "Chợ Bến Thành", "category": "MARKET", "lat": 10.7720, "lon": 106.6983},
    {"name": "Chợ Tân Định", "category": "MARKET", "lat": 10.7905, "lon": 106.6900},
    {"name": "Chợ Bà Chiểu", "category": "MARKET", "lat": 10.8010, "lon": 106.6975},
    {"name": "Chợ Tân Bình", "category": "MARKET", "lat": 10.7909, "lon": 106.6534},
    {"name": "Chợ Bình Tây (Chợ Lớn)", "category": "MARKET", "lat": 10.7495, "lon": 106.6515},
    {"name": "Chợ An Đông", "category": "MARKET", "lat": 10.7570, "lon": 106.6710},
    {"name": "Chợ Bàn Cờ", "category": "MARKET", "lat": 10.7685, "lon": 106.6810},
    {"name": "Chợ Gò Vấp", "category": "MARKET", "lat": 10.8250, "lon": 106.6885},
    {"name": "Chợ Hạnh Thông Tây (Gò Vấp)", "category": "MARKET", "lat": 10.8385, "lon": 106.6580},
    {"name": "Chợ An Sương (Quận 12)", "category": "MARKET", "lat": 10.8480, "lon": 106.6210},
    {"name": "Chợ Tân Chánh Hiệp (Quận 12)", "category": "MARKET", "lat": 10.8610, "lon": 106.6280},
    {"name": "Chợ Lạc Quang (Quận 12)", "category": "MARKET", "lat": 10.8350, "lon": 106.6250},
    {"name": "Chợ Thủ Đức", "category": "MARKET", "lat": 10.8520, "lon": 106.7580},
    {"name": "Chợ Phú Nhuận", "category": "MARKET", "lat": 10.7960, "lon": 106.6830},
    {"name": "Siêu thị Co.opmart Cống Quỳnh", "category": "MARKET", "lat": 10.7670, "lon": 106.6880},
    {"name": "Siêu thị Co.opmart Lý Thường Kiệt", "category": "MARKET", "lat": 10.7730, "lon": 106.6580},
    {"name": "Siêu thị Co.opmart Quang Trung (Gò Vấp)", "category": "MARKET", "lat": 10.8340, "lon": 106.6660},
    {"name": "Siêu thị Co.opmart Nguyễn Ảnh Thủ (Q12)", "category": "MARKET", "lat": 10.8640, "lon": 106.6320},
    {"name": "Đại siêu thị Mega Market Hiệp Phú (Q12)", "category": "MARKET", "lat": 10.8710, "lon": 106.6520},
    {"name": "Đại siêu thị Emart Phan Văn Trị Gò Vấp", "category": "MARKET", "lat": 10.8270, "lon": 106.6950},
    {"name": "Đại siêu thị Lotte Mart Gò Vấp (Nguyễn Văn Lượng)", "category": "MARKET", "lat": 10.8400, "lon": 106.6740},
    {"name": "Đại siêu thị Emart Sala Thủ Thiêm", "category": "MARKET", "lat": 10.7710, "lon": 106.7240},
    {"name": "Đại siêu thị Mega Market An Phú", "category": "MARKET", "lat": 10.8015, "lon": 106.7450},
    {"name": "Đại siêu thị Lotte Mart Quận 7", "category": "MARKET", "lat": 10.7380, "lon": 106.7020},
    {"name": "Cửa hàng tiện lợi Circle K Đinh Tiên Hoàng (Q1)", "category": "MARKET", "lat": 10.7900, "lon": 106.6970},
    {"name": "Cửa hàng tiện lợi Circle K Quang Trung (Gò Vấp)", "category": "MARKET", "lat": 10.8360, "lon": 106.6620},
    {"name": "Cửa hàng tiện lợi Circle K Tô Ký (Quận 12)", "category": "MARKET", "lat": 10.8580, "lon": 106.6180},
    {"name": "Cửa hàng tiện lợi GS25 Cityland Park Hills (Gò Vấp)", "category": "MARKET", "lat": 10.8310, "lon": 106.6730},
    {"name": "Cửa hàng tiện lợi GS25 Landmark 81 (Bình Thạnh)", "category": "MARKET", "lat": 10.7945, "lon": 106.7220},
    {"name": "Cửa hàng tiện lợi GS25 Masteri Thảo Điền (Thủ Đức)", "category": "MARKET", "lat": 10.8030, "lon": 106.7415},
    {"name": "Cửa hàng tiện lợi FamilyMart Lê Thánh Tôn (Q1)", "category": "MARKET", "lat": 10.7790, "lon": 106.7040},
    {"name": "Cửa hàng tiện lợi 7-Eleven Saigon Pearl (Bình Thạnh)", "category": "MARKET", "lat": 10.7895, "lon": 106.7185},
    {"name": "Cửa hàng tiện lợi 7-Eleven Sunrise City (Q7)", "category": "MARKET", "lat": 10.7410, "lon": 106.7025},
    {"name": "Chuỗi WinMart+ Nguyễn Thị Thập (Q7)", "category": "MARKET", "lat": 10.7390, "lon": 106.7250},
    {"name": "Chuỗi WinMart+ Hà Huy Giáp (Thạnh Lộc Q12)", "category": "MARKET", "lat": 10.8710, "lon": 106.6850},
    {"name": "Chuỗi Bách Hóa Xanh Quang Trung (Gò Vấp)", "category": "MARKET", "lat": 10.8350, "lon": 106.6680},
    {"name": "Chuỗi Bách Hóa Xanh Nguyễn Văn Quá (Quận 12)", "category": "MARKET", "lat": 10.8410, "lon": 106.6280},
    {"name": "Chuỗi Bách Hóa Xanh Huỳnh Tấn Phát (Q7)", "category": "MARKET", "lat": 10.7330, "lon": 106.7320},

    # ==================== 4. MALLS (Trung tâm thương mại) ====================
    {"name": "Vincom Center Đồng Khởi", "category": "MALL", "lat": 10.7778, "lon": 106.7022},
    {"name": "Landmark 81 Sky & Shopping Center", "category": "MALL", "lat": 10.7950, "lon": 106.7218},
    {"name": "Saigon Centre (Takashimaya)", "category": "MALL", "lat": 10.7735, "lon": 106.7010},
    {"name": "Crescent Mall Phú Mỹ Hưng", "category": "MALL", "lat": 10.7280, "lon": 106.7220},
    {"name": "SC VivoCity Nam Sài Gòn", "category": "MALL", "lat": 10.7315, "lon": 106.7050},
    {"name": "Vạn Hạnh Mall Quận 10", "category": "MALL", "lat": 10.7710, "lon": 106.6710},
    {"name": "Aeon Mall Tân Phú Celadon", "category": "MALL", "lat": 10.8030, "lon": 106.6160},
    {"name": "Aeon Mall Bình Tân", "category": "MALL", "lat": 10.7430, "lon": 106.6110},
    {"name": "GigaMall Phạm Văn Đồng", "category": "MALL", "lat": 10.8275, "lon": 106.7215},
    {"name": "Vincom Mega Mall Thảo Điền", "category": "MALL", "lat": 10.8035, "lon": 106.7430},
    {"name": "Vincom Mega Mall Grand Park", "category": "MALL", "lat": 10.8460, "lon": 106.8410},
    {"name": "Estella Place Thảo Điền", "category": "MALL", "lat": 10.8010, "lon": 106.7455},
    {"name": "Vincom Plaza Phan Văn Trị (Gò Vấp)", "category": "MALL", "lat": 10.8270, "lon": 106.6910},
    {"name": "Vincom Plaza Quang Trung (Gò Vấp)", "category": "MALL", "lat": 10.8310, "lon": 106.6690},
    {"name": "Hùng Vương Plaza", "category": "MALL", "lat": 10.7575, "lon": 106.6615},

    # ==================== 5. PARKS & TRANSIT (Công viên & Giao thông) ====================
    {"name": "Công viên Tao Đàn", "category": "PARK", "lat": 10.7744, "lon": 106.6926},
    {"name": "Công viên 23 Tháng 9", "category": "PARK", "lat": 10.7685, "lon": 106.6935},
    {"name": "Công viên Gia Định (Gò Vấp)", "category": "PARK", "lat": 10.8160, "lon": 106.6770},
    {"name": "Công viên Làng Hoa Gò Vấp", "category": "PARK", "lat": 10.8440, "lon": 106.6570},
    {"name": "Công viên Phần Mềm Quang Trung (QTSC Q12)", "category": "PARK", "lat": 10.8540, "lon": 106.6260},
    {"name": "Công viên Hoàng Văn Thụ", "category": "PARK", "lat": 10.7990, "lon": 106.6600},
    {"name": "Công viên Lê Thị Riêng", "category": "PARK", "lat": 10.7865, "lon": 106.6635},
    {"name": "Công viên ven sông Vinhomes Central Park", "category": "PARK", "lat": 10.7920, "lon": 106.7230},
    {"name": "Công viên Bờ sông Sài Gòn (Thủ Thiêm)", "category": "PARK", "lat": 10.7760, "lon": 106.7110},
    {"name": "Công viên Cầu Ánh Sao - Hồ Bán Nguyệt (Phú Mỹ Hưng Q7)", "category": "PARK", "lat": 10.7240, "lon": 106.7210},
    {"name": "Công viên Thảo Cầm Viên Sài Gòn (Sở Thú Q1)", "category": "PARK", "lat": 10.7875, "lon": 106.7050},
    {"name": "Ga Metro Trung Tâm Bến Thành", "category": "BUS_STATION", "lat": 10.7715, "lon": 106.6980},
    {"name": "Ga Metro Nhà Hát Thành Phố", "category": "BUS_STATION", "lat": 10.7765, "lon": 106.7035},
    {"name": "Ga Metro Ba Son", "category": "BUS_STATION", "lat": 10.7810, "lon": 106.7070},
    {"name": "Ga Metro Văn Thánh", "category": "BUS_STATION", "lat": 10.7950, "lon": 106.7170},
    {"name": "Ga Metro Tân Cảng", "category": "BUS_STATION", "lat": 10.7975, "lon": 106.7235},
    {"name": "Ga Metro Thảo Điền", "category": "BUS_STATION", "lat": 10.8020, "lon": 106.7380},
    {"name": "Ga Metro An Phú", "category": "BUS_STATION", "lat": 10.8035, "lon": 106.7440},
    {"name": "Ga Metro Rạch Chiếc", "category": "BUS_STATION", "lat": 10.8120, "lon": 106.7580},
    {"name": "Ga Metro Phước Long", "category": "BUS_STATION", "lat": 10.8250, "lon": 106.7680},
    {"name": "Ga Metro Bình Thái", "category": "BUS_STATION", "lat": 10.8380, "lon": 106.7720},
    {"name": "Ga Metro Thủ Đức", "category": "BUS_STATION", "lat": 10.8480, "lon": 106.7760},
    {"name": "Ga Metro Khu Công Nghệ Cao", "category": "BUS_STATION", "lat": 10.8580, "lon": 106.7900},
    {"name": "Ga Metro Suối Tiên", "category": "BUS_STATION", "lat": 10.8680, "lon": 106.8020},
    {"name": "Ga Metro Bến Xe Miền Đông Mới", "category": "BUS_STATION", "lat": 10.8760, "lon": 106.8280},
    {"name": "Ga Tàu Thủy Bạch Đằng (Saigon Waterbus Q1)", "category": "BUS_STATION", "lat": 10.7745, "lon": 106.7065},
    {"name": "Ga Tàu Thủy Bình An (Saigon Waterbus Thủ Đức)", "category": "BUS_STATION", "lat": 10.7910, "lon": 106.7280},
    {"name": "Ga Tàu Thủy Thanh Đa (Bình Thạnh)", "category": "BUS_STATION", "lat": 10.8250, "lon": 106.7240},
    {"name": "Ga Tàu Thủy Linh Đông (Thủ Đức)", "category": "BUS_STATION", "lat": 10.8450, "lon": 106.7450},
    {"name": "Ga Sài Gòn (Ga Xe Lửa Hòa Hưng Q3)", "category": "BUS_STATION", "lat": 10.7820, "lon": 106.6780},
    {"name": "Bến xe An Sương (Quận 12)", "category": "BUS_STATION", "lat": 10.8475, "lon": 106.6185},
    {"name": "Bến xe Miền Đông mới", "category": "BUS_STATION", "lat": 10.8750, "lon": 106.8290},
    {"name": "Bến xe Miền Đông cũ (Đinh Bộ Lĩnh, Bình Thạnh)", "category": "BUS_STATION", "lat": 10.8140, "lon": 106.7120},
    {"name": "Bến xe Miền Tây", "category": "BUS_STATION", "lat": 10.7430, "lon": 106.6180},
    {"name": "Sân bay Quốc tế Tân Sơn Nhất", "category": "BUS_STATION", "lat": 10.8185, "lon": 106.6588}
]

def seed_all_pois():
    print(f"🚀 Seeding {len(ALL_POIS)} comprehensive POIs across TP.HCM...")
    print(f"📡 Target DB: postgresql://{DB_USER}:***@{DB_HOST}:{DB_PORT}/{DB_NAME}")
    conn = psycopg2.connect(
        host=DB_HOST,
        port=DB_PORT,
        dbname=DB_NAME,
        user=DB_USER,
        password=DB_PASSWORD,
        cursor_factory=RealDictCursor
    )
    cur = conn.cursor()

    # Clear existing POIs to avoid duplicate records
    cur.execute("DELETE FROM pois;")

    insert_sql = """
        INSERT INTO pois (name, category, location)
        VALUES (%s, %s, ST_SetSRID(ST_MakePoint(%s, %s), 4326));
    """

    count = 0
    for p in ALL_POIS:
        cur.execute(insert_sql, (p["name"], p["category"], p["lon"], p["lat"]))
        count += 1

    conn.commit()

    # Verification summary
    cur.execute("SELECT category, count(*) as c FROM pois GROUP BY category ORDER BY c DESC;")
    rows = cur.fetchall()

    print("=" * 60)
    print(f"✅ Successfully seeded {count} Points of Interest into PostGIS!")
    print("📊 Phân bổ tiện ích:")
    for r in rows:
        print(f"   * {r['category']:<15}: {r['c']} địa điểm")
    print("=" * 60)
    conn.close()

if __name__ == "__main__":
    seed_all_pois()
