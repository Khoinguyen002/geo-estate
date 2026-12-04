import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

import { createRequire } from 'module';
const require = createRequire(path.resolve(__dirname, '../apps/server-core/package.json'));
const sharp = require('sharp');

const BASE_DIR = path.resolve(__dirname, '../test_sample_images');

const DATASET = {
  '01_can_ho_chung_cu': [
    {
      name: '01_facade_mat_tien_toa_nha.jpg',
      url: 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=1000&auto=format&fit=crop&q=80',
      desc: 'Mặt tiền toà nhà chung cư cao cấp (AI nhận FACADE, ưu tiên làm Thumbnail)',
    },
    {
      name: '02_phong_khach_view_thoang.jpg',
      url: 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=1000&auto=format&fit=crop&q=80',
      desc: 'Phòng khách căn hộ hiện đại tràn ngập ánh sáng (AI nhận LIVING_ROOM)',
    },
    {
      name: '03_phong_ngu_master_view_dep.jpg',
      url: 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=1000&auto=format&fit=crop&q=80',
      desc: 'Phòng ngủ master phong cách tối giản (AI nhận BEDROOM)',
    },
    {
      name: '04_phong_bep_tu_bep_chau_rua.jpg',
      url: 'https://images.unsplash.com/photo-1556911220-e15b29be8c8f?w=1000&auto=format&fit=crop&q=80',
      desc: 'Khu vực bếp nấu và tủ bếp tiện nghi (AI nhận KITCHEN)',
    },
    {
      name: '05_phong_tam_wc_voi_sen.jpg',
      url: 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?w=1000&auto=format&fit=crop&q=80',
      desc: 'Phòng tắm vách kính thiết bị cao cấp (AI nhận BATHROOM)',
    },
    {
      name: '06_ban_cong_skyline_ngam_canh.jpg',
      url: 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=1000&auto=format&fit=crop&q=80',
      desc: 'Ban công thoáng đãng ngắm trọn thành phố (AI nhận BALCONY)',
    },
  ],
  '02_nha_pho_do_thi': [
    {
      name: '01_facade_mat_tien_nha_pho.jpg',
      url: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=1000&auto=format&fit=crop&q=80',
      desc: 'Mặt tiền nhà phố hiện đại 3 tầng (AI nhận FACADE, ưu tiên Thumbnail)',
    },
    {
      name: '02_phong_khach_nha_ong.jpg',
      url: 'https://images.unsplash.com/photo-1600565193348-f74bd3c7ccdf?w=1000&auto=format&fit=crop&q=80',
      desc: 'Phòng khách nhà phố sinh hoạt chung (AI nhận LIVING_ROOM)',
    },
    {
      name: '03_phong_ngu_san_go.jpg',
      url: 'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?w=1000&auto=format&fit=crop&q=80',
      desc: 'Phòng ngủ sàn gỗ ấm cúng (AI nhận BEDROOM)',
    },
    {
      name: '04_phong_bep_ban_an.jpg',
      url: 'https://images.unsplash.com/photo-1556909212-d5b604d0c90d?w=1000&auto=format&fit=crop&q=80',
      desc: 'Khu vực bếp ăn gia đình đầm ấm (AI nhận KITCHEN)',
    },
    {
      name: '05_san_thuong_ban_cong.jpg',
      url: 'https://images.unsplash.com/photo-1513694203232-719a280e022f?w=1000&auto=format&fit=crop&q=80',
      desc: 'Sân thượng trồng cây ngắm cảnh (AI nhận BALCONY)',
    },
  ],
  '03_biet_thu_villa': [
    {
      name: '01_facade_biet_thu_san_vuon.jpg',
      url: 'https://images.unsplash.com/photo-1613977257363-707ba9348227?w=1000&auto=format&fit=crop&q=80',
      desc: 'Biệt thự đơn lập sân vườn hồ bơi (AI nhận FACADE, Thumbnail)',
    },
    {
      name: '02_phong_khach_sieu_sang.jpg',
      url: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=1000&auto=format&fit=crop&q=80',
      desc: 'Phòng khách thông tầng nội thất xa xỉ (AI nhận LIVING_ROOM)',
    },
    {
      name: '03_phong_ngu_tong_thong.jpg',
      url: 'https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?w=1000&auto=format&fit=crop&q=80',
      desc: 'Phòng ngủ tổng thống view sân vườn (AI nhận BEDROOM)',
    },
    {
      name: '04_ho_boi_san_vuon_bbq.jpg',
      url: 'https://images.unsplash.com/photo-1600585152220-90363fe7e115?w=1000&auto=format&fit=crop&q=80',
      desc: 'Khu vực hồ bơi ngoài trời & tiệc BBQ (AI nhận BALCONY / OTHER)',
    },
    {
      name: '05_khong_gian_bep_villa.jpg',
      url: 'https://images.unsplash.com/photo-1600585154526-990dced4db0d?w=1000&auto=format&fit=crop&q=80',
      desc: 'Không gian bếp đảo phong cách Âu (AI nhận KITCHEN)',
    },
  ],
  '04_dat_nen_du_an': [
    {
      name: '01_facade_lo_dat_mat_tien_duong.jpg',
      url: 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?w=1000&auto=format&fit=crop&q=80',
      desc: 'Lô đất nền vuông vức, hạ tầng đồng bộ (AI nhận FACADE)',
    },
    {
      name: '02_khu_dan_cu_ha_tang_dong_bo.jpg',
      url: 'https://images.unsplash.com/photo-1628744448840-55bdb2497bd4?w=1000&auto=format&fit=crop&q=80',
      desc: 'Khu dân cư phân lô, đường quy hoạch đồng bộ (AI nhận OTHER / FACADE)',
    },
    {
      name: '03_van_phong_mat_bang_shophouse.jpg',
      url: 'https://images.unsplash.com/photo-1497366216548-37526070297c?w=1000&auto=format&fit=crop&q=80',
      desc: 'Mặt bằng thương mại / văn phòng hiện đại (AI nhận FACADE / OTHER)',
    },
  ],
  '05_vi_pham_va_canh_bao': [
    {
      name: '03_vi_pham_xe_may_duong_pho.jpg',
      url: 'https://images.unsplash.com/photo-1558981806-ec527fa84c39?w=800&auto=format&fit=crop&q=80',
      desc: 'Ảnh xe máy phân khối lớn ngoài phố (Vi phạm: Không phải BĐS thực tế)',
    },
    {
      name: '04_vi_pham_do_an_tra_sua.jpg',
      url: 'https://images.unsplash.com/photo-1551024709-8f23befc6f87?w=800&auto=format&fit=crop&q=80',
      desc: 'Ảnh đồ tráng miệng, trà sữa (Vi phạm: Đồ ăn uống)',
    },
    {
      name: '05_vi_pham_thu_cung_cho_meo.jpg',
      url: 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=800&auto=format&fit=crop&q=80',
      desc: 'Ảnh thú cưng mèo cưng (Vi phạm: Động vật)',
    },
    {
      name: '06_vi_pham_screenshot_dien_thoai.jpg',
      url: 'https://images.unsplash.com/photo-1512941937669-90a1b58e7e9c?w=800&auto=format&fit=crop&q=80',
      desc: 'Ảnh chụp màn hình điện thoại / thiết bị (Vi phạm: Rác công nghệ)',
    },
  ],
};

