import { Injectable, NotFoundException } from '@nestjs/common';
import { AdminUnitLevel } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AdminUnitsService {
  constructor(private readonly prisma: PrismaService) {}

  async listProvinces(includeInactive = false) {
    const enable34Flag = process.env.ENABLE_34_PROVINCES === 'true';
    const where =
      includeInactive || enable34Flag
        ? { level: AdminUnitLevel.PROVINCE }
        : { level: AdminUnitLevel.PROVINCE, isActive: true };

    const provinces = await this.prisma.adminUnit.findMany({
      where,
      include: { _count: { select: { children: true } } },
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
    });

    return provinces.map((p) => ({
      code: p.code,
      parentCode: p.parentCode,
      name: p.name,
      slug: p.slug,
      level: p.level,
      isActive: enable34Flag ? true : p.isActive,
      wardCount: p._count.children,
    }));
  }

  async listWardsByProvince(provinceIdentifier: string) {
    const province = await this.prisma.adminUnit.findFirst({
      where: {
        level: AdminUnitLevel.PROVINCE,
        OR: [{ code: provinceIdentifier }, { slug: provinceIdentifier }],
      },
    });

    if (!province) {
      throw new NotFoundException({
        code: 'PROVINCE_NOT_FOUND',
        message: `Không tìm thấy tỉnh/thành phố: ${provinceIdentifier}`,
      });
    }

    const wards = await this.prisma.adminUnit.findMany({
      where: {
        level: AdminUnitLevel.WARD,
        parentCode: province.code,
        isActive: true,
      },
      orderBy: { name: 'asc' },
    });

    return {
      province: {
        code: province.code,
        name: province.name,
        slug: province.slug,
        isActive: province.isActive,
      },
      wards,
    };
  }

  async toggleProvinceActive(code: string, isActive: boolean) {
    const existing = await this.prisma.adminUnit.findUnique({ where: { code } });
    if (!existing) {
      throw new NotFoundException({
        code: 'ADMIN_UNIT_NOT_FOUND',
        message: `Không tìm thấy đơn vị hành chính mã ${code}`,
      });
    }

    return this.prisma.adminUnit.update({
      where: { code },
      data: { isActive },
    });
  }
}
