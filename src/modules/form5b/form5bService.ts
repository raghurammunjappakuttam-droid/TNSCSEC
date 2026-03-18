import prisma from "../../shared/prisma";
import { Prisma } from "@prisma/client";
import { pageConfig } from "../../shared/queries/query.helper";
import { buildAccessFilter } from "../../utils/accessFilter";


function cleanText(text?: string | null) {
  if (!text) return text;
  return text.replace(/[\r\n]+/g, " ").trim();
}

function getElectionStatus(
  rural: { sc_st: number; women: number; general: number },
  final: { sc_st: number; women: number; general: number }
): "QUALIFIED" | "UNOPPOSED" | "UNQUALIFIED" {

  const allEqual =
    rural.sc_st === final.sc_st &&
    rural.women === final.women &&
    rural.general === final.general;

  const hasIncrease =
    final.sc_st > rural.sc_st ||
    final.women > rural.women ||
    final.general > rural.general;

  if (allEqual) return "UNOPPOSED";
  if (hasIncrease) return "QUALIFIED";
  return "UNQUALIFIED";
}

export const Form5BService = {

  async preview(uid: number) {

  const form4 = await prisma.form4.findFirst({
    where: { uid },
    orderBy: { id: "desc" },
  });

  if (!form4) {
    return {
      department: null,
      district: null,
      zone: null,
      societies: [],
    };
  }

  const societies = await prisma.form4_filed_soc_mem_count.findMany({
    where: { form4_id: form4.id },
  });

  const members = await prisma.form5.findMany({
    where: {
      form4_filed_soc_id: { in: societies.map(s => s.id) },
    },
  });

  const societyData = societies.map(soc => ({
    form4_filed_soc_id: soc.id,
    society_id: soc.society_id,
    society_name: cleanText(soc.society_name),

    election_status: soc.election_status,
    is_stopped: soc.is_stopped,
    stop_remark: soc.stop_remark,

    rural: {
      sc_st: soc.rural_sc_st ?? 0,
      women: soc.rural_women ?? 0,
      general: soc.rural_general ?? 0,
      total: soc.rural_tot_voters ?? 0,
    },

    declared: {
      sc_st: soc.declared_sc_st ?? 0,
      women: soc.declared_women ?? 0,
      general: soc.declared_general ?? 0,
      total: soc.declared_tot_voters ?? 0,
    },

    members: members
      .filter(m => m.form4_filed_soc_id === soc.id)
      .map(m => ({
        id: m.id,
        category_type: m.category_type,
        member_name: m.member_name,
        aadhar_no: m.aadhar_no,
        is_active: m.is_active,
      })),
  }));

  return {
    societies: societyData,
  };
},

  async stopSociety(payload: any, uid: number) {

    const { form4_filed_soc_id, stop_remark } = payload;

    await prisma.form4_filed_soc_mem_count.update({
      where: { id: Number(form4_filed_soc_id) },
      data: {
        is_stopped: true,
        stop_remark: stop_remark ?? null,
        stopped_at: new Date(),
        stopped_by: uid,
      },
    });

    await prisma.form5.updateMany({
      where: { form4_filed_soc_id: Number(form4_filed_soc_id) },
      data: { is_active: false },
    });

    return { stopped: true };
  },

  async stopCandidates(payload: any) {

    const { candidate_ids } = payload;

    if (!candidate_ids || !candidate_ids.length) {
      return { updated: 0 };
    }

    const result = await prisma.form5.updateMany({
      where: { id: { in: candidate_ids.map(Number) } },
      data: { is_active: false },
    });

    return { updated: result.count };
  },

  async submit() {
    return { submitted: true };
  },


async listForm5BService(user: any, query: any) {

  const { skip, take, pageNumber, pageSize } = pageConfig({
    pageNumber: query.pageNumber,
    pageSize: query.pageSize,
    pageSizeLimit: user.role_id === 1 ? "100" : "50",
  });

  const whereCondition: Prisma.form4WhereInput = {};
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
  // else {

  //   whereCondition.uid = Number(user.uid);

  // }

  const total = await prisma.form4.count({ where: whereCondition });

  const forms = await prisma.form4.findMany({
    where: whereCondition,
    skip,
    take,
    orderBy: { id: "desc" },
  });

  if (!forms.length) {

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

  const form4Ids = forms.map(f => f.id);

  const societies = await prisma.form4_filed_soc_mem_count.findMany({
    where: { form4_id: { in: form4Ids } },
  });

  const societyIds = societies.map(s => s.id);

  
  const candidateCounts = await prisma.form5.groupBy({
    by: ["form4_filed_soc_id", "category_type", "is_active"],
    _count: true,
    where: {
      form4_filed_soc_id: { in: societyIds },
    },
  });

  
  const candidates = await prisma.form5.findMany({
    where: {
      form4_filed_soc_id: { in: societyIds },
    },
    select: {
      id: true,
      form4_filed_soc_id: true,
      member_name: true,
      aadhar_no: true,
      category_type: true,
      is_active: true,
    },
  });

  
  const countMap: any = {};

  candidateCounts.forEach(c => {

    if (!countMap[c.form4_filed_soc_id]) {
      countMap[c.form4_filed_soc_id] = {
        sc_st: { active: 0, stopped: 0 },
        women: { active: 0, stopped: 0 },
        general: { active: 0, stopped: 0 },
      };
    }

    const category = c.category_type;

    if (c.is_active) {
      countMap[c.form4_filed_soc_id][category].active = c._count;
    } else {
      countMap[c.form4_filed_soc_id][category].stopped = c._count;
    }

  });

  
  const candidateMap: Record<number, any> = {};

  candidates.forEach(c => {

    if (!candidateMap[c.form4_filed_soc_id]) {
      candidateMap[c.form4_filed_soc_id] = {
        active: [],
        stopped: [],
      };
    }

    const candidateData = {
      id: c.id,
      member_name: c.member_name,
      aadhar_no: c.aadhar_no,
      category_type: c.category_type,
    };

    if (c.is_active) {
      candidateMap[c.form4_filed_soc_id].active.push(candidateData);
    } else {
      candidateMap[c.form4_filed_soc_id].stopped.push(candidateData);
    }

  });

  const formatted = forms.map(f => {

    const socList = societies.filter(s => s.form4_id === f.id);

    const active_societies: any[] = [];
    const stopped_societies: any[] = [];

    socList.forEach(soc => {

      const map = countMap[soc.id] || {};

      const sc_st =
        (soc.declared_sc_st ?? 0) - (map.sc_st?.stopped ?? 0);

      const women =
        (soc.declared_women ?? 0) - (map.women?.stopped ?? 0);

      const general =
        (soc.declared_general ?? 0) - (map.general?.stopped ?? 0);

      const election_status = getElectionStatus(
        {
          sc_st: soc.rural_sc_st ?? 0,
          women: soc.rural_women ?? 0,
          general: soc.rural_general ?? 0,
        },
        { sc_st, women, general }
      );

      const societyData = {

        form4_filed_soc_id: soc.id,
        society_id: soc.society_id,
        society_name: cleanText(soc.society_name),

        election_status,

        rural: {
          sc_st: soc.rural_sc_st ?? 0,
          women: soc.rural_women ?? 0,
          general: soc.rural_general ?? 0,
          total: soc.rural_tot_voters ?? 0,
        },

        declared: {
          sc_st: soc.declared_sc_st ?? 0,
          women: soc.declared_women ?? 0,
          general: soc.declared_general ?? 0,
          total: soc.declared_tot_voters ?? 0,
        },

        remaining_after_stop: {
          sc_st,
          women,
          general,
          total: sc_st + women + general,
        },

        active_candidates:
          candidateMap[soc.id]?.active ?? [],

        stopped_candidates:
          candidateMap[soc.id]?.stopped ?? [],

      };

      if (soc.is_stopped) {
        stopped_societies.push(societyData);
      } else {
        active_societies.push(societyData);
      }

    });

    return {
      form4_id: f.id,
      uid: f.uid,
      department_id: f.department_id,
      district_id: f.district_id,
      zone_id: f.zone_id,
      active_societies,
      stopped_societies,
    };

  });

  return {
    data: formatted,
    pagination: {
      total,
      pageNumber,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    },
  };

}


};