async function downloadImage(url) {
  const resp = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0' },
  });
  if (!resp.ok) throw new Error(`HTTP ${resp.status} fetching ${url}`);
  const arrayBuf = await resp.arrayBuffer();
  return Buffer.from(arrayBuf);
}

async function createBlurredImages(sourceBuf, targetDir) {
  // 1. Mờ nhẹ (blur radius 6, Laplacian ~60-80)
  const blurLight = await sharp(sourceBuf).blur(6).toBuffer();
  fs.writeFileSync(path.join(targetDir, '01_canh_bao_anh_mo_nhe.jpg'), blurLight);

  // 2. Cực mờ nhòe do rung tay (blur radius 15, Laplacian ~15-25)
  const blurHeavy = await sharp(sourceBuf).blur(15).toBuffer();
  fs.writeFileSync(path.join(targetDir, '02_canh_bao_anh_cuc_mo_rung_tay.jpg'), blurHeavy);
}

async function createBannerImages(targetDir) {
  // Banner vay vốn tài chính
  const adSvg = Buffer.from(`
    <svg width="800" height="600" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#FF3B30" />
          <stop offset="100%" stop-color="#FF9500" />
        </linearGradient>
      </defs>
      <rect width="800" height="600" fill="url(#bg)" />
      <rect x="30" y="30" width="740" height="540" fill="none" stroke="#FFFFFF" stroke-width="4" stroke-dasharray="10,5"/>
      <text x="400" y="160" font-family="Arial, sans-serif" font-weight="900" font-size="52" fill="#FFFFFF" text-anchor="middle">SIÊU KHUYẾN MÃI 0%</text>
      <text x="400" y="260" font-family="Arial, sans-serif" font-weight="bold" font-size="36" fill="#FFEB3B" text-anchor="middle">VAY VỐN MUA NHÀ GIẢI NGÂN 2H</text>
      <text x="400" y="360" font-family="Arial, sans-serif" font-weight="bold" font-size="30" fill="#FFFFFF" text-anchor="middle">TẶNG NGAY 100 TRIỆU TIỀN MẶT</text>
      <rect x="150" y="430" width="500" height="70" rx="35" fill="#FFFFFF" />
      <text x="400" y="475" font-family="Arial, sans-serif" font-weight="900" font-size="28" fill="#FF3B30" text-anchor="middle">HOTLINE: 0909.999.888</text>
    </svg>
  `);
  const adBuf = await sharp(adSvg).jpeg({ quality: 90 }).toBuffer();
  fs.writeFileSync(path.join(targetDir, '07_vi_pham_banner_vay_lai_suat_0.jpg'), adBuf);

  // Banner tuyển dụng thương hiệu
  const hireSvg = Buffer.from(`
    <svg width="800" height="600" xmlns="http://www.w3.org/2000/svg">
      <rect width="800" height="600" fill="#1C1C1E" />
      <rect x="40" y="40" width="720" height="520" fill="none" stroke="#007AFF" stroke-width="6"/>
      <text x="400" y="150" font-family="Arial, sans-serif" font-weight="900" font-size="44" fill="#007AFF" text-anchor="middle">BẤT ĐỘNG SẢN VIP CORP</text>
      <text x="400" y="250" font-family="Arial, sans-serif" font-weight="bold" font-size="38" fill="#FFFFFF" text-anchor="middle">TUYỂN DỤNG 500 CHIẾN BINH SALE</text>
      <text x="400" y="340" font-family="Arial, sans-serif" font-weight="bold" font-size="28" fill="#30D158" text-anchor="middle">HOA HỒNG 100 TRIỆU / GIAO DỊCH</text>
      <text x="400" y="440" font-family="Arial, sans-serif" font-size="24" fill="#8E8E93" text-anchor="middle">Không yêu cầu kinh nghiệm • Đào tạo A-Z</text>
      <text x="400" y="500" font-family="Arial, sans-serif" font-weight="bold" font-size="26" fill="#FF9500" text-anchor="middle">ZALO TUYỂN DỤNG: 0988.777.666</text>
    </svg>
  `);
  const hireBuf = await sharp(hireSvg).jpeg({ quality: 90 }).toBuffer();
  fs.writeFileSync(path.join(targetDir, '08_vi_pham_banner_tuyen_dung.jpg'), hireBuf);
}

