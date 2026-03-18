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
): "QUALIFIED" | "UNQUALIFIED" | "UNOPPOSED" {

  const allEqual =
    rural.sc_st === final.sc_st &&
    rural.women === final.women &&
    rural.general === final.general;

  const anyGreater =
    final.sc_st > rural.sc_st ||
    final.women > rural.women ||
    final.general > rural.general;

  if (allEqual) return "UNOPPOSED";
  if (anyGreater) return "QUALIFIED";
  return "UNQUALIFIED";
}

export const Form6Service = {

async getBasePreview(uid: number) {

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

  // only active societies
  const societies = await prisma.form4_filed_soc_mem_count.findMany({
    where: {
      form4_id: form4.id,
      is_stopped: false,
    },
  });

  if (!societies.length) {
    return {
      department: null,
      district: null,
      zone: null,
      societies: [],
    };
  }

  const societyIds = societies.map(s => s.id);

  // only active candidates
  const members = await prisma.form5.findMany({
    where: {
      is_active: true,
      form4_filed_soc_id: {
        in: societyIds,
      },
    },
  });

  const [department, district, zone] = await Promise.all([

    form4.department_id
      ? prisma.department.findUnique({
          where: { id: form4.department_id },
          select: { id: true, name: true },
        })
      : null,

    form4.district_id
      ? prisma.district.findUnique({
          where: { id: form4.district_id },
          select: { id: true, name: true },
        })
      : null,

    form4.zone_id
      ? prisma.zone.findUnique({
          where: { id: form4.zone_id },
          select: { id: true, name: true },
        })
      : null,

  ]);

  const societyData = societies.map(soc => {

    const socMembers = members.filter(
      m => m.form4_filed_soc_id === soc.id
    );

    let sc_st = 0;
    let women = 0;
    let general = 0;

    socMembers.forEach(m => {

      if (m.category_type === "sc_st") sc_st++;
      if (m.category_type === "women") women++;
      if (m.category_type === "general") general++;

    });

    const election_status = getElectionStatus(
      {
        sc_st: soc.rural_sc_st ?? 0,
        women: soc.rural_women ?? 0,
        general: soc.rural_general ?? 0,
      },
      { sc_st, women, general }
    );

    return {

      form4_filed_soc_id: soc.id,
      society_id: soc.society_id,
      society_name: cleanText(soc.society_name),

      election_status,

      rural: {
        sc_st: soc.rural_sc_st ?? 0,
        women: soc.rural_women ?? 0,
        general: soc.rural_general ?? 0,
      },

      declared: {
        sc_st: soc.declared_sc_st ?? 0,
        women: soc.declared_women ?? 0,
        general: soc.declared_general ?? 0,
      },

      active_counts: {
        sc_st,
        women,
        general,
        total: sc_st + women + general,
      },

      members: socMembers.map(m => ({
        id: m.id,
        category_type: m.category_type,
        member_name: m.member_name,
        aadhar_no: m.aadhar_no,
      })),

    };

  });

  return {

    department: department
      ? { id: department.id, name: cleanText(department.name) }
      : null,

    district: district
      ? { id: district.id, name: cleanText(district.name) }
      : null,

    zone: zone
      ? { id: zone.id, name: cleanText(zone.name) }
      : null,

    societies: societyData,

  };

},


async simulatePreview(payload: any, uid: number) {

  const { form4_filed_soc_id, withdraw_member_ids } = payload;

  
  const society = await prisma.form4_filed_soc_mem_count.findFirst({
    where: {
      id: Number(form4_filed_soc_id),
      form4: { uid },
    },
  });

  if (!society) {
    throw new Error("Invalid society");
  }

  
  const members = await prisma.form5.findMany({
    where: {
      is_active: true,
      form4_filed_soc_id: society.id,
    },
  });

  
  let sc_st = 0,
    women = 0,
    general = 0;

  const memberPreview = members.map(m => {
    const withdrawn = withdraw_member_ids.includes(m.id);

    if (!withdrawn) {
      if (m.category_type === "sc_st") sc_st++;
      if (m.category_type === "women") women++;
      if (m.category_type === "general") general++;
    }

    return {
      id: m.id,
      category_type: m.category_type,
      member_name: m.member_name,
      aadhar_no: m.aadhar_no,
      withdrawn,
    };
  });

  const total = sc_st + women + general;

  
  const election_status = getElectionStatus(
    {
      sc_st: society.rural_sc_st ?? 0,
      women: society.rural_women ?? 0,
      general: society.rural_general ?? 0,
    },
    { sc_st, women, general }
  );

  
  return {
    society_id: society.society_id,
    society_name: society.society_name,
    remaining_counts: {
      sc_st,
      women,
      general,
      total,
    },
    election_status,
    members: memberPreview,
  };
},


async stopElection(payload: any, uid: number) {

  const { form6_id, form4_filed_soc_id, action, remark } = payload;

  const form6 = await prisma.form6.findFirst({
    where: { id: form6_id, uid },
  });
  if (!form6) throw new Error("Invalid Form6");

  const updated = await prisma.form6_society_decision.updateMany({
    where: {
      form6_id,
      form4_filed_soc_id,
    },
    data: {
      election_action: action,
      election_status: action === "STOP" ? "UNQUALIFIED" : null,
      remark: remark ?? null,
      updated_at: new Date(),
    },
  });

  if (!updated.count) {
    throw new Error("Society not found in Form6");
  }

  return {
    action,
    remark,
  };
}
,


async submitForm6(form6_id: number, uid: number) {

  const form6 = await prisma.form6.findFirst({
    where: { id: form6_id, uid },
  });
  if (!form6) throw new Error("Invalid Form6");

  // 🔴 REMOVED: one-time submit validation
  // if (form6.status === "SUBMITTED") {
  //   throw new Error("Form6 already submitted");
  // }

  await prisma.form6.update({
    where: { id: form6_id },
    data: {
      status: "SUBMITTED",
      submitted_at: new Date(),
    },
  });

  return { submitted: true };
}
,

async initForm6(uid: number) {

  const existingDraft = await prisma.form6.findFirst({
    where: {
      uid,
      status: "DRAFT",
    },
  });

  if (existingDraft) {
    return {
      form6_id: existingDraft.id,
      status: existingDraft.status,
      created_at: existingDraft.created_at,
    };
  }

  const user = await prisma.users.findUnique({
    where: { id: uid },
    select: {
      department_id: true,
      district_id: true,
      zone_id: true,
    },
  });

  if (!user) throw new Error("User not found");

  const form6 = await prisma.form6.create({
  data: {
    uid,
    department_id: user.department_id ?? null,
    district_id: user.district_id ?? null,
    zone_id: user.zone_id ? Number(user.zone_id) : null,
    status: "DRAFT",
  },
});

  // ✅ Load only active societies
  const societies = await prisma.form4_filed_soc_mem_count.findMany({
    where: {
      form4: { uid },
      is_stopped: false,
    },
    select: {
      id: true,
      society_id: true,
      society_name: true,
      rural_sc_st: true,
      rural_women: true,
      rural_general: true,
      declared_sc_st: true,
      declared_women: true,
      declared_general: true,
      election_status: true,
    },
  });

  if (societies.length) {

    await prisma.form6_society_decision.createMany({
      data: societies.map(s => ({

        form6_id: form6.id,
        form4_filed_soc_id: s.id,
        society_id: s.society_id ?? 0,
        society_name: s.society_name ?? null,

        election_action: "SHOW",

        election_status: s.election_status,

        final_sc_st_count: s.declared_sc_st ?? 0,
        final_women_count: s.declared_women ?? 0,
        final_general_count: s.declared_general ?? 0,

        final_total_count:
          (s.declared_sc_st ?? 0) +
          (s.declared_women ?? 0) +
          (s.declared_general ?? 0),

      })),
    });

  }

  return {
    form6_id: form6.id,
    status: form6.status,
    created_at: form6.created_at,
  };

}
,


async withdrawCandidate(payload: any, uid: number) {

  const { form6_id, form5_member_id, action } = payload;

  const form6 = await prisma.form6.findFirst({
    where: { id: form6_id, uid },
  });

  if (!form6) throw new Error("Invalid Form6");

  if (form6.status === "SUBMITTED") {
    throw new Error("Form6 already submitted");
  }

  const member = await prisma.form5.findFirst({
    where: {
      id: form5_member_id,
      is_active: true,
      form4_filed_soc_mem_count: {
        form4: { uid },
      },
    },
    include: {
      form4_filed_soc_mem_count: true,
    },
  });

  if (!member) {
    throw new Error("Invalid candidate");
  }

  const socId = member.form4_filed_soc_mem_count.id;

  
  const societyDecision = await prisma.form6_society_decision.findFirst({
    where: {
      form6_id,
      form4_filed_soc_id: socId,
    },
  });

  if (!societyDecision) {
    throw new Error("Society not found in Form6 decision");
  }

  await prisma.form6_candidate_event.create({
    data: {
      form6_id,
      form5_member_id,
      event_type: action,
      event_by: uid,
    },
  });

  const rural = member.form4_filed_soc_mem_count;

  const allMembers = await prisma.form5.findMany({
    where: {
      is_active: true,
      form4_filed_soc_id: socId,
    },
  });

  const events = await prisma.form6_candidate_event.findMany({
    where: {
      form6_id,
      form5_member_id: { in: allMembers.map(m => m.id) }, // performance improvement
    },
    orderBy: { event_at: "desc" },
  });

  const latestEventMap = new Map<number, any>();

  for (const e of events) {
    if (!latestEventMap.has(e.form5_member_id)) {
      latestEventMap.set(e.form5_member_id, e);
    }
  }

  let sc_st = 0;
  let women = 0;
  let general = 0;

  for (const m of allMembers) {

    const lastEvent = latestEventMap.get(m.id);

    const isWithdrawn = lastEvent?.event_type === "WITHDRAW";

    if (!isWithdrawn) {

      if (m.category_type === "sc_st") sc_st++;
      if (m.category_type === "women") women++;
      if (m.category_type === "general") general++;

    }

  }
  

  const total = sc_st + women + general;

  const election_status = getElectionStatus(
    {
      sc_st: rural.rural_sc_st ?? 0,
      women: rural.rural_women ?? 0,
      general: rural.rural_general ?? 0,
    },
    { sc_st, women, general }
  );

  await prisma.form6_society_decision.updateMany({
    where: {
      form6_id,
      form4_filed_soc_id: socId,
    },
    data: {
      final_sc_st_count: sc_st,
      final_women_count: women,
      final_general_count: general,
      final_total_count: total,
      election_status,
      updated_at: new Date(),
    },
  });

  return {
    form5_member_id,
    action,
    updated_counts: {
      sc_st,
      women,
      general,
      total,
    },
    election_status,
  };

}
,


 async listForm6Service(user: any, query: any) {

  const { skip, take, pageNumber, pageSize } = pageConfig({
    pageNumber: query.pageNumber,
    pageSize: query.pageSize,
    pageSizeLimit: user.role_id === 1 ? "100" : "50",
  });

  const whereCondition: Prisma.form6WhereInput = {
    status: "SUBMITTED",
  };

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

  const total = await prisma.form6.count({ where: whereCondition });

  const forms = await prisma.form6.findMany({
    where: whereCondition,
    skip,
    take,
    include: {
      form6_society_decision: true,
    },
    orderBy: { submitted_at: "desc" },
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

  const formatted = forms.map(form6 => ({
    form6: {
      id: form6.id,
      status: form6.status,
      submitted_at: form6.submitted_at,
    },

    department_id: form6.department_id,
    district_id: form6.district_id,
    zone_id: form6.zone_id,

    societies: form6.form6_society_decision.map(s => ({
      form4_filed_soc_id: s.form4_filed_soc_id,
      society_id: s.society_id,
      society_name: cleanText(s.society_name),
      election_action: s.election_action,
      election_status: s.election_status,
      final_counts: {
        sc_st: s.final_sc_st_count ?? 0,
        women: s.final_women_count ?? 0,
        general: s.final_general_count ?? 0,
        total: s.final_total_count ?? 0,
      },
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





};



