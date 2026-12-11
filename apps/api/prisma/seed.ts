import * as fs from 'fs';
import * as path from 'path';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';

// Auto-load apps/api/.env (or root .env) when running `ts-node prisma/seed.ts` directly
if (!process.env.DATABASE_URL) {
  for (const envPath of [
    path.resolve(__dirname, '..', '.env'),
    path.resolve(__dirname, '..', '..', '..', '.env'),
  ]) {
    if (fs.existsSync(envPath)) {
      const content = fs.readFileSync(envPath, 'utf8');
      for (const line of content.split(/\r?\n/)) {
        const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
        if (match && !process.env[match[1]]) {
          process.env[match[1]] = match[2].replace(/^["']|["']$/g, '');
        }
      }
      break;
    }
  }
}

import {
  ActivityStatus,
  ActorType,
  AdminUnitLevel,
  AnalyticsEventType,
  DemandHorizon,
  DemandStatus,
  LeadTier,
  PrismaClient,
  PropertyStatus,
  PropertyType,
  PublishStatus,
  TransactionType,
  UserRole,
} from '@prisma/client';

const prisma = new PrismaClient();

function encryptChannelConfig(payload: Record<string, unknown>): string {
  const rawKey =
    process.env.CHANNEL_ENCRYPTION_KEY ||
    '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
  const key = Buffer.from(rawKey.slice(0, 64), 'hex');
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([
    cipher.update(JSON.stringify(payload), 'utf8'),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

// Khung 34 Tỉnh/Thành phố Việt Nam (Mặc định kích hoạt TP. Cần Thơ — Phase 1)
const PROVINCES_34: Array<{ code: string; name: string; slug: string; isActive: boolean }> = [
  { code: '92', name: 'TP. Cần Thơ', slug: 'can-tho', isActive: true },
  { code: '01', name: 'TP. Hà Nội', slug: 'ha-noi', isActive: false },
  { code: '79', name: 'TP. Hồ Chí Minh', slug: 'ho-chi-minh', isActive: false },
  { code: '31', name: 'TP. Hải Phòng', slug: 'hai-phong', isActive: false },
  { code: '48', name: 'TP. Đà Nẵng', slug: 'da-nang', isActive: false },
  { code: '46', name: 'TP. Huế', slug: 'hue', isActive: false },
  { code: '04', name: 'Tỉnh Cao Bằng', slug: 'cao-bang', isActive: false },
  { code: '08', name: 'Tỉnh Tuyên Quang', slug: 'tuyen-quang', isActive: false },
  { code: '10', name: 'Tỉnh Lào Cai', slug: 'lao-cai', isActive: false },
  { code: '11', name: 'Tỉnh Điện Biên', slug: 'dien-bien', isActive: false },
  { code: '12', name: 'Tỉnh Lai Châu', slug: 'lai-chau', isActive: false },
  { code: '14', name: 'Tỉnh Sơn La', slug: 'son-la', isActive: false },
  { code: '19', name: 'Tỉnh Thái Nguyên', slug: 'thai-nguyen', isActive: false },
  { code: '20', name: 'Tỉnh Lạng Sơn', slug: 'lang-son', isActive: false },
  { code: '22', name: 'Tỉnh Quảng Ninh', slug: 'quang-ninh', isActive: false },
  { code: '25', name: 'Tỉnh Phú Thọ', slug: 'phu-tho', isActive: false },
  { code: '27', name: 'Tỉnh Bắc Ninh', slug: 'bac-ninh', isActive: false },
  { code: '33', name: 'Tỉnh Hưng Yên', slug: 'hung-yen', isActive: false },
  { code: '37', name: 'Tỉnh Ninh Bình', slug: 'ninh-binh', isActive: false },
  { code: '38', name: 'Tỉnh Thanh Hóa', slug: 'thanh-hoa', isActive: false },
  { code: '40', name: 'Tỉnh Nghệ An', slug: 'nghe-an', isActive: false },
  { code: '42', name: 'Tỉnh Hà Tĩnh', slug: 'ha-tinh', isActive: false },
  { code: '45', name: 'Tỉnh Quảng Trị', slug: 'quang-tri', isActive: false },
  { code: '51', name: 'Tỉnh Quảng Ngãi', slug: 'quang-ngai', isActive: false },
  { code: '56', name: 'Tỉnh Khánh Hòa', slug: 'khanh-hoa', isActive: false },
  { code: '64', name: 'Tỉnh Gia Lai', slug: 'gia-lai', isActive: false },
  { code: '66', name: 'Tỉnh Đắk Lắk', slug: 'dak-lak', isActive: false },
  { code: '68', name: 'Tỉnh Lâm Đồng', slug: 'lam-dong', isActive: false },
  { code: '72', name: 'Tỉnh Tây Ninh', slug: 'tay-ninh', isActive: false },
  { code: '75', name: 'Tỉnh Đồng Nai', slug: 'dong-nai', isActive: false },
  { code: '86', name: 'Tỉnh Vĩnh Long', slug: 'vinh-long', isActive: false },
  { code: '87', name: 'Tỉnh Đồng Tháp', slug: 'dong-thap', isActive: false },
  { code: '89', name: 'Tỉnh An Giang', slug: 'an-giang', isActive: false },
  { code: '96', name: 'Tỉnh Cà Mau', slug: 'ca-mau', isActive: false },
];

// Phường/Xã trọng điểm TP. Cần Thơ (Ninh Kiều, Cái Răng, Bình Thủy, Ô Môn, Thốt Nốt và vùng ven)
const CAN_THO_WARDS: Array<{ code: string; name: string; slug: string }> = [
  { code: '92-NK-01', name: 'Phường Ninh Kiều', slug: 'ninh-kieu' },
  { code: '92-NK-02', name: 'Phường Tân An', slug: 'tan-an' },
  { code: '92-NK-03', name: 'Phường Cái Khế', slug: 'cai-khe' },
  { code: '92-NK-04', name: 'Phường An Bình', slug: 'an-binh' },
  { code: '92-CR-01', name: 'Phường Cái Răng', slug: 'cai-rang' },
  { code: '92-CR-02', name: 'Phường Hưng Phú', slug: 'hung-phu' },
  { code: '92-BT-01', name: 'Phường Bình Thủy', slug: 'binh-thuy' },
  { code: '92-BT-02', name: 'Phường Long Tuyền', slug: 'long-tuyen' },
  { code: '92-BT-03', name: 'Phường Thới An Đông', slug: 'thoi-an-dong' },
  { code: '92-OM-01', name: 'Phường Ô Môn', slug: 'o-mon' },
  { code: '92-OM-02', name: 'Phường Phước Thới', slug: 'phuoc-thoi' },
  { code: '92-TN-01', name: 'Phường Thốt Nốt', slug: 'thot-not' },
  { code: '92-TN-02', name: 'Phường Thuận Hưng', slug: 'thuan-hung' },
  { code: '92-PD-01', name: 'Xã Phong Điền', slug: 'phong-dien' },
];

const SAMPLE_IMAGES = {
  townhouse1: [
    'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?auto=format&fit=crop&w=1200&q=80',
  ],
  townhouse2: [
    'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1600585154526-990dced4db0d?auto=format&fit=crop&w=1200&q=80',
  ],
  villa: [
    'https://images.unsplash.com/photo-1613977257363-707ba9348227?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1200&q=80',
  ],
  land: [
    'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=1200&q=80',
  ],
  apartment: [
    'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1200&q=80',
  ],
  shophouse: [
    'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1582407947304-fd86f028f716?auto=format&fit=crop&w=1200&q=80',
  ],
};

async function main() {
  console.log('🚀 Bắt đầu nạp dữ liệu Seed PropFlow VN (TP. Cần Thơ + Khung 34 Tỉnh/Thành)...');

  // 1. Admin Units (34 Provinces + Can Tho Wards)
  for (const prov of PROVINCES_34) {
    await prisma.adminUnit.upsert({
      where: { code: prov.code },
      update: { name: prov.name, slug: prov.slug, isActive: prov.isActive },
      create: {
        code: prov.code,
        parentCode: null,
        name: prov.name,
        slug: prov.slug,
        level: AdminUnitLevel.PROVINCE,
        isActive: prov.isActive,
      },
    });
  }

  for (const ward of CAN_THO_WARDS) {
    await prisma.adminUnit.upsert({
      where: { code: ward.code },
      update: { name: ward.name, slug: ward.slug, isActive: true, parentCode: '92' },
      create: {
        code: ward.code,
        parentCode: '92',
        name: ward.name,
        slug: ward.slug,
        level: AdminUnitLevel.WARD,
        isActive: true,
      },
    });
  }

  // 2. Users (SUPER_ADMIN, MANAGER, AGENT)
  const adminHash = await bcrypt.hash('PropFlow@2026', 10);
  const superAdmin = await prisma.user.upsert({
    where: { email: 'admin@propflow.vn' },
    update: {},
    create: {
      email: 'admin@propflow.vn',
      passwordHash: adminHash,
      fullName: 'Nguyễn Minh Quân (Super Admin)',
      phone: '0939100200',
      role: UserRole.SUPER_ADMIN,
      provinceScope: ['92', 'ALL'],
    },
  });

  const manager = await prisma.user.upsert({
    where: { email: 'manager.cantho@propflow.vn' },
    update: {},
    create: {
      email: 'manager.cantho@propflow.vn',
      passwordHash: adminHash,
      fullName: 'Trần Thị Bích Ngọc (Trưởng vùng Cần Thơ)',
      phone: '0939200300',
      role: UserRole.MANAGER,
      provinceScope: ['92'],
    },
  });

  const agent = await prisma.user.upsert({
    where: { email: 'sale.cantho@propflow.vn' },
    update: {},
    create: {
      email: 'sale.cantho@propflow.vn',
      passwordHash: adminHash,
      fullName: 'Lê Hoàng Phúc (Chuyên viên BĐS Cần Thơ)',
      phone: '0907888999',
      role: UserRole.AGENT,
      provinceScope: ['92'],
    },
  });

  // 3. Distribution Channels (AES-256-GCM Encrypted Config)
  const channels = [
    {
      code: 'WEBSITE',
      name: 'Website SEO PropFlow VN',
      config: { mode: 'native', autoSitemap: true },
    },
    {
      code: 'FACEBOOK_PAGE',
      name: 'Facebook Page BĐS Cần Thơ',
      config: { mode: 'dry_run_or_graph_api', pageId: 'cantho-propflow-official' },
    },
    {
      code: 'ZALO_OA',
      name: 'Zalo OA PropFlow Cần Thơ',
      config: { mode: 'dry_run_or_oa_api', oaId: 'zalo-oa-propflow-ct' },
    },
    {
      code: 'PORTAL_BDS',
      name: 'Cổng tin BĐS Đối tác',
      config: { mode: 'dry_run_or_partner_api', partnerEndpoint: 'https://partner.bds.vn/api' },
    },
  ];

  for (const ch of channels) {
    await prisma.distributionChannel.upsert({
      where: { code: ch.code },
      update: { name: ch.name, isActive: true },
      create: {
        code: ch.code,
        name: ch.name,
        authConfigEncrypted: encryptChannelConfig(ch.config),
        isActive: true,
      },
    });
  }

  // 4. 15 Properties in TP. Cần Thơ
  const propertySeeds = [
    {
      code: 'CT00101',
      title: 'Bán nhà phố 1 trệt 2 lầu KDC Hồng Phát Ninh Kiều lộ 15m',
      slug: 'ban-nha-pho-1-tret-2-lau-kdc-hong-phat-ninh-kieu-ct00101',
      description:
        'Nhà phố hiện đại trục chính KDC Hồng Phát, cách Đại học Y Dược Cần Thơ 500m, Bệnh viện Phương Châu 3 phút. Thiết kế 1 trệt 2 lầu, 4 phòng ngủ, 4 WC, gara ô tô, nội thất gỗ An Cường cao cấp, sổ hồng hoàn công đầy đủ, hỗ trợ vay ngân hàng 70%.',
      transactionType: TransactionType.SALE,
      propertyType: PropertyType.TOWNHOUSE,
      priceVnd: 5_450_000_000n,
      areaM2: 90,
      bedrooms: 4,
      bathrooms: 4,
      floors: 3,
      direction: 'Đông Nam',
      roadWidthM: 15,
      addressDetail: 'Đường số 4, KDC Hồng Phát, Phường Ninh Kiều, TP. Cần Thơ',
      legalStatus: 'Sổ hồng riêng hoàn công',
      status: PropertyStatus.AVAILABLE,
      wardCode: '92-NK-01',
      latitude: 10.0299,
      longitude: 105.7568,
      images: SAMPLE_IMAGES.townhouse1,
      assignedAgentId: agent.id,
    },
    {
      code: 'CT00102',
      title: 'Bán nhà phố trục chính KDC Nam Long Cái Răng gần hồ cảnh quan',
      slug: 'ban-nha-pho-truc-chinh-kdc-nam-long-cai-rang-ct00102',
      description:
        'Nhà phố KDC Nam Long 2 giai đoạn mới, trục đường rộng 19m có vỉa hè cây xanh, cách cầu Quang Trung 5 phút di chuyển sang trung tâm Ninh Kiều. Diện tích 5x20m vuông vức, pháp lý sổ hồng hoàn công, thích hợp an cư hoặc mở văn phòng.',
      transactionType: TransactionType.SALE,
      propertyType: PropertyType.TOWNHOUSE,
      priceVnd: 4_850_000_000n,
      areaM2: 100,
      bedrooms: 4,
      bathrooms: 3,
      floors: 3,
      direction: 'Tây Bắc',
      roadWidthM: 19,
      addressDetail: 'Trục Trần Hoàng Na nối dài, KDC Nam Long, Phường Hưng Phú, TP. Cần Thơ',
      legalStatus: 'Sổ hồng riêng hoàn công',
      status: PropertyStatus.AVAILABLE,
      wardCode: '92-CR-02',
      latitude: 10.0085,
      longitude: 105.7921,
      images: SAMPLE_IMAGES.townhouse2,
      assignedAgentId: agent.id,
    },
    {
      code: 'CT00103',
      title: 'Bán đất nền mặt tiền KĐT Stella Mega City Bình Thủy sổ đỏ trao tay',
      slug: 'ban-dat-nen-kdt-stella-mega-city-binh-thuy-ct00103',
      description:
        'Nền đẹp không vướng cống trụ tại đại đô thị Stella Mega City Bình Thủy, cách sân bay Quốc tế Cần Thơ chỉ 3 phút. Hạ tầng điện âm nước máy, công viên ánh sáng, UBND quận kế bên. Giá tốt nhất phân khu Ruby.',
      transactionType: TransactionType.SALE,
      propertyType: PropertyType.LAND,
      priceVnd: 2_650_000_000n,
      areaM2: 100,
      bedrooms: null,
      bathrooms: null,
      floors: null,
      direction: 'Đông Bắc',
      roadWidthM: 14,
      addressDetail: 'Đường Đặng Văn Dầy, Stella Mega City, Phường Bình Thủy, TP. Cần Thơ',
      legalStatus: 'Sổ đỏ thổ cư 100%',
      status: PropertyStatus.AVAILABLE,
      wardCode: '92-BT-01',
      latitude: 10.0725,
      longitude: 105.7364,
      images: SAMPLE_IMAGES.land,
      assignedAgentId: agent.id,
    },
    {
      code: 'CT00104',
      title: 'Bán biệt thự sân vườn ven sông Cồn Khương Cái Khế Cần Thơ',
      slug: 'ban-biet-thu-san-vuon-ven-song-con-khuong-cai-khe-ct00104',
      description:
        'Biệt thự đơn lập đẳng cấp tại khu resort Cồn Khương, khuôn viên 320m² có hồ bơi riêng, sân vườn nhiệt đới và bến du thuyền gần kề. Không gian yên tĩnh tuyệt đối giữa trung tâm Cần Thơ, nội thất nhập khẩu châu Âu.',
      transactionType: TransactionType.SALE,
      propertyType: PropertyType.VILLA,
      priceVnd: 16_800_000_000n,
      areaM2: 320,
      bedrooms: 5,
      bathrooms: 6,
      floors: 3,
      direction: 'Đông Nam',
      roadWidthM: 12,
      addressDetail: 'Khu Biệt thự Cồn Khương, Phường Cái Khế, TP. Cần Thơ',
      legalStatus: 'Sổ hồng riêng hoàn công',
      status: PropertyStatus.AVAILABLE,
      wardCode: '92-NK-03',
      latitude: 10.0561,
      longitude: 105.7862,
      images: SAMPLE_IMAGES.villa,
      assignedAgentId: manager.id,
    },
    {
      code: 'CT00105',
      title: 'Bán Shophouse thương mại mặt tiền Võ Nguyên Giáp Cái Răng',
      slug: 'ban-shophouse-mat-tien-vo-nguyen-giap-cai-rang-ct00105',
      description:
        'Shophouse 1 trệt 3 lầu mặt tiền đại lộ Võ Nguyên Giáp lộ giới 80m, lưu lượng xe lớn kết nối cảng Cái Cui và cầu Cần Thơ. Đang có hợp đồng thuê showroom 32 triệu/tháng, dòng tiền ổn định ngay khi nhận nhà.',
      transactionType: TransactionType.SALE,
      propertyType: PropertyType.SHOPHOUSE,
      priceVnd: 9_200_000_000n,
      areaM2: 125,
      bedrooms: 4,
      bathrooms: 5,
      floors: 4,
      direction: 'Nam',
      roadWidthM: 40,
      addressDetail: 'Đại lộ Võ Nguyên Giáp, KDC 586, Phường Cái Răng, TP. Cần Thơ',
      legalStatus: 'Sổ hồng riêng hoàn công',
      status: PropertyStatus.AVAILABLE,
      wardCode: '92-CR-01',
      latitude: 10.0012,
      longitude: 105.8054,
      images: SAMPLE_IMAGES.shophouse,
      assignedAgentId: manager.id,
    },
    {
      code: 'CT00106',
      title: 'Bán căn hộ 2PN view sông Hậu Cara River Park Hưng Phú',
      slug: 'ban-can-ho-2pn-view-song-hau-cara-river-park-hung-phu-ct00106',
      description:
        'Căn hộ cao cấp tầng 14 view trực diện sông Hậu và cầu Cần Thơ, 2 phòng ngủ 2 WC diện tích 74m², bàn giao hoàn thiện cơ bản cao cấp, hồ bơi vô cực và công viên nội khu chuẩn 5 sao.',
      transactionType: TransactionType.SALE,
      propertyType: PropertyType.APARTMENT,
      priceVnd: 2_950_000_000n,
      areaM2: 74,
      bedrooms: 2,
      bathrooms: 2,
      floors: 14,
      direction: 'Đông',
      roadWidthM: 20,
      addressDetail: 'KDC Hưng Phú 1, Phường Hưng Phú, TP. Cần Thơ',
      legalStatus: 'Hợp đồng mua bán chủ đầu tư',
      status: PropertyStatus.AVAILABLE,
      wardCode: '92-CR-02',
      latitude: 10.0156,
      longitude: 105.7965,
      images: SAMPLE_IMAGES.apartment,
      assignedAgentId: agent.id,
    },
    {
      code: 'CT00107',
      title: 'Cho thuê mặt bằng kinh doanh góc 2 mặt tiền đường 30/4 Tân An',
      slug: 'cho-thue-mat-bang-2-mat-tien-duong-30-4-tan-an-ct00107',
      description:
        'Mặt bằng vàng ngay trục tài chính - thương mại đường 30/4, ngang 8m dài 22m, vỉa hè rộng đậu ô tô thoải mái. Phù hợp mở ngân hàng, phòng khám nha khoa, flagship store hoặc chuỗi F&B.',
      transactionType: TransactionType.RENT,
      propertyType: PropertyType.COMMERCIAL,
      priceVnd: 45_000_000n,
      areaM2: 176,
      bedrooms: null,
      bathrooms: 2,
      floors: 2,
      direction: 'Tây Nam',
      roadWidthM: 30,
      addressDetail: 'Đường 30/4, Phường Tân An, TP. Cần Thơ',
      legalStatus: 'Sổ hồng riêng hoàn công',
      status: PropertyStatus.AVAILABLE,
      wardCode: '92-NK-02',
      latitude: 10.0326,
      longitude: 105.7782,
      images: SAMPLE_IMAGES.shophouse,
      assignedAgentId: agent.id,
    },
    {
      code: 'CT00108',
      title: 'Bán đất nền KDC An Bình Ninh Kiều gần chợ nổi Cái Răng',
      slug: 'ban-dat-nen-kdc-an-binh-ninh-kieu-ct00108',
      description:
        'Nền đất thổ cư 100% tại KDC An Bình, cách Bệnh viện Nhi Đồng và ĐH FPT Cần Thơ 5 phút. Khu dân cư đông đúc, xây dựng tự do, lộ nhựa 12m ô tô quay đầu.',
      transactionType: TransactionType.SALE,
      propertyType: PropertyType.LAND,
      priceVnd: 3_150_000_000n,
      areaM2: 95,
      bedrooms: null,
      bathrooms: null,
      floors: null,
      direction: 'Đông Nam',
      roadWidthM: 12,
      addressDetail: 'Đường Nguyễn Văn Cừ nối dài, Phường An Bình, TP. Cần Thơ',
      legalStatus: 'Sổ đỏ thổ cư 100%',
      status: PropertyStatus.AVAILABLE,
      wardCode: '92-NK-04',
      latitude: 10.0144,
      longitude: 105.7418,
      images: SAMPLE_IMAGES.land,
      assignedAgentId: agent.id,
    },
    {
      code: 'CT00109',
      title: 'Bán nhà phố liền kề trung tâm hành chính Ô Môn lộ 15m',
      slug: 'ban-nha-pho-trung-tam-o-mon-ct00109',
      description:
        'Nhà phố mới xây 1 trệt 1 lầu ngay khu trung tâm thương mại Ô Môn, gần Quốc lộ 91 và khu công nghiệp Trà Nóc mở rộng. Phù hợp gia đình trẻ và chuyên gia khu công nghiệp.',
      transactionType: TransactionType.SALE,
      propertyType: PropertyType.TOWNHOUSE,
      priceVnd: 2_380_000_000n,
      areaM2: 85,
      bedrooms: 3,
      bathrooms: 2,
      floors: 2,
      direction: 'Bắc',
      roadWidthM: 15,
      addressDetail: 'Đường Trần Hưng Đạo, Phường Ô Môn, TP. Cần Thơ',
      legalStatus: 'Sổ hồng riêng hoàn công',
      status: PropertyStatus.AVAILABLE,
      wardCode: '92-OM-01',
      latitude: 10.1142,
      longitude: 105.6224,
      images: SAMPLE_IMAGES.townhouse1,
      assignedAgentId: agent.id,
    },
    {
      code: 'CT00110',
      title: 'Bán đất nền KDC thương mại Thốt Nốt gần cầu Vàm Cống',
      slug: 'ban-dat-nen-kdc-thuong-mai-thot-not-ct00110',
      description:
        'Lô đất góc 2 mặt tiền cực đẹp tại KDC Thốt Nốt, hưởng lợi lớn từ cao tốc Lộ Tẻ - Rạch Sỏi và tuyến logistics nông sản ĐBSCL. Sổ đỏ sang tên công chứng trong ngày.',
      transactionType: TransactionType.SALE,
      propertyType: PropertyType.LAND,
      priceVnd: 1_850_000_000n,
      areaM2: 110,
      bedrooms: null,
      bathrooms: null,
      floors: null,
      direction: 'Đông',
      roadWidthM: 14,
      addressDetail: 'Quốc lộ 91, Phường Thốt Nốt, TP. Cần Thơ',
      legalStatus: 'Sổ đỏ thổ cư 100%',
      status: PropertyStatus.AVAILABLE,
      wardCode: '92-TN-01',
      latitude: 10.2688,
      longitude: 105.5349,
      images: SAMPLE_IMAGES.land,
      assignedAgentId: agent.id,
    },
    {
      code: 'CT00111',
      title: 'Cho thuê nhà phố full nội thất KDC 91B Ninh Kiều',
      slug: 'cho-thue-nha-pho-full-noi-that-kdc-91b-ninh-kieu-ct00111',
      description:
        'Nhà phố 1 trệt 2 lầu trang bị đầy đủ máy lạnh, tủ bếp, sofa, 3 phòng ngủ rộng rãi. Hẻm ô tô thông thoáng ngay KDC 91B, ưu tiên gia đình hoặc văn phòng công ty công nghệ thuê dài hạn.',
      transactionType: TransactionType.RENT,
      propertyType: PropertyType.TOWNHOUSE,
      priceVnd: 18_000_000n,
      areaM2: 80,
      bedrooms: 3,
      bathrooms: 3,
      floors: 3,
      direction: 'Nam',
      roadWidthM: 10,
      addressDetail: 'KDC 91B, Phường Ninh Kiều, TP. Cần Thơ',
      legalStatus: 'Sổ hồng riêng hoàn công',
      status: PropertyStatus.AVAILABLE,
      wardCode: '92-NK-01',
      latitude: 10.0241,
      longitude: 105.7615,
      images: SAMPLE_IMAGES.townhouse2,
      assignedAgentId: agent.id,
    },
    {
      code: 'CT00112',
      title: 'Bán nhà phố KDC Long Tuyền Bình Thủy gần làng du lịch Mỹ Khánh',
      slug: 'ban-nha-pho-kdc-long-tuyen-binh-thuy-ct00112',
      description:
        'Nhà vườn kết hợp ở rộng rãi 140m² tại Phường Long Tuyền, không khí mát mẻ gần sông Bình Thủy, cách trung tâm Ninh Kiều 15 phút xe máy. Đã có khách đặt cọc thiện chí.',
      transactionType: TransactionType.SALE,
      propertyType: PropertyType.TOWNHOUSE,
      priceVnd: 3_400_000_000n,
      areaM2: 140,
      bedrooms: 3,
      bathrooms: 3,
      floors: 2,
      direction: 'Đông Nam',
      roadWidthM: 8,
      addressDetail: 'Đường Nguyễn Văn Linh nối dài, Phường Long Tuyền, TP. Cần Thơ',
      legalStatus: 'Sổ hồng riêng hoàn công',
      status: PropertyStatus.RESERVED_DEPOSIT,
      wardCode: '92-BT-02',
      latitude: 10.0588,
      longitude: 105.7209,
      images: SAMPLE_IMAGES.townhouse1,
      assignedAgentId: agent.id,
    },
    {
      code: 'CT00113',
      title: 'Bán nhà phố mặt tiền đường Mậu Thân Ninh Kiều đã hoàn công',
      slug: 'ban-nha-pho-mat-tien-mau-than-ninh-kieu-ct00113',
      description:
        'Nhà phố trung tâm đường Mậu Thân, kết nối trực tiếp Lotte Mart và Vincom Xuân Khánh. Căn này đã hoàn tất công chứng sang tên — giữ lại trang tham khảo giá thị trường Ninh Kiều kèm đề xuất các căn tương đương.',
      transactionType: TransactionType.SALE,
      propertyType: PropertyType.TOWNHOUSE,
      priceVnd: 5_200_000_000n,
      areaM2: 88,
      bedrooms: 4,
      bathrooms: 4,
      floors: 3,
      direction: 'Tây Nam',
      roadWidthM: 20,
      addressDetail: 'Đường Mậu Thân, Phường Ninh Kiều, TP. Cần Thơ',
      legalStatus: 'Sổ hồng riêng hoàn công',
      status: PropertyStatus.SOLD_LEASED,
      wardCode: '92-NK-01',
      latitude: 10.0385,
      longitude: 105.7712,
      images: SAMPLE_IMAGES.townhouse2,
      assignedAgentId: manager.id,
    },
    {
      code: 'CT00114',
      title: 'Đất vườn sinh thái ven rạch Xã Phong Điền tiềm năng homestay',
      slug: 'dat-vuon-sinh-thai-xa-phong-dien-ct00114',
      description:
        'Thửa đất vườn cây ăn trái 450m² có 100m² thổ cư tại Phong Điền, mặt tiền lộ đan 4m xe hơi tới đất. Đang chờ bổ sung trích lục pháp lý trước khi mở bán chính thức.',
      transactionType: TransactionType.SALE,
      propertyType: PropertyType.LAND,
      priceVnd: 1_950_000_000n,
      areaM2: 450,
      bedrooms: null,
      bathrooms: null,
      floors: null,
      direction: 'Nam',
      roadWidthM: 4,
      addressDetail: 'Ấp Mỹ Ái, Xã Phong Điền, TP. Cần Thơ',
      legalStatus: null,
      status: PropertyStatus.DRAFT,
      wardCode: '92-PD-01',
      latitude: 9.9971,
      longitude: 105.6645,
      images: SAMPLE_IMAGES.land,
      assignedAgentId: agent.id,
    },
    {
      code: 'CT00115',
      title: 'Bán nhà phố KDC Thới An Đông gần sân bay Cần Thơ',
      slug: 'ban-nha-pho-kdc-thoi-an-dong-binh-thuy-ct00115',
      description:
        'Nhà phố 1 trệt 1 lầu khu dân cư yên tĩnh gần đường Lê Hồng Phong, chủ nhà tạm ngừng giao dịch do chuyển đổi mục đích sử dụng.',
      transactionType: TransactionType.SALE,
      propertyType: PropertyType.TOWNHOUSE,
      priceVnd: 2_800_000_000n,
      areaM2: 92,
      bedrooms: 3,
      bathrooms: 2,
      floors: 2,
      direction: 'Đông',
      roadWidthM: 10,
      addressDetail: 'Đường Lê Hồng Phong, Phường Thới An Đông, TP. Cần Thơ',
      legalStatus: 'Sổ hồng riêng hoàn công',
      status: PropertyStatus.OFF_MARKET,
      wardCode: '92-BT-03',
      latitude: 10.0852,
      longitude: 105.7082,
      images: SAMPLE_IMAGES.townhouse1,
      assignedAgentId: agent.id,
    },
  ];

  const seededProperties: Array<{ id: string; code: string; status: PropertyStatus; priceVnd: bigint }> = [];

  for (const item of propertySeeds) {
    const prop = await prisma.property.upsert({
      where: { code: item.code },
      update: {
        title: item.title,
        status: item.status,
        priceVnd: item.priceVnd,
        legalStatus: item.legalStatus,
      },
      create: {
        ...item,
        provinceCode: '92',
      },
    });
    seededProperties.push({
      id: prop.id,
      code: prop.code,
      status: prop.status,
      priceVnd: prop.priceVnd,
    });

    // Audit Log initial entry
    const existingLog = await prisma.propertyAuditLog.findFirst({
      where: { propertyId: prop.id },
    });
    if (!existingLog) {
      await prisma.propertyAuditLog.create({
        data: {
          propertyId: prop.id,
          changedById: superAdmin.id,
          fieldName: 'status',
          oldValue: null,
          newValue: prop.status,
        },
      });
    }

    // Sync KnowledgeChunk for AI RAG 24/7
    const existingChunk = await prisma.knowledgeChunk.findFirst({
      where: { propertyId: prop.id, docType: 'PROPERTY_SPEC' },
    });
    const chunkContent = [
      `Mã BĐS: ${prop.code} | Tiêu đề: ${prop.title}`,
      `Trạng thái hiện tại: ${prop.status} | Pháp lý: ${prop.legalStatus ?? 'Đang cập nhật'}`,
      `Giá bán/thuê: ${Number(prop.priceVnd).toLocaleString('vi-VN')} VNĐ | Diện tích: ${prop.areaM2} m2`,
      `Địa chỉ: ${prop.addressDetail ?? 'TP. Cần Thơ'}`,
      `Mô tả chi tiết: ${prop.description}`,
    ].join('\n');

    if (existingChunk) {
      await prisma.knowledgeChunk.update({
        where: { id: existingChunk.id },
        data: {
          content: chunkContent,
          metadata: {
            code: prop.code,
            status: prop.status,
            priceVnd: Number(prop.priceVnd),
            provinceCode: prop.provinceCode,
            wardCode: prop.wardCode,
            legalStatus: prop.legalStatus,
            propertyType: prop.propertyType,
            transactionType: prop.transactionType,
          },
        },
      });
    } else {
      await prisma.knowledgeChunk.create({
        data: {
          propertyId: prop.id,
          docType: 'PROPERTY_SPEC',
          content: chunkContent,
          metadata: {
            code: prop.code,
            status: prop.status,
            priceVnd: Number(prop.priceVnd),
            provinceCode: prop.provinceCode,
            wardCode: prop.wardCode,
            legalStatus: prop.legalStatus,
            propertyType: prop.propertyType,
            transactionType: prop.transactionType,
          },
        },
      });
    }
  }

  // General Market FAQ Knowledge Chunk for Can Tho
  const existingFaq = await prisma.knowledgeChunk.findFirst({
    where: { docType: 'MARKET_FAQ' },
  });
  if (!existingFaq) {
    await prisma.knowledgeChunk.create({
      data: {
        propertyId: null,
        docType: 'MARKET_FAQ',
        content:
          'Thị trường BĐS TP. Cần Thơ hỗ trợ vay ngân hàng tối đa 70% giá trị định giá trong 20-25 năm với lãi suất ưu đãi từ 6.8%/năm. Thuế phí sang tên gồm lệ phí trước bạ 0.5% và thuế TNCN 2%. Công Nghệ Bất Động Sản cam kết pháp lý minh bạch, kiểm tra quy hoạch miễn phí tại Ninh Kiều, Cái Răng, Bình Thủy, Ô Môn, Thốt Nốt và 34 tỉnh thành.',
        metadata: { region: 'TP. Cần Thơ', topic: 'loan_and_legal_faq' },
      },
    });
  }

  // 5. Seed Channel Posts & Analytics Events across all 4 channels
  const availableProps = seededProperties.filter((p) => p.status === PropertyStatus.AVAILABLE).slice(0, 6);
  const channelCodes = ['WEBSITE', 'FACEBOOK_PAGE', 'ZALO_OA', 'PORTAL_BDS'];
  const createdPosts: Array<{ id: string; propertyId: string; channelCode: string }> = [];

  for (let i = 0; i < availableProps.length; i++) {
    const prop = availableProps[i];
    for (let j = 0; j < channelCodes.length; j++) {
      const chCode = channelCodes[j];
      const shortCode = `PF${prop.code.replace('CT', '')}${j + 1}`;
      const rawViews = 180 + i * 65 + j * 42;
      const verifiedViews = Math.round(rawViews * (chCode === 'WEBSITE' ? 0.78 : chCode === 'ZALO_OA' ? 0.82 : 0.64));
      const phoneClicks = Math.round(verifiedViews * 0.14);
      const leadCount = Math.max(1, Math.round(phoneClicks * 0.25));

      const post = await prisma.channelPost.upsert({
        where: { trackingShortCode: shortCode },
        update: {},
        create: {
          propertyId: prop.id,
          channelCode: chCode,
          externalPostId: `ext_${chCode.toLowerCase()}_${shortCode}`,
          externalUrl: `https://bds.lamthutuc.vn/r/${shortCode}`,
          trackingShortCode: shortCode,
          utmParams: {
            utm_source: chCode.toLowerCase(),
            utm_medium: 'syndication',
            utm_campaign: 'can_tho_q4',
            utm_content: shortCode,
          },
          publishStatus: i === 5 && j === 3 ? PublishStatus.FAILED_RETRYABLE : PublishStatus.PUBLISHED,
          rawViews,
          verifiedViews,
          phoneClicks,
          leadCount,
          publishedAt: new Date(Date.now() - (i + 1) * 86_400_000),
          errorMessage:
            i === 5 && j === 3 ? 'Partner Portal API timeout (429 Rate Limit) — sẵn sàng Retry 1-click' : null,
        },
      });
      createdPosts.push({ id: post.id, propertyId: prop.id, channelCode: chCode });
    }
  }

  const existingEventsCount = await prisma.postAnalyticsEvent.count();
  if (existingEventsCount === 0 && createdPosts.length > 0) {
    const sampleEvents = createdPosts.slice(0, 12).flatMap((p, idx) => [
      {
        channelPostId: p.id,
        propertyId: p.propertyId,
        eventType: AnalyticsEventType.IMPRESSION,
        visitorHash: `vhash_imp_${idx}`,
        utmSource: p.channelCode.toLowerCase(),
        dwellTimeMs: 1200,
      },
      {
        channelPostId: p.id,
        propertyId: p.propertyId,
        eventType: AnalyticsEventType.VERIFIED_VIEW,
        visitorHash: `vhash_ver_${idx}`,
        utmSource: p.channelCode.toLowerCase(),
        dwellTimeMs: 18500,
      },
      {
        channelPostId: p.id,
        propertyId: p.propertyId,
        eventType: AnalyticsEventType.PHONE_CLICK,
        visitorHash: `vhash_ph_${idx}`,
        utmSource: p.channelCode.toLowerCase(),
        dwellTimeMs: 24000,
      },
    ]);
    await prisma.postAnalyticsEvent.createMany({ data: sampleEvents });
  }

  // 6. Seed 10 Customers with 3 Horizons (PAST, PRESENT, FUTURE incl. upcoming 14-day reminders)
  const now = Date.now();
  const dayMs = 86_400_000;

  const customerSeeds = [
    {
      phone: '0918234567',
      fullName: 'Phạm Quốc Bảo',
      email: 'quocbao.ct@gmail.com',
      leadScore: 95,
      leadTier: LeadTier.HOT,
      sourceChannel: 'FACEBOOK_PAGE',
      demands: [
        {
          horizon: DemandHorizon.PAST,
          status: DemandStatus.FULFILLED,
          wardCodes: ['92-NK-02'],
          propertyTypes: ['LAND'],
          budgetMin: 2_000_000_000n,
          budgetMax: 2_800_000_000n,
          targetDate: new Date(now - 240 * dayMs),
          notes: 'Đã mua đất nền Tân An năm ngoái, hài lòng quy trình pháp lý.',
        },
        {
          horizon: DemandHorizon.PRESENT,
          status: DemandStatus.ACTIVE,
          wardCodes: ['92-NK-01', '92-CR-02'],
          propertyTypes: ['TOWNHOUSE'],
          budgetMin: 4_500_000_000n,
          budgetMax: 5_800_000_000n,
          targetDate: new Date(now + 10 * dayMs),
          notes: 'Đã đặt lịch xem nhà KDC Hồng Phát CT00101 vào thứ 7 tuần này.',
        },
        {
          horizon: DemandHorizon.FUTURE,
          status: DemandStatus.SCHEDULED,
          wardCodes: ['92-NK-03'],
          propertyTypes: ['VILLA'],
          budgetMin: 14_000_000_000n,
          budgetMax: 18_000_000_000n,
          targetDate: new Date(now + 10 * dayMs),
          notes: 'Dự kiến gom thêm biệt thự ven sông Cồn Khương cho gia đình.',
        },
      ],
    },
    {
      phone: '0909345678',
      fullName: 'Nguyễn Thị Kim Anh',
      email: 'kimanh.invest@gmail.com',
      leadScore: 85,
      leadTier: LeadTier.HOT,
      sourceChannel: 'WEBSITE',
      demands: [
        {
          horizon: DemandHorizon.PRESENT,
          status: DemandStatus.ACTIVE,
          wardCodes: ['92-CR-01', '92-CR-02'],
          propertyTypes: ['SHOPHOUSE', 'TOWNHOUSE'],
          budgetMin: 7_500_000_000n,
          budgetMax: 10_000_000_000n,
          targetDate: new Date(now + 5 * dayMs),
          notes: 'Yêu cầu gửi sổ hồng căn Shophouse Võ Nguyên Giáp CT00105.',
        },
      ],
    },
    {
      phone: '0939456789',
      fullName: 'Võ Thành Đạt',
      email: 'datvo.arch@gmail.com',
      leadScore: 80,
      leadTier: LeadTier.HOT,
      sourceChannel: 'ZALO_OA',
      demands: [
        {
          horizon: DemandHorizon.PAST,
          status: DemandStatus.DROPPED,
          wardCodes: ['92-BT-01'],
          propertyTypes: ['LAND'],
          budgetMin: 1_800_000_000n,
          budgetMax: 2_300_000_000n,
          targetDate: new Date(now - 120 * dayMs),
          notes: 'Trước đây xem Stella nhưng tạm dừng vì kẹt dòng tiền kinh doanh.',
        },
        {
          horizon: DemandHorizon.PRESENT,
          status: DemandStatus.ACTIVE,
          wardCodes: ['92-BT-01', '92-NK-04'],
          propertyTypes: ['LAND'],
          budgetMin: 2_500_000_000n,
          budgetMax: 3_300_000_000n,
          targetDate: new Date(now + 7 * dayMs),
          notes: 'Cần xem thực tế nền CT00103 và CT00108, đã có tiền mặt sẵn.',
        },
      ],
    },
    {
      phone: '0977112233',
      fullName: 'Lê Minh Thư',
      email: 'minhthu.med@gmail.com',
      leadScore: 65,
      leadTier: LeadTier.WARM,
      sourceChannel: 'WEBSITE',
      demands: [
        {
          horizon: DemandHorizon.PRESENT,
          status: DemandStatus.ACTIVE,
          wardCodes: ['92-CR-02'],
          propertyTypes: ['APARTMENT'],
          budgetMin: 2_500_000_000n,
          budgetMax: 3_200_000_000n,
          targetDate: new Date(now + 30 * dayMs),
          notes: 'Đang so sánh căn hộ 2PN Cara River Park với nhà phố Nam Long.',
        },
      ],
    },
    {
      phone: '0944556677',
      fullName: 'Huỳnh Tấn Phát',
      email: 'tanphat.biz@gmail.com',
      leadScore: 55,
      leadTier: LeadTier.WARM,
      sourceChannel: 'PORTAL_BDS',
      demands: [
        {
          horizon: DemandHorizon.PRESENT,
          status: DemandStatus.ACTIVE,
          wardCodes: ['92-NK-02', '92-NK-01'],
          propertyTypes: ['COMMERCIAL'],
          budgetMin: 35_000_000n,
          budgetMax: 50_000_000n,
          targetDate: new Date(now + 20 * dayMs),
          notes: 'Tìm thuê mặt bằng mở phòng khám nha khoa trên đường 30/4.',
        },
      ],
    },
    {
      phone: '0913778899',
      fullName: 'Đặng Hoàng Nam',
      email: 'hoangnam.agri@gmail.com',
      leadScore: 50,
      leadTier: LeadTier.WARM,
      sourceChannel: 'FACEBOOK_PAGE',
      demands: [
        {
          horizon: DemandHorizon.FUTURE,
          status: DemandStatus.SCHEDULED,
          wardCodes: ['92-TN-01', '92-OM-01'],
          propertyTypes: ['LAND', 'TOWNHOUSE'],
          budgetMin: 1_800_000_000n,
          budgetMax: 2_600_000_000n,
          targetDate: new Date(now + 8 * dayMs),
          notes: 'Chốt vụ lúa Đông Xuân xong sẽ mua nền Thốt Nốt hoặc nhà Ô Môn.',
        },
      ],
    },
    {
      phone: '0988665544',
      fullName: 'Trương Mỹ Linh',
      email: 'mylinh.ctu@gmail.com',
      leadScore: 35,
      leadTier: LeadTier.COLD,
      sourceChannel: 'AI_CHAT',
      demands: [
        {
          horizon: DemandHorizon.FUTURE,
          status: DemandStatus.SCHEDULED,
          wardCodes: ['92-NK-01', '92-NK-04'],
          propertyTypes: ['TOWNHOUSE'],
          budgetMin: 3_500_000_000n,
          budgetMax: 4_800_000_000n,
          targetDate: new Date(now + 12 * dayMs),
          notes: 'Khách chat AI 24/7 dự kiến mua nhà cho con học ĐH Cần Thơ kỳ tới.',
        },
      ],
    },
    {
      phone: '0966223344',
      fullName: 'Bùi Văn Hùng',
      email: 'vanhung.logistics@gmail.com',
      leadScore: 25,
      leadTier: LeadTier.COLD,
      sourceChannel: 'ZALO_OA',
      demands: [
        {
          horizon: DemandHorizon.FUTURE,
          status: DemandStatus.SCHEDULED,
          wardCodes: ['92-BT-01', '92-BT-02'],
          propertyTypes: ['LAND'],
          budgetMin: 2_000_000_000n,
          budgetMax: 3_000_000_000n,
          targetDate: new Date(now + 120 * dayMs),
          notes: 'Dự kiến mua đất nền gần sân bay sau 4 tháng nữa.',
        },
      ],
    },
    {
      phone: '0903998877',
      fullName: 'Phan Thanh Tuyền',
      email: 'thanhtuyen.hr@gmail.com',
      leadScore: 40,
      leadTier: LeadTier.COLD,
      sourceChannel: 'WEBSITE',
      demands: [
        {
          horizon: DemandHorizon.PAST,
          status: DemandStatus.FULFILLED,
          wardCodes: ['92-NK-01'],
          propertyTypes: ['TOWNHOUSE'],
          budgetMin: 15_000_000n,
          budgetMax: 20_000_000n,
          targetDate: new Date(now - 365 * dayMs),
          notes: 'Đã thuê nhà KDC 91B hợp đồng 1 năm.',
        },
        {
          horizon: DemandHorizon.FUTURE,
          status: DemandStatus.SCHEDULED,
          wardCodes: ['92-NK-01'],
          propertyTypes: ['TOWNHOUSE'],
          budgetMin: 4_000_000_000n,
          budgetMax: 5_200_000_000n,
          targetDate: new Date(now + 11 * dayMs),
          notes: 'Sắp hết hợp đồng thuê, cân nhắc chuyển sang mua đứt nhà phố Ninh Kiều.',
        },
      ],
    },
    {
      phone: '0919554433',
      fullName: 'Ngô Đức Trọng',
      email: 'ductrong.tech@gmail.com',
      leadScore: 70,
      leadTier: LeadTier.WARM,
      sourceChannel: 'WEBSITE',
      demands: [
        {
          horizon: DemandHorizon.PRESENT,
          status: DemandStatus.ACTIVE,
          wardCodes: ['92-NK-01', '92-CR-02'],
          propertyTypes: ['TOWNHOUSE', 'APARTMENT'],
          budgetMin: 3_000_000_000n,
          budgetMax: 5_500_000_000n,
          targetDate: new Date(now + 25 * dayMs),
          notes: 'Đã dùng công cụ tính vay trả góp 20 năm và xem 4 căn tại Ninh Kiều.',
        },
      ],
    },
  ];

  for (let idx = 0; idx < customerSeeds.length; idx++) {
    const c = customerSeeds[idx];
    const customer = await prisma.customer.upsert({
      where: { phone: c.phone },
      update: {
        fullName: c.fullName,
        leadScore: c.leadScore,
        leadTier: c.leadTier,
      },
      create: {
        phone: c.phone,
        fullName: c.fullName,
        email: c.email,
        leadScore: c.leadScore,
        leadTier: c.leadTier,
        sourceChannel: c.sourceChannel,
        assignedAgentId: idx % 2 === 0 ? agent.id : manager.id,
      },
    });

    const existingDemands = await prisma.customerDemand.count({
      where: { customerId: customer.id },
    });
    if (existingDemands === 0) {
      for (const d of c.demands) {
        await prisma.customerDemand.create({
          data: {
            customerId: customer.id,
            horizon: d.horizon,
            status: d.status,
            provinceCode: '92',
            wardCodes: d.wardCodes,
            propertyTypes: d.propertyTypes,
            budgetMin: d.budgetMin,
            budgetMax: d.budgetMax,
            targetDate: d.targetDate,
            notes: d.notes,
          },
        });
      }
    }

    const existingActs = await prisma.leadActivity.count({
      where: { customerId: customer.id },
    });
    if (existingActs === 0) {
      await prisma.leadActivity.create({
        data: {
          customerId: customer.id,
          propertyId: availableProps[idx % availableProps.length]?.id ?? null,
          channelPostId: createdPosts[idx % createdPosts.length]?.id ?? null,
          actorType: c.sourceChannel === 'AI_CHAT' ? ActorType.AI_AGENT : ActorType.SYSTEM,
          activityType: 'LEAD_CAPTURED',
          summary: `Ghi nhận hồ sơ Lead từ kênh ${c.sourceChannel} — Hạng ${c.leadTier} (${c.leadScore} điểm).`,
          metadata: { sourceChannel: c.sourceChannel, initialScore: c.leadScore },
        },
      });
    }
  }

  // 7. Seed sample Post Trace Run & Multi-Channel Matches (idempotent)
  const existingTraceCount = await prisma.postTraceRun.count();
  if (existingTraceCount === 0 && availableProps[0]) {
    const targetProp = await prisma.property.findUnique({
      where: { id: availableProps[0].id },
      include: {
        channelPosts: true,
        assignedAgent: { select: { fullName: true } },
      },
    });
    if (targetProp) {
      await prisma.postTraceRun.create({
        data: {
          sourceUrl: `https://bds.lamthutuc.vn/bds/${targetProp.slug}`,
          sourceTitle: targetProp.title,
          sourceDescription: targetProp.description,
          sourcePriceVnd: targetProp.priceVnd,
          sourceImages: targetProp.images,
          sourceChannel: 'WEBSITE',
          sourceAuthor: targetProp.assignedAgent?.fullName || superAdmin.fullName,
          sourcePostedAt: targetProp.createdAt,
          totalScanned: createdPosts.length + seededProperties.length,
          matchesCount: Math.max(1, targetProp.channelPosts.length),
          createdById: superAdmin.id,
          matches: {
            create: targetProp.channelPosts.map((cp, idx) => ({
              propertyId: targetProp.id,
              channelPostId: cp.id,
              channelCode: cp.channelCode,
              postUrl: cp.externalUrl || `https://bds.lamthutuc.vn/r/${cp.trackingShortCode}`,
              title: targetProp.title,
              priceVnd: targetProp.priceVnd,
              priceDiffPct: 0,
              thumbnailUrl: targetProp.images[0] ?? null,
              authorName: targetProp.assignedAgent?.fullName || agent.fullName,
              postedAt: cp.publishedAt || cp.createdAt,
              contentScore: Math.max(82, 98 - idx * 4),
              imageScore: 100,
              priceScore: 100,
              overallScore: Math.max(88, 99 - idx * 3),
              matchReasons: [
                'Trùng khớp hình ảnh sản phẩm (100%)',
                'Tương đồng nội dung bài viết & địa chỉ KDC Hồng Phát',
                'Cùng mã sản phẩm BĐS gốc trên đa kênh',
              ],
            })),
          },
        },
      });
    }
  }

  // 8. Seed sample Member Activity Logs (idempotent)
  const existingMemberLogsCount = await prisma.memberActivityLog.count();
  if (existingMemberLogsCount === 0) {
    await prisma.memberActivityLog.createMany({
      data: [
        {
          userId: superAdmin.id,
          userEmail: superAdmin.email,
          userFullName: superAdmin.fullName,
          userRole: superAdmin.role,
          action: 'LOGIN_SUCCESS',
          module: 'AUTH',
          targetLabel: 'Phiên quản trị Công Nghệ Bất Động Sản',
          ipAddress: '113.161.72.18',
          userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0',
          status: ActivityStatus.SUCCESS,
          metadata: { provider: 'LOCAL' },
          createdAt: new Date(now - 3 * 3600_000),
        },
        {
          userId: manager.id,
          userEmail: manager.email,
          userFullName: manager.fullName,
          userRole: manager.role,
          action: 'BATCH_PUBLISH',
          module: 'SYNDICATION',
          targetLabel: 'Phát hành 24 tin đa kênh TP. Cần Thơ (Website/Facebook/Zalo/Portal)',
          ipAddress: '113.161.72.45',
          userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0',
          status: ActivityStatus.SUCCESS,
          metadata: { channels: ['WEBSITE', 'FACEBOOK_PAGE', 'ZALO_OA', 'PORTAL_BDS'] },
          createdAt: new Date(now - 2 * 3600_000),
        },
        {
          userId: agent.id,
          userEmail: agent.email,
          userFullName: agent.fullName,
          userRole: agent.role,
          action: 'PROPERTY_UPDATE',
          module: 'INVENTORY',
          targetId: availableProps[0]?.id ?? null,
          targetLabel: 'CT00101 - Cập nhật pháp lý sổ hồng hoàn công',
          ipAddress: '14.241.120.11',
          userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X) Safari/605.1',
          status: ActivityStatus.SUCCESS,
          metadata: { field: 'legalStatus' },
          createdAt: new Date(now - 90 * 60_000),
        },
        {
          userId: superAdmin.id,
          userEmail: superAdmin.email,
          userFullName: superAdmin.fullName,
          userRole: superAdmin.role,
          action: 'POST_TRACE_SCAN',
          module: 'POST_TRACE',
          targetLabel: 'Truy vết đa kênh sản phẩm CT00101 tại Ninh Kiều',
          ipAddress: '113.161.72.18',
          userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0',
          status: ActivityStatus.SUCCESS,
          metadata: { matchesFound: 4 },
          createdAt: new Date(now - 30 * 60_000),
        },
      ],
    });
  }

  console.log(
    `✅ Seed hoàn tất: ${PROVINCES_34.length} tỉnh/thành, ${CAN_THO_WARDS.length} phường/xã Cần Thơ, ${propertySeeds.length} BĐS, ${customerSeeds.length} khách hàng 360°, ${createdPosts.length} bài đăng đa kênh, dữ liệu Truy vết & Log thành viên.`,
  );
}

main()
  .catch((error) => {
    console.error('❌ Seed thất bại:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
