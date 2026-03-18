import { Prisma } from "@prisma/client";
import prisma from "../../shared/prisma";
import { pageConfig } from "../../shared/queries/query.helper";
import { buildAccessFilter } from "../../utils/accessFilter";

export const Form1Service = {


 async submitForm1(payload: any) {

  
  const uid = Number(payload.uid);

  if (!uid || isNaN(uid)) {
    throw new Error("Invalid UID");
  }

  
  const userMeta = await prisma.users.findFirst({
    where: { id: uid },
    select: {
      department_id: true,
      district_id: true,
      zone_id: true,
    },
  });

  if (!userMeta) {
    throw new Error("User not found");
  }

 
  const ruralMap: Record<number, any> = {};
  payload.rural_details?.forEach((r: any) => {
    ruralMap[Number(r.rurel_id)] = r;
  });

  return prisma.form1.create({
    data: {
      uid,

      
      department_id: userMeta.department_id
        ? Number(userMeta.department_id)
        : null,

      district_id: userMeta.district_id
        ? Number(userMeta.district_id)
        : null,

      zone_id: userMeta.zone_id
        ? Number(userMeta.zone_id)
        : null,

      remark: payload.remark ?? null,

      selected_count: payload.selected_soc.length,
      non_selected_count: payload.non_selected_soc.length,

      selected_soc: {
        create: payload.selected_soc.map((soc: any) => {
          const r = ruralMap[Number(soc.id)] || {};
          return {
            society_id: Number(soc.id),
            society_name: cleanText(soc.association_name),
            sc_st: Number(r.sc_st ?? 0),
            women: Number(r.women ?? 0),
            general: Number(r.general ?? 0),
            tot_voters: Number(r.tot_voters ?? 0),
          };
        }),
      },

      non_selected_soc: {
        create: payload.non_selected_soc.map((soc: any) => {
          const r = ruralMap[Number(soc.id)] || {};
          return {
            society_id: Number(soc.id),
            society_name: cleanText(soc.association_name),
            sc_st: Number(r.sc_st ?? 0),
            women: Number(r.women ?? 0),
            general: Number(r.general ?? 0),
            tot_voters: Number(r.tot_voters ?? 0),
          };
        }),
      },
    },
  });
},


 
  async getEditableForm1(uid: number) {

    const form1 = await prisma.form1.findFirst({
      where: { uid: Number(uid) },
      orderBy: { id: "desc" },
      include: {
        selected_soc: true,
        non_selected_soc: true,
        form2: true,
      },
    });

    if (!form1) return null;

    if (form1.form2.length > 0) {
      throw new Error("Form1 is locked because Form2 already exists");
    }

    return form1;
  },


  
async listForm(user: any, query: any) {

  const pageNumber = Number(query.pageNumber || 1);
  const pageSize = Number(query.pageSize || 10);

  const skip = (pageNumber - 1) * pageSize;
  const take = pageSize;

  const whereCondition: Prisma.form1WhereInput = {};

  
  Object.assign(whereCondition, buildAccessFilter(user));

  
  if (user.role_id === 1) {

    if (query.department_id) {
      whereCondition.department_id = Number(query.department_id);
    }

    if (query.district_id) {
      whereCondition.district_id = Number(query.district_id);
    }

    if (query.zone_id) {
      whereCondition.zone_id = Number(query.zone_id);
    }

  }

  const total = await prisma.form1.count({
    where: whereCondition,
  });

  const forms = await prisma.form1.findMany({
    where: whereCondition,
    skip,
    take,
    orderBy: { id: "desc" },
    include: {
      department: { select: { name: true } },
      district: { select: { name: true } },
      selected_soc: true,
      non_selected_soc: true,
    },
  });

  
  const zoneIds = forms
    .map((f) => f.zone_id)
    .filter(Boolean) as number[];

  const zones = await prisma.zone.findMany({
    where: { id: { in: zoneIds } },
    select: { id: true, name: true },
  });

  const zoneMap = new Map(zones.map((z) => [z.id, z.name]));

  const formatted = forms.map((form) => ({

    id: form.id,
    uid: form.uid,

    department_id: form.department_id,
    department_name: cleanText(form.department?.name) ?? null,

    district_id: form.district_id,
    district_name: cleanText(form.district?.name) ?? null,

    zone_id: form.zone_id ?? null,
    zone_name: form.zone_id
      ? cleanText(zoneMap.get(form.zone_id))
      : null,

    remark: cleanText(form.remark) ?? null,
    is_active: form.is_active,

    selected_count: form.selected_count,
    non_selected_count: form.non_selected_count,

    selected_soc: form.selected_soc.map((s) => ({
      ...s,
      society_name: cleanText(s.society_name),
    })),

    non_selected_soc: form.non_selected_soc.map((s) => ({
      ...s,
      society_name: cleanText(s.society_name),
    })),
  }));

  return {
    data: formatted,
    pagination: {
      total,
      pageNumber,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    },
  };
},

  
  async editEditableForm1(uid: number, payload: any) {

    const form1 = await prisma.form1.findFirst({
      where: { uid: Number(uid) },
      orderBy: { id: "desc" },
      include: { form2: true },
    });

    if (!form1) throw new Error("No Form1 found");
    if (form1.form2.length > 0)
      throw new Error("Form1 is locked because Form2 already exists");

    const ruralMap: Record<number, any> = {};
    payload.rural_details.forEach((r: any) => {
      ruralMap[Number(r.rurel_id)] = r;
    });

    return prisma.$transaction(async (tx) => {

      await tx.form1_selected_soc.deleteMany({
        where: { form1_id: form1.id },
      });

      await tx.form1_non_selected_soc.deleteMany({
        where: { form1_id: form1.id },
      });

      return tx.form1.update({
        where: { id: form1.id },
        data: {
          remark: payload.remark ?? null,
          selected_count: payload.selected_soc.length,
          non_selected_count: payload.non_selected_soc.length,

          selected_soc: {
            create: payload.selected_soc.map((soc: any) => {
              const r = ruralMap[Number(soc.id)] || {};
              return {
                society_id: Number(soc.id),
                society_name: cleanText(soc.association_name),
                sc_st: Number(r.sc_st ?? 0),
                women: Number(r.women ?? 0),
                general: Number(r.general ?? 0),
                tot_voters: Number(r.tot_voters ?? 0),
              };
            }),
          },

          non_selected_soc: {
            create: payload.non_selected_soc.map((soc: any) => {
              const r = ruralMap[Number(soc.id)] || {};
              return {
                society_id: Number(soc.id),
                society_name: cleanText(soc.association_name),
                sc_st: Number(r.sc_st ?? 0),
                women: Number(r.women ?? 0),
                general: Number(r.general ?? 0),
                tot_voters: Number(r.tot_voters ?? 0),
              };
            }),
          },
        },
        include: {
          selected_soc: true,
          non_selected_soc: true,
        },
      });
    });
  },

 
  async getSubmittedForm1(form1Id: number, uid: number) {
    return prisma.form1.findFirst({
      where: {
        id: Number(form1Id),
        uid: Number(uid),
      },
      include: {
        selected_soc: true,
        non_selected_soc: true,
      },
    });
  },

 







  async getMasterZones(userId: number, district_id?: number) {

  const user = await prisma.users.findFirst({
    where: { id: Number(userId) },
    select: { district_id: true, zone_id: true },
  });

  const districtId =
    user?.district_id
      ? Number(user.district_id)
      : district_id
      ? Number(district_id)
      : null;

  const baseConditions: Prisma.master_zoneWhereInput = {
    is_active: 1,
  };

  if (districtId !== null) {
    baseConditions.district_id = districtId;
  }

  const zones = await prisma.master_zone.findMany({
    where: baseConditions,
    select: { id: true, association_name: true },
  });

  return zones.map(z => ({
    ...z,
    association_name: cleanText(z.association_name),
  }));
},
async getCheckpointZones(userId: number, selectedIds: number[]) {

  const user = await prisma.users.findFirst({
    where: { id: Number(userId) },
    select: { district_id: true, zone_id: true },
  });

  if (!user?.district_id || !user?.zone_id) {
    return { selected_soc: [], non_selected_soc: [] };
  }

  const zones = await prisma.master_zone.findMany({
    where: {
      district_id: Number(user.district_id),
      zone_id: Number(user.zone_id),
    },
    select: { id: true, association_name: true },
  });

  return {
    selected_soc: zones.filter(z => selectedIds.includes(z.id)),
    non_selected_soc: zones.filter(z => !selectedIds.includes(z.id)),
  };
},
async getRuralDetails(associationIds: number[]) {

  return prisma.reservation.findMany({
    where: {
      rurel_id: { in: associationIds.map(id => Number(id)) },
    },
    select: {
      rurel_id: true,
      sc_st: true,
      women: true,
      general: true,
      tot_voters: true,
    },
  });
}




};



function cleanText(text?: string | null) {
  if (!text) return text;
  return text.replace(/[\r\n]+/g, " ").trim();
}

