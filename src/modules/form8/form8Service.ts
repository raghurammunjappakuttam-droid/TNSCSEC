import prisma from "../../shared/prisma";
import { buildAccessFilter } from "../../utils/accessFilter";

type CategoryKey = "SC_ST" | "WOMEN" | "GENERAL";
const CATEGORIES: CategoryKey[] = ["SC_ST", "WOMEN", "GENERAL"];

export const Form8Service = {

  async getPreview(uid: number) {
    const toCategory = (v: string): "SC_ST" | "WOMEN" | "GENERAL" => {
      if (v === "sc_st") return "SC_ST";
      if (v === "women") return "WOMEN";
      return "GENERAL";
    };

    const user = await prisma.users.findUnique({ where: { id: uid }, select: { district_id: true } });
    if (!user?.district_id) throw new Error("User district not found");

    const form6 = await prisma.form6.findFirst({ where: { uid, status: "SUBMITTED" }, orderBy: { id: "desc" } });
    if (!form6) throw new Error("Form6 not submitted");

    const form6Societies = await prisma.form6_society_decision.findMany({
      where: { form6_id: form6.id, election_action: "SHOW" },
      select: { society_id: true, form4_filed_soc_id: true, final_sc_st_count: true, final_women_count: true, final_general_count: true }
    });

    const form6Map = new Map<number, typeof form6Societies[0]>();
    form6Societies.forEach(s => form6Map.set(s.society_id, s));

    const filedRows = await prisma.form4_filed_soc_mem_count.findMany({ where: { id: { in: form6Societies.map(s => s.form4_filed_soc_id) } } });
    const filedMap = new Map<number, typeof filedRows[0]>();
    filedRows.forEach(f => filedMap.set(f.id, f));

    const form7Rows = await prisma.form7_societies.findMany({ where: { form7: { district_id: user.district_id } }, orderBy: { id: "desc" } });
    const form7Map = new Map<number, typeof form7Rows[0]>();
    for (const r of form7Rows) { if (!form7Map.has(r.society_id)) form7Map.set(r.society_id, r); }

    const events = await prisma.form6_candidate_event.findMany({ where: { form6_id: form6.id }, orderBy: { event_at: "desc" } });
    const latestEventByMember = new Map<number, string>();
    for (const e of events) { if (!latestEventByMember.has(e.form5_member_id)) latestEventByMember.set(e.form5_member_id, e.event_type); }
    const withdrawnIds = new Set<number>();
    for (const [memberId, eventType] of latestEventByMember.entries()) { if (eventType === "WITHDRAW") withdrawnIds.add(memberId); }

    const members = await prisma.form5.findMany({ where: { is_active: true, form4_filed_soc_id: { in: filedRows.map(f => f.id) } } });
    const memberMap: Record<number, any> = {};
    for (const m of members) {
      if (withdrawnIds.has(m.id)) continue;
      if (!memberMap[m.form4_filed_soc_id]) memberMap[m.form4_filed_soc_id] = { SC_ST: [], WOMEN: [], GENERAL: [] };
      memberMap[m.form4_filed_soc_id][toCategory(m.category_type)].push({ form5_member_id: m.id, member_name: m.member_name, aadhar_no: m.aadhar_no });
    }

    const polled_societies = [];
    const stopped_52_18 = [];
    const stopped_52A_6 = [];

    for (const s of form7Map.values()) {
      const base = { form7_society_id: s.id, society_id: s.society_id, society_name: s.society_name, casted_votes_count: s.casted_votes_count ?? 0, polling_suspension_count: s.polling_suspension_count };
      if (s.polling_suspension_count === "RULE_52_18") { stopped_52_18.push(base); continue; }
      if (s.polling_suspension_count === "RULE_52A_6") { stopped_52A_6.push(base); continue; }
      if (s.polling_suspension_count === "NO_ISSUES") {
        const f6 = form6Map.get(s.society_id);
        if (!f6) continue;
        const rural = filedMap.get(f6.form4_filed_soc_id);
        polled_societies.push({
          ...base,
          rural: { sc_st: rural?.rural_sc_st ?? 0, women: rural?.rural_women ?? 0, general: rural?.rural_general ?? 0 },
          declared: { sc_st: f6.final_sc_st_count ?? 0, women: f6.final_women_count ?? 0, general: f6.final_general_count ?? 0 },
          members: memberMap[f6.form4_filed_soc_id] ?? { SC_ST: [], WOMEN: [], GENERAL: [] }
        });
      }
    }

    return { polled_societies, stopped_elections: { RULE_52_18: stopped_52_18, RULE_52A_6: stopped_52A_6 } };
  },

  async checkboxPreview(payload: any, uid: number) {
    const result: any[] = [];
    if (!payload.societies?.length) return result;

    for (const soc of payload.societies) {
      const form7Soc = await prisma.form7_societies.findUnique({ where: { id: soc.form7_society_id } });
      if (!form7Soc) throw new Error("Invalid Form7 society");
      if (form7Soc.polling_suspension_count !== "NO_ISSUES") throw new Error("Society not eligible");

      
      const filed = await prisma.form4_filed_soc_mem_count.findFirst({
        where: { society_id: form7Soc.society_id, form4: { uid } },
        orderBy: { id: "desc" }
      });
      if (!filed) throw new Error(`Filed society not found for ${form7Soc.society_name}`);

      const rural: Record<CategoryKey, number> = { SC_ST: filed.rural_sc_st ?? 0, WOMEN: filed.rural_women ?? 0, GENERAL: filed.rural_general ?? 0 };
      const declared: Record<CategoryKey, number> = { SC_ST: filed.declared_sc_st ?? 0, WOMEN: filed.declared_women ?? 0, GENERAL: filed.declared_general ?? 0 };

      
      const electionCategories = CATEGORIES.filter(cat => declared[cat] > rural[cat]);

      const selected: Record<string, any[]> = { SC_ST: [], WOMEN: [], GENERAL: [] };
      const rejected: any[] = [];

      for (const cat of electionCategories) {
        const categoryWinners = soc.winners?.[cat] ?? [];
        for (const w of categoryWinners) {
          const lastEvent = await prisma.form6_candidate_event.findFirst({ where: { form5_member_id: w.form5_member_id }, orderBy: { event_at: "desc" } });
          if (lastEvent?.event_type === "WITHDRAW") {
            rejected.push({ form5_member_id: w.form5_member_id, category_type: cat, reason: "WITHDRAWN" });
            continue;
          }
          selected[cat].push({ form5_member_id: w.form5_member_id });
        }
        if (selected[cat].length > rural[cat]) throw new Error(`Seat exceeded for ${cat} in ${form7Soc.society_name}`);
      }

      result.push({ form7_society_id: soc.form7_society_id, society_name: form7Soc.society_name, election_categories: electionCategories, seat_limit: rural, rural, declared, selected, rejected });
    }
    return result;
  },

 async submitForm8(payload: any, uid: number) {
  return prisma.$transaction(async (tx) => {

    const user = await tx.users.findUnique({
      where: { id: uid },
      select: {
        department_id: true,
        district_id: true,
        zone_id: true
      }
    });

    if (!user?.district_id)
      throw new Error("User district not found");

    const district = await tx.district.findUnique({
      where: { id: user.district_id },
      select: { name: true }
    });

    
    const form8 = await tx.form8.create({
      data: {
        uid,                                   
        department_id: user.department_id,     
        district_id: user.district_id,
        zone_id: user.zone_id
          ? Number(user.zone_id)
          : null,
        district_name: district?.name ?? ""
      }
    });

    for (const soc of payload.societies) {

      const { form7_society_id, polling_details, winners } = soc;

      const form7Soc =
        await tx.form7_societies.findUnique({
          where: { id: form7_society_id }
        });

      if (!form7Soc)
        throw new Error("Invalid Form7 society");

      const filedSoc =
        await tx.form4_filed_soc_mem_count.findFirst({
          where: {
            society_id: form7Soc.society_id,
            form4: { uid }
          },
          orderBy: { id: "desc" }
        });

      if (!filedSoc)
        throw new Error("Filed society not found");

      const rural = {
        SC_ST: filedSoc.rural_sc_st ?? 0,
        WOMEN: filedSoc.rural_women ?? 0,
        GENERAL: filedSoc.rural_general ?? 0
      };

      const declared = {
        SC_ST: filedSoc.declared_sc_st ?? 0,
        WOMEN: filedSoc.declared_women ?? 0,
        GENERAL: filedSoc.declared_general ?? 0
      };

      for (const category of CATEGORIES) {

        const isElection =
          declared[category] > rural[category];

        const selectedCount =
          winners[category]?.length ?? 0;

        if (isElection) {
          if (selectedCount !== rural[category]) {
            throw new Error(
              `Must select exactly ${rural[category]} winner(s) for ${category}`
            );
          }
        } else {
          if (selectedCount !== 0) {
            throw new Error(
              `No winners allowed for ${category}`
            );
          }
        }
      }

      await tx.form8_polling_details.create({
        data: {
          form8_id: form8.id,
          form7_society_id,
          ballot_votes_at_counting:
            polling_details.ballot_votes_at_counting,
          valid_votes: polling_details.valid_votes,
          invalid_votes: polling_details.invalid_votes,
          remarks: polling_details.remarks ?? null
        }
      });

      for (const category of CATEGORIES) {
        if (!(declared[category] > rural[category]))
          continue;

        for (const w of winners[category]) {
          await tx.form8_final_result.create({
            data: {
              form8_id: form8.id,
              form7_society_id,
              form5_member_id: w.form5_member_id,
              category_type: category
            }
          });
        }
      }
    }

    return {
      form8_id: form8.id,
      societies_count: payload.societies.length
    };
  });
},

async listForm8(user: any, query: any) {

  const normalize = (v: string) =>
    v.replace("_", "").toUpperCase();

  const whereCondition: any = {};

  Object.assign(whereCondition, buildAccessFilter(user));

 
  if (user.role_id === 1) {

    if (query.department_id)
      whereCondition.department_id = Number(query.department_id);

    if (query.district_id)
      whereCondition.district_id = Number(query.district_id);

    if (query.zone_id)
      whereCondition.zone_id = Number(query.zone_id);

  } 
  // else {

    
  //   whereCondition.uid = Number(user.id);
  // }

  const form8List = await prisma.form8.findMany({
    where: whereCondition,
    orderBy: { id: "desc" }
  });

  if (!form8List.length) return [];

  const result: any[] = [];

  for (const form8 of form8List) {

    const pollingRows =
      await prisma.form8_polling_details.findMany({
        where: { form8_id: form8.id },
        include: { form7_societies: true }
      });

    const societies: any[] = [];

    for (const ps of pollingRows) {

      const soc = ps.form7_societies;

      const filed =
        await prisma.form4_filed_soc_mem_count.findFirst({
          where: { society_id: soc.society_id },
          orderBy: { id: "desc" }
        });

      if (!filed) continue;

      const rural = {
        SC_ST: filed.rural_sc_st ?? 0,
        WOMEN: filed.rural_women ?? 0,
        GENERAL: filed.rural_general ?? 0
      };

      const declared = {
        SC_ST: filed.declared_sc_st ?? 0,
        WOMEN: filed.declared_women ?? 0,
        GENERAL: filed.declared_general ?? 0
      };

      const allCandidates =
        await prisma.form5.findMany({
          where: {
            form4_filed_soc_id: filed.id,
            is_active: true
          }
        });

      const events =
        await prisma.form6_candidate_event.findMany({
          where: {
            form5_member_id: {
              in: allCandidates.map(c => c.id)
            }
          },
          orderBy: { event_at: "desc" }
        });

      const latestEvent = new Map<number, string>();
      for (const e of events) {
        if (!latestEvent.has(e.form5_member_id))
          latestEvent.set(e.form5_member_id, e.event_type);
      }

      const validCandidates =
        allCandidates.filter(
          c => latestEvent.get(c.id) !== "WITHDRAW"
        );

      const winnersData =
        await prisma.form8_final_result.findMany({
          where: {
            form8_id: form8.id,
            form7_society_id: soc.id
          }
        });

      const categories: any[] = [];

      for (const cat of CATEGORIES) {

        const isElection =
          declared[cat] > rural[cat];

        let winners;

        if (isElection) {

          const selectedIds =
            winnersData
              .filter(w => w.category_type === cat)
              .map(w => w.form5_member_id);

          winners =
            validCandidates.filter(
              c => selectedIds.includes(c.id)
            );

        } else {

          winners =
            validCandidates.filter(
              c =>
                normalize(c.category_type) ===
                normalize(cat)
            );
        }

        categories.push({
          category: cat,
          election: isElection,
          seat_limit: rural[cat],
          declared_count: declared[cat],
          winners: winners.map(w => ({
            form5_member_id: w.id,
            member_name: w.member_name,
            aadhar_no: w.aadhar_no
          }))
        });
      }

      societies.push({
        society_id: soc.society_id,
        society_name: soc.society_name,
        casted_votes_count: soc.casted_votes_count ?? 0,
        polling_details: {
          ballot_votes_at_counting: ps.ballot_votes_at_counting,
          valid_votes: ps.valid_votes,
          invalid_votes: ps.invalid_votes,
          remarks: ps.remarks
        },
        rural,
        declared,
        categories
      });
    }

   
    const [department, district, zone] = await Promise.all([
      form8.department_id
        ? prisma.department.findUnique({
            where: { id: form8.department_id }
          })
        : null,

      form8.district_id
        ? prisma.district.findUnique({
            where: { id: form8.district_id }
          })
        : null,

      form8.zone_id
        ? prisma.zone.findUnique({
            where: { id: Number(form8.zone_id) }
          })
        : null
    ]);

    result.push({
      form8_id: form8.id,

      department_id: form8.department_id,
      department_name: department?.name ?? null,

      district_id: form8.district_id,
      district_name: district?.name ?? null,

      zone_id: form8.zone_id,
      zone_name: zone?.name ?? null,

      societies
    });
  }

  return result;
}
};