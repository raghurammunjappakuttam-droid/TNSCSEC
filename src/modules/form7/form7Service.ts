import prisma from "../../shared/prisma";
import { buildAccessFilter } from "../../utils/accessFilter";

function cleanText(text?: string | null) {
  if (!text) return text;
  return text.replace(/[\r\n]+/g, " ").trim();
}

export const Form7Service = {

async getPreview(uid: number) {

  const user = await prisma.users.findUnique({
    where: { id: uid },
    select: { district_id: true }
  });

  if (!user?.district_id) {
    throw new Error("District not mapped to user");
  }

  const district = await prisma.district.findUnique({
    where: { id: user.district_id },
    select: { id: true, name: true }
  });

  const form6 = await prisma.form6.findFirst({
    where: { uid, status: "SUBMITTED" }
  });

  if (!form6) {
    throw new Error("Form6 not submitted");
  }

  // Get all Form6 societies
  // const societies = await prisma.form6_society_decision.findMany({
  //   where: { form6_id: form6.id }
  // }); 
  const societies = await prisma.form6_society_decision.findMany({
  where: { 
    form6_id: form6.id,
    election_action: "SHOW",     
    election_status: "QUALIFIED"  
  }
});

  if (!societies.length) {
    return {
      district: {
        id: district?.id ?? null,
        name: cleanText(district?.name) ?? null
      },
      societies: []
    };
  }

  const result = [];

  for (const s of societies) {

    
    const rural = await prisma.form4_filed_soc_mem_count.findUnique({
      where: { id: s.form4_filed_soc_id }
    });

    const ruralSc = rural?.rural_sc_st ?? 0;
    const ruralW = rural?.rural_women ?? 0;
    const ruralG = rural?.rural_general ?? 0;

    
    const members = await prisma.form5.findMany({
      where: {
        is_active: true,
        form4_filed_soc_id: s.form4_filed_soc_id
      }
    });

    
    const events = await prisma.form6_candidate_event.findMany({
      where: { form6_id: form6.id },
      orderBy: { event_at: "desc" }
    });

    const latestEventMap = new Map();

    for (const e of events) {
      if (!latestEventMap.has(e.form5_member_id)) {
        latestEventMap.set(e.form5_member_id, e);
      }
    }

    
    let sc_st = 0;
    let women = 0;
    let general = 0;

    for (const m of members) {
      const lastEvent = latestEventMap.get(m.id);
      const isWithdrawn = lastEvent?.event_type === "WITHDRAW";

      if (!isWithdrawn) {
        if (m.category_type === "sc_st") sc_st++;
        if (m.category_type === "women") women++;
        if (m.category_type === "general") general++;
      }
    }

    
    const scEligible = sc_st > ruralSc;
    const womenEligible = women > ruralW;
    const generalEligible = general > ruralG;

   
    if (!scEligible && !womenEligible && !generalEligible) {
      continue;
    }

    result.push({
      society_id: s.society_id,
      society_name: cleanText(s.society_name),

      form3_total: 0,

      rural: {
        sc_st: ruralSc,
        women: ruralW,
        general: ruralG,
        total_voters: rural?.rural_tot_voters ?? 0
      },

      declared: {
        sc_st,
        women,
        general
      },

      qualified_categories: {
        sc_st: {
          eligible: scEligible,
          count: scEligible ? sc_st : 0
        },
        women: {
          eligible: womenEligible,
          count: womenEligible ? women : 0
        },
        general: {
          eligible: generalEligible,
          count: generalEligible ? general : 0
        }
      }
    });
  }

  return {
    district: {
      id: district?.id ?? null,
      name: cleanText(district?.name) ?? null
    },
    societies: result
  };
},


  
 async submitForm7(payload: any, uid: number) {

  
  const user = await prisma.users.findUnique({
    where: { id: uid },
    select: { district_id: true }
  });

  if (!user?.district_id) {
    throw new Error("District not mapped to user");
  }

  
  const form6 = await prisma.form6.findFirst({
    where: {
      uid,
      status: "SUBMITTED"
    }
  });

  if (!form6) {
    throw new Error("Form6 not submitted");
  }

  
  if (!Array.isArray(payload.societies) || payload.societies.length === 0) {
    throw new Error("At least one society is required");
  }

  
  const form7 = await prisma.form7.create({
    data: {
      district_id: user.district_id
    }
  });

  
  const societyRows = payload.societies.map((s: any) => {

    return {
      form7_id: form7.id,

      society_id: s.society_id,
      society_name: s.society_name,

      final_sc_st_count: s.final_sc_st_count ?? 0,
      final_women_count: s.final_women_count ?? 0,
      final_general_count: s.final_general_count ?? 0,

      form3_total: s.form3_total ?? 0,
      casted_votes_count: s.casted_votes_count ?? 0,
      voting_percentage: s.voting_percentage ?? 0,

      ballot_box_count: s.ballot_box_count ?? 0,
      stamp_count: s.stamp_count ?? 0,
      polling_stations_count: s.polling_stations_count ?? 0,
      election_officers_count: s.election_officers_count ?? 0,

      polling_suspension_count: s.polling_suspension_count
    };
  });

  
  await prisma.form7_societies.createMany({
    data: societyRows
  });

  
  return {
    form7_id: form7.id,
    district_id: user.district_id,
    societies_count: societyRows.length,
    status: "FORM7_SUBMITTED"
  };
},



async listForm7(user: any, query: any) {

  const whereCondition: any = {};

  // ADMIN
  if (user.role_id === 1) {

    if (query.department_id) {
      whereCondition.department_id = Number(query.department_id);
    }

    if (query.district_id) {
      whereCondition.district_id = Number(query.district_id);
    }

  }

  // JRCS
  else if (user.role_id === 4 || user.role_id === 19) {

    whereCondition.department_id = user.departmentId;
    whereCondition.district_id = user.districtId;

    if (user.zoneIds && user.zoneIds.length) {
      whereCondition.zone_id = {
        in: user.zoneIds
      };
    }

  }

  // NORMAL USER
  else {

    const currentUser = await prisma.users.findUnique({
      where: { id: Number(user.id) },
      select: { district_id: true }
    });

    if (!currentUser?.district_id) {
      throw new Error("District not mapped to user");
    }

    whereCondition.district_id = currentUser.district_id;

  }

  const forms = await prisma.form7.findMany({
    where: whereCondition,
    orderBy: { id: "desc" }
  });

  if (!forms.length) return [];

  const response = [];

  for (const form of forms) {

    const district = await prisma.district.findUnique({
      where: { id: form.district_id },
      select: { id: true, name: true }
    });

    const submittedRows = await prisma.form7_societies.findMany({
      where: { form7_id: form.id }
    });

    const societyIds = submittedRows.map(s => s.society_id);

    const ruralRows = await prisma.form4_filed_soc_mem_count.findMany({
      where: {
        society_id: { in: societyIds }
      }
    });

    const ruralMap = new Map(
      ruralRows.map(r => [r.society_id, r])
    );

    // 🔵 Collect zone ids
    const zoneIds = [...new Set(
      ruralRows.map(r => r.form4_id).filter(Boolean)
    )];

    const zones = await prisma.zone.findMany({
      where: { id: { in: zoneIds } },
      select: { id: true, name: true }
    });

    const zoneMap = Object.fromEntries(
      zones.map(z => [z.id, cleanText(z.name)])
    );

    const societies = submittedRows.map(s => {

      const rural = ruralMap.get(s.society_id);

      const ruralSc = rural?.rural_sc_st ?? 0;
      const ruralW = rural?.rural_women ?? 0;
      const ruralG = rural?.rural_general ?? 0;

      const decSc = s.final_sc_st_count ?? 0;
      const decW = s.final_women_count ?? 0;
      const decG = s.final_general_count ?? 0;

      return {
        society_id: s.society_id,
        society_name: cleanText(s.society_name),

        zone_id: rural?.form4_id ?? null,
        zone_name: rural?.form4_id ? zoneMap[rural.form4_id] : null,

        form3_total: s.form3_total ?? 0,

        rural: {
          sc_st: ruralSc,
          women: ruralW,
          general: ruralG,
          total_voters: rural?.rural_tot_voters ?? 0
        },

        declared: {
          sc_st: decSc,
          women: decW,
          general: decG
        },

        qualified_categories: {
          sc_st: {
            eligible: decSc > ruralSc,
            count: decSc > ruralSc ? decSc : 0
          },
          women: {
            eligible: decW > ruralW,
            count: decW > ruralW ? decW : 0
          },
          general: {
            eligible: decG > ruralG,
            count: decG > ruralG ? decG : 0
          }
        },

        submitted_data: {
          casted_votes_count: s.casted_votes_count,
          voting_percentage: s.voting_percentage,
          ballot_box_count: s.ballot_box_count,
          stamp_count: s.stamp_count,
          polling_stations_count: s.polling_stations_count,
          election_officers_count: s.election_officers_count,
          polling_suspension_count: s.polling_suspension_count
        }
      };
    });

    response.push({
      form7_id: form.id,
      district: district
        ? { id: district.id, name: cleanText(district.name) }
        : null,
      submitted: true,
      societies
    });
  }

  return response;
}




};
