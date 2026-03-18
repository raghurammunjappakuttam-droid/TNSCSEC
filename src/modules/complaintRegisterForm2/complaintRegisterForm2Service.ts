import prisma from "../../shared/prisma";

export const ComplaintRegisterForm2Service = {
  async create(form1Data: any) {
    const payload = {
      form1_id: form1Data.id,
      status: "pending",

      serialNo: form1Data.serialNo,
      date: form1Data.date,
      department_id: form1Data.department_id,
      district_id: form1Data.district_id,
      district: form1Data.district,

      zone_id: form1Data.zone_id ? Number(form1Data.zone_id) : null,
      taluk: form1Data.taluk || null,
      pincode: form1Data.pincode || null,
      address: form1Data.address || null,

      societyName: form1Data.societyName,
      petitionerNameAddr: form1Data.petitionerNameAddr,
      briefNote: form1Data.briefNote,
      actionTakenReport: form1Data.actionTakenReport,
      natureOfConclusion: form1Data.natureOfConclusion,
      prNo: form1Data.prNo,
      remarks: form1Data.remarks,
      mobileNumber: form1Data.mobileNumber,
      pdfFile: form1Data.pdfFile,
    };

    return await prisma.complaint_register_form2.create({ data: payload });
  },

  async getAll() {
    return await prisma.complaint_register_form2.findMany({
      orderBy: { id: "desc" },
    });
  },

 async updateStatus(payload: {
  id: number;
  status: string;
  adminId: number;
  approvedByName?: string;
  approvedPrNo?: string;
  approvedByNature?: string;
  approvedRemarks?: string;
}) {
  return await prisma.complaint_register_form2.update({
    where: { id: payload.id },
    data: {
      status: payload.status,
      updatedBy: payload.adminId,
      updatedAt: new Date(),
      approvedByName: payload.approvedByName || null,
      approvedPrNo: payload.approvedPrNo || null,
      approvedByNature: payload.approvedByNature ?? null,
      approvedRemarks: payload.approvedRemarks ?? null,
      approvedAt: payload.status === "approved" ? new Date() : null,
    },
  });
},



async listByUser(userId: number) {
  const list = await prisma.complaint_register_form2.findMany({
    where: {
      updatedBy: userId,
    },
    orderBy: { id: "desc" },
  });

  const departmentIds = [
    ...new Set(
      list
        .map(item => item.department_id)
        .filter((id): id is number => id !== null)
    ),
  ];

  const districtIds = [
    ...new Set(
      list
        .map(item => item.district_id)
        .filter((id): id is number => id !== null)
    ),
  ];

  const departments = departmentIds.length
    ? await prisma.department.findMany({
        where: { id: { in: departmentIds } },
        select: { id: true, name: true },
      })
    : [];

  const districts = districtIds.length
    ? await prisma.district.findMany({
        where: { id: { in: districtIds } },
        select: { id: true, name: true },
      })
    : [];

  return list.map(item => ({
    ...item,
    departmentName: cleanText(
      departments.find(dep => dep.id === item.department_id)?.name
    ),
    districtName: cleanText(
      districts.find(dist => dist.id === item.district_id)?.name
    ),
  }));
}




};

function cleanText(text?: string | null) {
  if (!text) return text;
  return text.replace(/[\r\n]+/g, " ").trim();
}
