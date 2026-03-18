import { PrismaClient } from "@prisma/client";
import { cleanText } from "../../../utils/cleanText";

const prisma = new PrismaClient();

export const DepartmentService = {
  async getDepartments() {
    const departments = await prisma.department.findMany({
      orderBy: { name: "asc" },
      select: {
        id: true,
        seo_id: true,
        jrcs: true,
        name: true,
        image: true,
        is_active: true
      }
    });

    
    return departments.map((d : any ) => ({
      ...d,
      name: cleanText(d.name),
    }));
  }
};
