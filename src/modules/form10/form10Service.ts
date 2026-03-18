import prisma from "../../shared/prisma";
import {
  form9_status,
  form9_society_status,
  form10_status,
  form10_society_status,
  form10_candidate_status_status
} from "@prisma/client";
import { buildAccessFilter } from "../../utils/accessFilter";

export const Form10Service = {

  async getPreview(uid: number) {

    const user = await prisma.users.findUnique({
      where: { id: uid },
      select: { district_id: true }
    });

    if (!user?.district_id) {
      throw new Error("User district not found");
    }

    
    const form6 = await prisma.form6.findFirst({
      where: {
        district_id: user.district_id,
        status: "SUBMITTED"
      },
      orderBy: { id: "desc" }
    });

    if (!form6) {
      throw new Error("Form6 not found");
    }

    
    const form6Societies = await prisma.form6_society_decision.findMany({
      where: { form6_id: form6.id }
    });

    
    const latestForm10 = await prisma.form10.findFirst({
      where: { district_id: user.district_id },
      orderBy: { id: "desc" }
    });

    if (!latestForm10) {
      return {
        department_id: null,
        department_name: null,
        district_id: null,
        district_name: null,
        zone_id: null,
        zone_name: null,
        societies: []
      };
    }

    const [department, district, zone] = await Promise.all([
      latestForm10.department_id
        ? prisma.department.findUnique({ where: { id: latestForm10.department_id } })
        : null,
      latestForm10.district_id
        ? prisma.district.findUnique({ where: { id: latestForm10.district_id } })
        : null,
      latestForm10.zone_id
        ? prisma.zone.findUnique({ where: { id: latestForm10.zone_id } })
        : null
    ]);

    // BUILD FORM9 PRESIDENT WINNER MAP: form4_filed_soc_id -> president_form5_candidate_id
    // Read directly from form9_society.president_form5_candidate_id
    // (NOT from form9_candidate_status because submitForm9 sets POLL candidates to CONTESTING,
    //  overwriting the ELECTED status set during finalize)
    const presidentWinnerMap = new Map<number, number>();

    const form9 = await prisma.form9.findFirst({
      where: {
        district_id: user.district_id,
        status: form9_status.SUBMITTED
      },
      orderBy: { id: "desc" }
    });

    if (form9) {
      const form9Societies = await prisma.form9_society.findMany({
        where: {
          form9_id: form9.id,
          status: form9_society_status.FINALIZED
        },
        select: {
          form4_filed_soc_id: true,
          president_form5_candidate_id: true
        }
      });

      for (const s of form9Societies) {
        if (s.president_form5_candidate_id) {
          presidentWinnerMap.set(s.form4_filed_soc_id, s.president_form5_candidate_id);
        }
      }
    }

    
    const form10Societies = await prisma.form10_society.findMany({
      where: { form10_id: latestForm10.id }
    });

    const form10SocietyMap = new Map<number, typeof form10Societies[0]>();
    for (const s of form10Societies) {
      form10SocietyMap.set(s.form4_filed_soc_id, s);
    }

    const response: any[] = [];

    for (const soc of form6Societies) {

      const form10Soc = form10SocietyMap.get(soc.form4_filed_soc_id);
      if (!form10Soc) continue;

      // Skip FINALIZED UNOPPOSED (same as Form9)
      if (
        form10Soc.status === "FINALIZED" &&
        form10Soc.election_type === "UNOPPOSED"
      ) {
        continue;
      }

      const filedSoc = await prisma.form4_filed_soc_mem_count.findUnique({
        where: { id: soc.form4_filed_soc_id }
      });

      if (!filedSoc) continue;

      // GET FORM10 CANDIDATE STATUSES
      const candidateStatuses = await prisma.form10_candidate_status.findMany({
        where: { form10_society_id: form10Soc.id },
        select: { form5_member_id: true, status: true }
      });

      const statusMap = new Map<number, form10_candidate_status_status | null>();
      for (const s of candidateStatuses) {
        statusMap.set(s.form5_member_id, s.status ?? null);
      }

      // Exclude Form9 president winner from Form10 candidates
      const excludedPresidentId = presidentWinnerMap.get(soc.form4_filed_soc_id);

      // GET CANDIDATES — exclude the Form9 president winner
      const candidates = await prisma.form5.findMany({
        where: {
          form4_filed_soc_id: soc.form4_filed_soc_id,
          is_active: true,
          ...(excludedPresidentId ? { id: { not: excludedPresidentId } } : {})
        }
      });

      // REJECTED COUNTS
      const rejectedDiff = { sc_st: 0, women: 0, general: 0, total: 0 };
      for (const c of candidates) {
        if (statusMap.get(c.id) === form10_candidate_status_status.REJECTED) {
          if (c.category_type === "sc_st") rejectedDiff.sc_st++;
          else if (c.category_type === "women") rejectedDiff.women++;
          else rejectedDiff.general++;
          rejectedDiff.total++;
        }
      }

      const rejectedCounts = {
        sc_st: (soc.final_sc_st_count ?? 0) - rejectedDiff.sc_st,
        women: (soc.final_women_count ?? 0) - rejectedDiff.women,
        general: (soc.final_general_count ?? 0) - rejectedDiff.general,
        total: (soc.final_total_count ?? 0) - rejectedDiff.total
      };

      // WITHDRAWN COUNTS
      const withdrawnDiff = { sc_st: 0, women: 0, general: 0, total: 0 };
      for (const c of candidates) {
        if (statusMap.get(c.id) === form10_candidate_status_status.WITHDRAWN) {
          if (c.category_type === "sc_st") withdrawnDiff.sc_st++;
          else if (c.category_type === "women") withdrawnDiff.women++;
          else withdrawnDiff.general++;
          withdrawnDiff.total++;
        }
      }

      const withdrawnCounts = {
        sc_st: rejectedCounts.sc_st - withdrawnDiff.sc_st,
        women: rejectedCounts.women - withdrawnDiff.women,
        general: rejectedCounts.general - withdrawnDiff.general,
        total: rejectedCounts.total - withdrawnDiff.total
      };

      // VISIBLE CANDIDATES
      const visibleCandidates = candidates.filter(c => {
        const status = statusMap.get(c.id);
        return (
          status !== form10_candidate_status_status.REJECTED &&
          status !== form10_candidate_status_status.WITHDRAWN &&
          status !== form10_candidate_status_status.NOT_SELECTED
        );
      });

      const isFinalized = form10Soc.status === "FINALIZED";
      const isFinalizedPoll = isFinalized && form10Soc.election_type === "POLL";

      response.push({
        form10_society_id: form10Soc.id,
        form4_filed_soc_id: filedSoc.id,
        society_id: filedSoc.society_id,
        society_name: filedSoc.society_name,
        election_action: soc.election_action,
        election_type: form10Soc.election_type ?? null,
        is_finalized: isFinalized,
        editable: !isFinalizedPoll,
        can_unopposed: !isFinalized,
        vice_president_form5_candidate_id: form10Soc.vice_president_form5_candidate_id ?? null,

        final_counts: {
          sc_st: soc.final_sc_st_count ?? 0,
          women: soc.final_women_count ?? 0,
          general: soc.final_general_count ?? 0,
          total: soc.final_total_count ?? 0
        },

        rejected_counts: rejectedCounts,
        withdrawn_counts: withdrawnCounts,

        candidates: visibleCandidates.map(c => ({
          form5_member_id: c.id,
          member_name: c.member_name,
          aadhar_no: c.aadhar_no,
          category_type: c.category_type,
          is_elected: statusMap.get(c.id) === form10_candidate_status_status.ELECTED
        }))
      });
    }

    return {
      department_id: latestForm10.department_id,
      department_name: department?.name ?? null,
      district_id: latestForm10.district_id,
      district_name: district?.name ?? null,
      zone_id: latestForm10.zone_id,
      zone_name: zone?.name ?? null,
      societies: response
    };
  },

  async init(uid: number) {
    return prisma.$transaction(async (tx) => {

      const user = await tx.users.findUnique({
        where: { id: uid },
        select: {
          district_id: true,
          department_id: true,
          zone_id: true
        }
      });

      if (!user?.district_id) {
        throw new Error("User district not found");
      }

      const existingDraft = await tx.form10.findFirst({
        where: {
          district_id: user.district_id,
          status: "DRAFT"
        }
      });

      if (existingDraft) {
        return { form10_id: existingDraft.id };
      }

      // Require Form9 submitted first
      const form9 = await tx.form9.findFirst({
        where: {
          district_id: user.district_id,
          status: form9_status.SUBMITTED
        },
        orderBy: { id: "desc" }
      });

      if (!form9) {
        throw new Error("Form9 must be submitted first");
      }

      // Use Form6 societies as source (same as Form9)
      const form6 = await tx.form6.findFirst({
        where: {
          district_id: user.district_id,
          status: "SUBMITTED"
        },
        orderBy: { id: "desc" }
      });

      if (!form6) {
        throw new Error("No submitted Form6 found for this district");
      }

      const form6Societies = await tx.form6_society_decision.findMany({
        where: { form6_id: form6.id },
        select: { form4_filed_soc_id: true }
      });

      if (!form6Societies.length) {
        throw new Error("No eligible societies available for Form10");
      }

      const form10 = await tx.form10.create({
        data: {
          uid,
          department_id: user.department_id ?? null,
          district_id: user.district_id,
          zone_id: user.zone_id ? Number(user.zone_id) : null,
          status: "DRAFT"
        }
      });

      await tx.form10_society.createMany({
        data: form6Societies.map((soc) => ({
          form10_id: form10.id,
          form4_filed_soc_id: soc.form4_filed_soc_id,
          status: "DRAFT"
        }))
      });

      return { form10_id: form10.id };
    });
  },

  async rejectCandidates(payload: any, uid: number) {
    return prisma.$transaction(async (tx) => {

      const society = await tx.form10_society.findUnique({
        where: { id: payload.form10_society_id }
      });
      if (!society) throw new Error("Form10 society not found");

      if (!payload.candidates || payload.candidates.length === 0) {
        return true;
      }

      for (const c of payload.candidates) {
        await tx.form10_candidate_status.upsert({
          where: {
            form10_society_id_form5_member_id: {
              form10_society_id: payload.form10_society_id,
              form5_member_id: c.form5_member_id
            }
          },
          update: {
            status: form10_candidate_status_status.REJECTED,
            remarks: c.remarks ?? null
          },
          create: {
            form10_society_id: payload.form10_society_id,
            form5_member_id: c.form5_member_id,
            status: form10_candidate_status_status.REJECTED,
            remarks: c.remarks ?? null
          }
        });
      }

      return true;
    });
  },

  async withdrawCandidates(payload: any, uid: number) {
    return prisma.$transaction(async (tx) => {

      const society = await tx.form10_society.findUnique({
        where: { id: payload.form10_society_id }
      });

      if (!society) throw new Error("Form10 society not found");

      if (!payload.candidates || payload.candidates.length === 0) {
        return true;
      }

      for (const c of payload.candidates) {
        await tx.form10_candidate_status.upsert({
          where: {
            form10_society_id_form5_member_id: {
              form10_society_id: payload.form10_society_id,
              form5_member_id: c.form5_member_id
            }
          },
          update: {
            status: form10_candidate_status_status.WITHDRAWN,
            remarks: c.remarks ?? null
          },
          create: {
            form10_society_id: payload.form10_society_id,
            form5_member_id: c.form5_member_id,
            status: form10_candidate_status_status.WITHDRAWN,
            remarks: c.remarks ?? null
          }
        });
      }

      return true;
    });
  },

  async finalizeSociety(payload: any, uid: number) {
    return prisma.$transaction(async (tx) => {

      const society = await tx.form10_society.findUnique({
        where: { id: payload.form10_society_id }
      });
      if (!society) throw new Error("Invalid society");

      if (!payload.vice_president_form5_candidate_id) {
        throw new Error("Vice-President (winner) must be selected");
      }

      await tx.form10_society.update({
        where: { id: payload.form10_society_id },
        data: {
          election_type: payload.election_type,
          vice_president_form5_candidate_id: payload.vice_president_form5_candidate_id,
          status: "FINALIZED"
        }
      });

      const candidates = await tx.form5.findMany({
        where: {
          form4_filed_soc_id: society.form4_filed_soc_id,
          is_active: true
        },
        select: { id: true }
      });

      for (const c of candidates) {
        const status =
          c.id === payload.vice_president_form5_candidate_id
            ? form10_candidate_status_status.ELECTED
            : form10_candidate_status_status.NOT_SELECTED;

        await tx.form10_candidate_status.upsert({
          where: {
            form10_society_id_form5_member_id: {
              form10_society_id: payload.form10_society_id,
              form5_member_id: c.id
            }
          },
          update: { status },
          create: {
            form10_society_id: payload.form10_society_id,
            form5_member_id: c.id,
            status
          }
        });
      }

      return true;
    });
  },

  async submitForm10(form10_id: number, uid: number) {
    return prisma.$transaction(async (tx) => {

      const pending = await tx.form10_society.findMany({
        where: {
          form10_id,
          status: { not: "FINALIZED" }
        }
      });

      if (pending.length) {
        throw new Error("All societies must be finalized");
      }

      const invalid = await tx.form10_society.findMany({
        where: {
          form10_id,
          election_type: "UNOPPOSED",
          vice_president_form5_candidate_id: null
        }
      });

      if (invalid.length) {
        throw new Error("Vice-President must be selected for all UNOPPOSED societies");
      }

      const societies = await tx.form10_society.findMany({
        where: { form10_id },
        select: {
          id: true,
          form4_filed_soc_id: true,
          vice_president_form5_candidate_id: true,
          election_type: true
        }
      });

      for (const soc of societies) {
        const candidates = await tx.form5.findMany({
          where: {
            form4_filed_soc_id: soc.form4_filed_soc_id,
            is_active: true
          },
          select: { id: true }
        });

        for (const c of candidates) {
          let status: form10_candidate_status_status;

          if (soc.election_type === "UNOPPOSED") {
            status =
              c.id === soc.vice_president_form5_candidate_id
                ? form10_candidate_status_status.ELECTED
                : form10_candidate_status_status.LOST;
          } else {
            status = form10_candidate_status_status.CONTESTING;
          }

          await tx.form10_candidate_status.upsert({
            where: {
              form10_society_id_form5_member_id: {
                form10_society_id: soc.id,
                form5_member_id: c.id
              }
            },
            update: { status },
            create: {
              form10_society_id: soc.id,
              form5_member_id: c.id,
              status
            }
          });
        }
      }

      await tx.form10.update({
        where: { id: form10_id },
        data: { status: form10_status.SUBMITTED }
      });

      return true;
    });
  },

  async listForm10(user: any, query: any) {

  const whereCondition: any = {
    status: form10_status.SUBMITTED
  };

  Object.assign(whereCondition, buildAccessFilter(user));

 
  if (user.role_id === 1) {

    if (query.department_id)
      whereCondition.department_id = Number(query.department_id);

    if (query.district_id)
      whereCondition.district_id = Number(query.district_id);

    if (query.zone_id)
      whereCondition.zone_id = Number(query.zone_id);

  }
  //  else {
    
  //   whereCondition.uid = Number(user.id);
  // }

  const form10List = await prisma.form10.findMany({
    where: whereCondition,
    orderBy: { id: "desc" }
  });

  if (!form10List.length) return [];

  const result: any[] = [];

  for (const form10 of form10List) {

    const societies = await prisma.form10_society.findMany({
      where: {
        form10_id: form10.id,
        status: form10_society_status.FINALIZED
      },
      include: {
        form4_filed_soc_mem_count: {
          select: {
            society_id: true,
            society_name: true
          }
        },
        form5: {
          select: {
            id: true,
            member_name: true,
            aadhar_no: true,
            category_type: true
          }
        }
      }
    });

    const [department, district, zone] = await Promise.all([
      form10.department_id
        ? prisma.department.findUnique({ where: { id: form10.department_id } })
        : null,
      form10.district_id
        ? prisma.district.findUnique({ where: { id: form10.district_id } })
        : null,
      form10.zone_id
        ? prisma.zone.findUnique({ where: { id: Number(form10.zone_id) } })
        : null
    ]);

    result.push({
      form10_id: form10.id,

      department,
      district,
      zone,

      societies: societies.map(s => ({
        form10_society_id: s.id,
        society_id: s.form4_filed_soc_mem_count.society_id,
        society_name: s.form4_filed_soc_mem_count.society_name,
        election_type: s.election_type,

        vice_president_winner: s.form5
          ? {
              form5_member_id: s.form5.id,
              member_name: s.form5.member_name,
              aadhar_no: s.form5.aadhar_no,
              category_type: s.form5.category_type
            }
          : null
      }))
    });
  }

  return result;
}

};