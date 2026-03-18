import prisma from "../../shared/prisma";
import { form5_category_type } from "@prisma/client";
import { Prisma } from "@prisma/client";
import { pageConfig } from "../../shared/queries/query.helper";
import { buildAccessFilter } from "../../utils/accessFilter";


export const Form5Service = {

  
  async getEligibleForm5(uid: number) {
    const rows = await prisma.form4_filed_soc_mem_count.findMany({
      where: {
        form4: { uid }
      }
    });

    return rows.map(row => ({
      filed_soc_id: row.id,
      society_id: row.society_id,
      society_name: cleanText(row.society_name),
      election_status: row.election_status,
      declared: {
        sc_st: row.declared_sc_st ?? 0,
        women: row.declared_women ?? 0,
        general: row.declared_general ?? 0
      },
      rural: {
        sc_st: row.rural_sc_st ?? 0,
        women: row.rural_women ?? 0,
        general: row.rural_general ?? 0
      }
    }));
  },

  
 async submitForm5(payload: any, uid: number) {
  const { members } = payload;

  return prisma.$transaction(async (tx) => {

    
    const grouped: Record<string, number> = {};
    const societyIds = new Set<number>();

    for (const m of members) {
      const key = `${m.form4_filed_soc_id}|${m.category_type}`;
      grouped[key] = (grouped[key] || 0) + 1;
      societyIds.add(m.form4_filed_soc_id);
    }

   
    await tx.form5.updateMany({
      where: {
        form4_filed_soc_id: { in: Array.from(societyIds) },
        form4_filed_soc_mem_count: {
          form4: { uid }
        },
        is_active: true
      },
      data: {
        is_active: false
      }
    });

    
    for (const key of Object.keys(grouped)) {

      const [filedSocIdRaw, categoryRaw] = key.split("|");
      const filedSocId = Number(filedSocIdRaw);
      const category = categoryRaw as form5_category_type;

      const filed = await tx.form4_filed_soc_mem_count.findFirst({
        where: {
          id: filedSocId,
          form4: { uid }
        }
      });

      if (!filed) throw new Error("Invalid society");

      if (filed.election_status === "QUALIFIED") {
        const declared =
          category === "sc_st"
            ? filed.declared_sc_st ?? 0
            : category === "women"
            ? filed.declared_women ?? 0
            : filed.declared_general ?? 0;

        if (grouped[key] > declared) {
          throw new Error(
            `Exceeded declared count for ${category} in society ${filed.society_name}`
          );
        }
      }
    }

   
    for (const m of members) {
      await tx.form5.create({
        data: {
          form4_filed_soc_id: m.form4_filed_soc_id,
          category_type: m.category_type as form5_category_type,
          member_name: m.member_name,
          aadhar_no: m.aadhar_no,
          is_active: true
        }
      });
    }

    return { inserted: members.length };
  });
},

async listForm5Service(user: any, query: any) {

  const { skip, take, pageNumber, pageSize } = pageConfig({
    pageNumber: query.pageNumber,
    pageSize: query.pageSize,
    pageSizeLimit: user.role_id === 1 ? "100" : "50",
  });

  const whereCondition: Prisma.form5WhereInput = {
    is_active: true,
  };

  const accessFilter = buildAccessFilter(user);

  // convert access filter for form5
  if (accessFilter.uid) {

    whereCondition.form4_filed_soc_mem_count = {
      form4: {
        uid: accessFilter.uid,
      },
    };

  } else if (accessFilter.department_id) {

    whereCondition.form4_filed_soc_mem_count = {
      form4: {
        department_id: accessFilter.department_id,
        district_id: accessFilter.district_id,
        zone_id: accessFilter.zone_id,
      },
    };

  }

  // ADMIN FILTER
  if (user.role_id === 1) {

    whereCondition.form4_filed_soc_mem_count = {
      form4: {
        department_id: query.department_id
          ? Number(query.department_id)
          : undefined,

        district_id: query.district_id
          ? Number(query.district_id)
          : undefined,

        zone_id: query.zone_id
          ? Number(query.zone_id)
          : undefined,
      },
    };

  }

  const total = await prisma.form5.count({
    where: whereCondition,
  });

  const rows = await prisma.form5.findMany({
    where: whereCondition,
    skip,
    take,
    orderBy: { created_at: "asc" },
    include: {
      form4_filed_soc_mem_count: {
        select: {
          society_name: true,
          election_status: true,
          form4: {
            select: {
              department_id: true,
              district_id: true,
              zone_id: true,
              department: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (!rows.length) {
    return {
      data: [],
      pagination: {
        total: 0,
        pageNumber,
        pageSize,
        totalPages: 0,
      },
    };
  }

  const meta = rows?.[0]?.form4_filed_soc_mem_count?.form4;

  const [district, zone] = await Promise.all([
    meta?.district_id
      ? prisma.district.findUnique({
          where: { id: meta.district_id },
          select: { id: true, name: true },
        })
      : null,

    meta?.zone_id
      ? prisma.zone.findUnique({
          where: { id: meta.zone_id },
          select: { id: true, name: true },
        })
      : null,
  ]);

  const formatted = rows.map((r) => ({
    id: r.id,
    form4_filed_soc_id: r.form4_filed_soc_id,
    society_name: cleanText(
      r.form4_filed_soc_mem_count?.society_name
    ),
    election_status:
      r.form4_filed_soc_mem_count?.election_status,
    category_type: r.category_type,
    member_name: r.member_name,
    aadhar_no: r.aadhar_no,
  }));

  return {
    department_id: meta?.department?.id ?? null,
    department_name: cleanText(meta?.department?.name),

    district_id: district?.id ?? null,
    district_name: cleanText(district?.name),

    zone_id: zone?.id ?? null,
    zone_name: cleanText(zone?.name),

    data: formatted,

    pagination: {
      total,
      pageNumber,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    },
  };
}
,
 
async getEditableForm5(uid: number) { 
  const members = await prisma.form5.findMany({
    where: {
      is_active: true,
      form4_filed_soc_mem_count: {
        form4: { uid }
      }
    },
    select: {
      id: true,
      form4_filed_soc_id: true,
      category_type: true,
      member_name: true,
      aadhar_no: true
    },
    orderBy: { created_at: "asc" }
  });

  return {
    editable: true,
    members
  };
},


  
 async editForm5(payload: any, uid: number) {
  const { updates } = payload;

  return prisma.$transaction(async (tx) => {
    for (const u of updates) {
      const updated = await tx.form5.updateMany({
        where: {
          id: Number(u.form5_id),
          is_active: true,
          form4_filed_soc_mem_count: {
            form4: { uid }
          }
        },
        data: {
          member_name: u.member_name,
          aadhar_no: u.aadhar_no
        }
      });

      if (!updated.count) {
        throw new Error(`Form5 record ${u.form5_id} not editable`);
      }
    }

    return { updated: updates.length };
  });
},





};

function cleanText(text?: string | null) {
  if (!text) return text;
  return text.replace(/[\r\n]+/g, " ").trim();
}
