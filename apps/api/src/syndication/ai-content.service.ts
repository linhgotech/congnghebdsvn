import { Injectable, Logger } from '@nestjs/common';
import {
  AiContentVariantsDto,
  formatVndPrice,
  PROPERTY_TYPE_LABELS,
  PropertyDto,
  TRANSACTION_TYPE_LABELS,
} from '@propflow/shared';

@Injectable()
export class AiContentGeneratorService {
  private readonly logger = new Logger(AiContentGeneratorService.name);

  async generateFourVariants(property: PropertyDto): Promise<AiContentVariantsDto> {
    const geminiKey = process.env.GEMINI_API_KEY;
    if (geminiKey && process.env.NODE_ENV !== 'test') {
      try {
        const aiResult = await this.generateWithGemini(property, geminiKey);
        if (aiResult) {
          return aiResult;
        }
      } catch (err) {
        this.logger.warn(`Gemini copywriter fallback active: ${String(err)}`);
      }
    }

    return this.buildDeterministicVariants(property);
  }

  private async generateWithGemini(
    property: PropertyDto,
    apiKey: string,
  ): Promise<AiContentVariantsDto | null> {
    const priceLabel = formatVndPrice(property.priceVnd, property.transactionType);
    const prompt = [
      'Hãy đóng vai chuyên gia Content Marketing Bất Động Sản Việt Nam.',
      'Trả về duy nhất JSON hợp lệ gồm 4 key: websiteSeo (>= 400 từ chuẩn SEO), facebookPost (cảm xúc + hashtag), zaloOa (ngắn gọn + gạch đầu dòng thông số), portalBds (chuẩn cấu trúc tin đăng cổng BĐS).',
      `Dữ liệu chính xác tuyệt đối không bịa đặt: Mã ${property.code}, Tiêu đề: ${property.title}, Giá: ${priceLabel}, Diện tích: ${property.areaM2}m², Pháp lý: ${property.legalStatus || 'Đang cập nhật'}, Khu vực: ${property.wardName || property.wardCode}, ${property.provinceName || 'TP. Cần Thơ'}, Địa chỉ: ${property.addressDetail || ''}, Mô tả: ${property.description}`,
    ].join('\n');

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.5 },
        }),
      },
    );

    if (!res.ok) return null;
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) return null;

    const parsed = JSON.parse(rawText) as Partial<AiContentVariantsDto>;
    if (parsed.websiteSeo && parsed.facebookPost && parsed.zaloOa && parsed.portalBds) {
      return {
        propertyId: property.id,
        websiteSeo: parsed.websiteSeo,
        facebookPost: parsed.facebookPost,
        zaloOa: parsed.zaloOa,
        portalBds: parsed.portalBds,
      };
    }
    return null;
  }

  buildDeterministicVariants(property: PropertyDto): AiContentVariantsDto {
    const priceLabel = formatVndPrice(property.priceVnd, property.transactionType);
    const areaUnitPrice =
      property.areaM2 > 0
        ? `${Math.round(property.priceVnd / property.areaM2 / 1_000_000)} triệu/m²`
        : 'cạnh tranh';
    const typeLabel = PROPERTY_TYPE_LABELS[property.propertyType] || property.propertyType;
    const txLabel = TRANSACTION_TYPE_LABELS[property.transactionType] || property.transactionType;
    const wardLabel = property.wardName || property.wardCode;
    const provinceLabel = property.provinceName || 'TP. Cần Thơ';
    const legalLabel = property.legalStatus || 'Pháp lý minh bạch';

    const websiteSeo = [
      `## Tổng quan ${property.title} (Mã sản phẩm: ${property.code})`,
      '',
      `Thị trường bất động sản tại ${wardLabel}, ${provinceLabel} đang ghi nhận mức độ quan tâm bền vững đối với phân khúc ${typeLabel.toLowerCase()} pháp lý hoàn chỉnh và hạ tầng đồng bộ. Nổi bật trong giỏ hàng tuyển chọn của PropFlow VN hiện nay là sản phẩm **${property.title}** với mức giá chào ${txLabel.toLowerCase()} **${priceLabel}** (tương đương khoảng ${areaUnitPrice}), diện tích công nhận **${property.areaM2} m²**, đáp ứng trọn vẹn cả hai mục tiêu an cư lâu dài lẫn tích lũy tài sản sinh lời bền vững.`,
      '',
      `### Vị trí kết nối chiến lược tại ${wardLabel}, ${provinceLabel}`,
      `Tọa lạc tại ${property.addressDetail || `${wardLabel}, ${provinceLabel}`}, bất động sản sở hữu lợi thế giao thông thông thoáng với lộ giới ${property.roadWidthM ? `${property.roadWidthM}m ô tô tránh nhau dễ dàng` : 'đường nhựa khang trang'}. Từ đây, cư dân chỉ mất vài phút di chuyển tới hệ thống trường học các cấp, bệnh viện, trung tâm thương mại, khu hành chính và các trục huyết mạch kết nối liên vùng Tây Nam Bộ. Khu dân cư xung quanh văn minh, an ninh đảm bảo, mật độ phủ kín cao giúp tính thanh khoản của tài sản luôn nằm trong nhóm dẫn đầu khu vực.`,
      '',
      `### Thiết kế công năng và thông số kỹ thuật chi tiết`,
      `${property.description}`,
      `Thông số chuẩn xác đã được đội ngũ thẩm định PropFlow VN kiểm chứng thực tế tại hiện trường:`,
      `- **Loại hình & Giao dịch:** ${txLabel} ${typeLabel}`,
      `- **Diện tích đất/sàn:** ${property.areaM2} m²`,
      `- **Kết cấu nổi bật:** ${property.floors ? `${property.floors} tầng` : 'Đất nền/mặt bằng vuông vức'}${property.bedrooms ? `, ${property.bedrooms} phòng ngủ` : ''}${property.bathrooms ? `, ${property.bathrooms} phòng vệ sinh` : ''}`,
      `- **Hướng tài sản:** ${property.direction || 'Đông Nam thoáng mát'} | **Lộ giới:** ${property.roadWidthM ? `${property.roadWidthM}m` : 'Xe hơi tới nơi'}`,
      `- **Tình trạng pháp lý:** ${legalLabel}, sẵn sàng kiểm tra quy hoạch và công chứng sang tên nhanh chóng.`,
      '',
      `### Phân tích tài chính và phương án hỗ trợ vay ngân hàng`,
      `Với tầm tài chính **${priceLabel}**, khách hàng có thể linh hoạt sử dụng vốn tự có hoặc kết hợp gói vay ưu đãi lên đến 70% giá trị thẩm định trong thời hạn tối đa 20–25 năm. Đội ngũ tư vấn chuyên trách tại ${provinceLabel} hỗ trợ trọn gói thủ tục thẩm định hồ sơ vay, kiểm tra quy hoạch hiện hành và đồng hành từ lúc xem nhà thực tế đến khi bàn giao sổ hồng trao tay.`,
      '',
      `### Cam kết minh bạch từ PropFlow VN`,
      `Mọi thông tin về hình ảnh, giá bán và trạng thái giao dịch của mã **${property.code}** đều được cập nhật theo thời gian thực trên hệ thống PropFlow VN. Quý khách hàng vui lòng bấm nút xem số điện thoại hoặc đặt lịch hẹn trực tuyến để được chuyên viên khu vực ${wardLabel} gửi hồ sơ sổ hồng, định vị chính xác và hỗ trợ tham quan thực tế ngay trong ngày.`,
    ].join('\n');

    const facebookPost = [
      `🔥 SIÊU PHẨM ${typeLabel.toUpperCase()} TẠI ${wardLabel.toUpperCase()}, ${provinceLabel.toUpperCase()} — GIÁ CHỈ ${priceLabel.toUpperCase()}!`,
      '',
      `🏡 ${property.title}`,
      `📍 Vị trí: ${property.addressDetail || `${wardLabel}, ${provinceLabel}`}`,
      `📐 Diện tích: ${property.areaM2}m²${property.roadWidthM ? ` | Lộ ${property.roadWidthM}m ô tô tới cửa` : ''}`,
      `📜 Pháp lý: ${legalLabel} — công chứng sang tên ngay`,
      `💰 Giá tốt khu vực: ${priceLabel} (Hỗ trợ vay bank 70%)`,
      '',
      `✨ Điểm cộng khó bỏ qua: ${property.description.slice(0, 220)}...`,
      '',
      `👇 Inbox hoặc để lại SĐT nhận ngay sổ hồng + định vị thực tế trong 3 phút!`,
      `#BatDongSanCanTho #${property.code} #PropFlowVN #NhaDat${wardLabel.replace(/\s+/g, '')}`,
    ].join('\n');

    const zaloOa = [
      `[${property.code}] ${property.title}`,
      `• Giá: ${priceLabel} (${areaUnitPrice})`,
      `• Diện tích: ${property.areaM2}m²${property.bedrooms ? ` | ${property.bedrooms}PN - ${property.bathrooms ?? 2}WC` : ''}`,
      `• Khu vực: ${wardLabel}, ${provinceLabel}`,
      `• Pháp lý: ${legalLabel}`,
      `👉 Bấm xem ảnh thực tế, tính vay trả góp & đặt lịch xem nhà trực tiếp cùng chuyên viên PropFlow.`,
    ].join('\n');

    const portalBds = [
      `TIÊU ĐỀ: ${property.title}`,
      `MÃ TIN: ${property.code}`,
      `LOẠI HÌNH: ${txLabel} - ${typeLabel}`,
      `KHU VỰC: ${property.addressDetail || `${wardLabel}, ${provinceLabel}`}`,
      `DIỆN TÍCH: ${property.areaM2} m²`,
      `MỨC GIÁ: ${priceLabel}`,
      `PHÁP LÝ: ${legalLabel}`,
      `THÔNG SỐ: Hướng ${property.direction || 'Đang cập nhật'} | Lộ giới ${property.roadWidthM ?? 10}m | ${property.bedrooms ?? 0} PN | ${property.bathrooms ?? 0} WC`,
      `MÔ TẢ CHI TIẾT:\n${property.description}\nLiên hệ trực tiếp chuyên viên phụ trách PropFlow VN để kiểm tra sổ và xem tài sản thực tế.`,
    ].join('\n');

    return {
      propertyId: property.id,
      websiteSeo,
      facebookPost,
      zaloOa,
      portalBds,
    };
  }
}
