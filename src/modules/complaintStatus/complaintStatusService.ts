import prisma from "../../shared/prisma";

export const ComplaintStatusService = {
  async getByMobile(mobileNumber: string) {
    return prisma.complaint_register_form2.findMany({
      where: { mobileNumber },
      orderBy: { id: "desc" }, 
      take: 1,
      include: {
        complaint_register_form1: true 
      },
    });
  },
};
