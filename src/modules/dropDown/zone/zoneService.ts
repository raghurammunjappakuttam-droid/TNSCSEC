import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export const ZoneService = {
  async getZones() {
    return await prisma.zone.findMany({
      orderBy: { name: "asc" },
    });
  }
};
