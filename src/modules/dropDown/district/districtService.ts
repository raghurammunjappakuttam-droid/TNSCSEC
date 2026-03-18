import { PrismaClient } from "@prisma/client";

export const DistrictService = {
  async getDistricts() {
    return await prisma.district.findMany({
      orderBy: { name: "asc" },
    });
  }
};
const prisma = new PrismaClient();