async function main() {
  console.log('🚀 Bắt đầu tải và tổ chức thư viện ảnh test AI Studio...');
  fs.mkdirSync(BASE_DIR, { recursive: true });

  let sampleLivingRoomBuffer = null;

  for (const [folderName, items] of Object.entries(DATASET)) {
    const folderPath = path.join(BASE_DIR, folderName);
    fs.mkdirSync(folderPath, { recursive: true });
    console.log(`\n📂 [${folderName}] (${items.length} ảnh)`);

    for (const item of items) {
      const filePath = path.join(folderPath, item.name);
      try {
        process.stdout.write(`  ⬇️  Tải: ${item.name} ... `);
        const buf = await downloadImage(item.url);
        fs.writeFileSync(filePath, buf);
        console.log(`✓ (${Math.round(buf.length / 1024)} KB)`);

        if (!sampleLivingRoomBuffer && folderName === '01_can_ho_chung_cu' && item.name.includes('phong_khach')) {
          sampleLivingRoomBuffer = buf;
        }
      } catch (err) {
        console.log(`❌ Lỗi: ${err.message}`);
      }
    }
  }

  // Generate blurry and banner images in 05_vi_pham_va_canh_bao
  const warnDir = path.join(BASE_DIR, '05_vi_pham_va_canh_bao');
  console.log(`\n🛠️ Đang sinh ảnh mờ nét & banner quảng cáo vi phạm vào [05_vi_pham_va_canh_bao]...`);
  if (sampleLivingRoomBuffer) {
    await createBlurredImages(sampleLivingRoomBuffer, warnDir);
    console.log('  ✓ Đã sinh 01_canh_bao_anh_mo_nhe.jpg');
    console.log('  ✓ Đã sinh 02_canh_bao_anh_cuc_mo_rung_tay.jpg');
  }
  await createBannerImages(warnDir);
  console.log('  ✓ Đã sinh 07_vi_pham_banner_vay_lai_suat_0.jpg');
  console.log('  ✓ Đã sinh 08_vi_pham_banner_tuyen_dung.jpg');

  console.log('\n🎉 Hoàn tất chuẩn bị 27 ảnh test cho AI Studio!');
}

main().catch(console.error);
