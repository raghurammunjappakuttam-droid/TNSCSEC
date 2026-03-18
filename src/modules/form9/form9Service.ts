import prisma from "../../shared/prisma";
import {
  form9_status,
  form9_society_status,
  form9_candidate_status_status
} from "@prisma/client";
import { buildAccessFilter } from "../../utils/accessFilter";

export const Form9Service = {

async getPreview(uid: number) {

  const user = await prisma.users.findUnique({
    where: { id: uid },
    select: { district_id: true }
  });

  if (!user?.district_id) {
    throw new Error("User district not found");
  }

  const latestForm9 = await prisma.form9.findFirst({
    where: {
      district_id: user.district_id,
      status: "DRAFT"
    },
    orderBy: { id: "desc" }
  });

  if (!latestForm9) {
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
    latestForm9.department_id
      ? prisma.department.findUnique({ where: { id: latestForm9.department_id } })
      : null,
    latestForm9.district_id
      ? prisma.district.findUnique({ where: { id: latestForm9.district_id } })
      : null,
    latestForm9.zone_id
      ? prisma.zone.findUnique({ where: { id: Number(latestForm9.zone_id) } })
      : null
  ]);

  const form9Societies = await prisma.form9_society.findMany({
    where: { form9_id: latestForm9.id }
  });

  const response: any[] = [];

  for (const form9Soc of form9Societies) {

    const filedSoc = await prisma.form4_filed_soc_mem_count.findUnique({
      where: { id: form9Soc.form4_filed_soc_id }
    });

    if (!filedSoc) continue;

    // 🔥 FINAL COUNT FROM FORM5 ONLY
    const candidates = await prisma.form5.findMany({
      where: {
        form4_filed_soc_id: form9Soc.form4_filed_soc_id,
        is_active: true
      }
    });

    const finalCounts = {
      sc_st: candidates.filter(c => c.category_type === "sc_st").length,
      women: candidates.filter(c => c.category_type === "women").length,
      general: candidates.filter(c => c.category_type === "general").length,
      total: candidates.length
    };

    const candidateStatuses = await prisma.form9_candidate_status.findMany({
      where: { form9_society_id: form9Soc.id }
    });

    const statusMap = new Map<number, form9_candidate_status_status>();

    for (const cs of candidateStatuses) {
      if (cs.status) {
        statusMap.set(cs.form5_member_id, cs.status);
      }
    }

    // 🔥 REJECTED CALCULATION
    const rejectedDiff = { sc_st: 0, women: 0, general: 0, total: 0 };

    for (const c of candidates) {
      if (statusMap.get(c.id) === form9_candidate_status_status.REJECTED) {
        if (c.category_type === "sc_st") rejectedDiff.sc_st++;
        else if (c.category_type === "women") rejectedDiff.women++;
        else rejectedDiff.general++;
        rejectedDiff.total++;
      }
    }

    const rejectedCounts = {
      sc_st: finalCounts.sc_st - rejectedDiff.sc_st,
      women: finalCounts.women - rejectedDiff.women,
      general: finalCounts.general - rejectedDiff.general,
      total: finalCounts.total - rejectedDiff.total
    };

    // 🔥 WITHDRAW CALCULATION
    const withdrawnDiff = { sc_st: 0, women: 0, general: 0, total: 0 };

    for (const c of candidates) {
      if (statusMap.get(c.id) === form9_candidate_status_status.WITHDRAWN) {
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

    // 🔥 SHOW ONLY ACTIVE CANDIDATES
    const visibleCandidates = candidates.filter(c => {
      const status = statusMap.get(c.id);
      return (
        status !== form9_candidate_status_status.REJECTED &&
        status !== form9_candidate_status_status.WITHDRAWN &&
        status !== form9_candidate_status_status.NOT_SELECTED
      );
    });

    const isFinalized = form9Soc.status === "FINALIZED";
    const isFinalizedPoll =
      isFinalized && form9Soc.election_type === "POLL";

    response.push({
      form9_society_id: form9Soc.id,
      form4_filed_soc_id: filedSoc.id,
      society_id: filedSoc.society_id,
      society_name: filedSoc.society_name,
      election_action: "SHOW",
      election_type: form9Soc.election_type ?? null,
      is_finalized: isFinalized,
      editable: !isFinalizedPoll,
      can_unopposed: !isFinalized,
      president_form5_candidate_id:
        form9Soc.president_form5_candidate_id ?? null,

      final_counts: finalCounts,
      rejected_counts: rejectedCounts,
      withdrawn_counts: withdrawnCounts,

      candidates: visibleCandidates.map(c => ({
        form5_member_id: c.id,
        member_name: c.member_name,
        aadhar_no: c.aadhar_no,
        category_type: c.category_type,
        is_elected:
          statusMap.get(c.id) ===
          form9_candidate_status_status.ELECTED
      }))
    });
  }

  return {
    department_id: latestForm9.department_id,
    department_name: department?.name ?? null,
    district_id: latestForm9.district_id,
    district_name: district?.name ?? null,
    zone_id: latestForm9.zone_id,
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

      const existingDraft = await tx.form9.findFirst({
        where: {
          district_id: user.district_id,
          status: "DRAFT"
        }
      });

      if (existingDraft) {
        return { form9_id: existingDraft.id };
      }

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
        where: {
          form6_id: form6.id
        },
        select: {
          form4_filed_soc_id: true
        }
      });

      if (!form6Societies.length) {
        throw new Error("No eligible societies available for Form9");
      }

      const form9 = await tx.form9.create({
        data: {
          uid,
          department_id: user.department_id ?? null,
          district_id: user.district_id,
          zone_id: user.zone_id
            ? Number(user.zone_id)
            : null,
          status: "DRAFT"
        }
      });

      await tx.form9_society.createMany({
        data: form6Societies.map((soc) => ({
          form9_id: form9.id,
          form4_filed_soc_id: soc.form4_filed_soc_id,
          status: "DRAFT"
        }))
      });

      return {
        form9_id: form9.id
      };
    });
  },

  async rejectCandidates(payload: any, uid: number) {
    return prisma.$transaction(async (tx) => {

      const society = await tx.form9_society.findUnique({
        where: { id: payload.form9_society_id }
      });
      if (!society) throw new Error("Form9 society not found");

      if (!payload.candidates || payload.candidates.length === 0) {
        return true;
      }

      for (const c of payload.candidates) {
        await tx.form9_candidate_status.upsert({
          where: {
            form9_society_id_form5_member_id: {
              form9_society_id: payload.form9_society_id,
              form5_member_id: c.form5_member_id
            }
          },
          update: {
            status: form9_candidate_status_status.REJECTED,
            remarks: c.remarks ?? null
          },
          create: {
            form9_society_id: payload.form9_society_id,
            form5_member_id: c.form5_member_id,
            status: form9_candidate_status_status.REJECTED,
            remarks: c.remarks ?? null
          }
        });
      }

      return true;
    });
  },

  async withdrawCandidates(payload: any, uid: number) {
    return prisma.$transaction(async (tx) => {

      const society = await tx.form9_society.findUnique({
        where: { id: payload.form9_society_id }
      });

      if (!society) {
        throw new Error("Form9 society not found");
      }

      if (!payload.candidates || payload.candidates.length === 0) {
        return true;
      }

      for (const c of payload.candidates) {
        await tx.form9_candidate_status.upsert({
          where: {
            form9_society_id_form5_member_id: {
              form9_society_id: payload.form9_society_id,
              form5_member_id: c.form5_member_id
            }
          },
          update: {
            status: form9_candidate_status_status.WITHDRAWN,
            remarks: c.remarks ?? null
          },
          create: {
            form9_society_id: payload.form9_society_id,
            form5_member_id: c.form5_member_id,
            status: form9_candidate_status_status.WITHDRAWN,
            remarks: c.remarks ?? null
          }
        });
      }

      return true;
    });
  },

  async finalizeSociety(payload: any, uid: number) {
    return prisma.$transaction(async (tx) => {

      const society = await tx.form9_society.findUnique({
        where: { id: payload.form9_society_id }
      });
      if (!society) throw new Error("Invalid society");

      if (!payload.president_form5_candidate_id) {
        throw new Error("President (winner) must be selected");
      }

      await tx.form9_society.update({
        where: { id: payload.form9_society_id },
        data: {
          election_type: payload.election_type,
          president_form5_candidate_id: payload.president_form5_candidate_id,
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
          c.id === payload.president_form5_candidate_id
            ? form9_candidate_status_status.ELECTED
            : form9_candidate_status_status.NOT_SELECTED;

        await tx.form9_candidate_status.upsert({
          where: {
            form9_society_id_form5_member_id: {
              form9_society_id: payload.form9_society_id,
              form5_member_id: c.id
            }
          },
          update: { status },
          create: {
            form9_society_id: payload.form9_society_id,
            form5_member_id: c.id,
            status
          }
        });
      }

      return true;
    });
  },

  async submitForm9(form9_id: number, uid: number) {
    return prisma.$transaction(async (tx) => {

      const pending = await tx.form9_society.findMany({
        where: {
          form9_id,
          status: { not: "FINALIZED" }
        }
      });

      if (pending.length) {
        throw new Error("All societies must be finalized");
      }

      const invalid = await tx.form9_society.findMany({
        where: {
          form9_id,
          election_type: "UNOPPOSED",
          president_form5_candidate_id: null
        }
      });

      if (invalid.length) {
        throw new Error(
          "President must be selected for all UNOPPOSED societies"
        );
      }

      const societies = await tx.form9_society.findMany({
        where: { form9_id },
        select: {
          id: true,
          form4_filed_soc_id: true,
          president_form5_candidate_id: true,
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
          let status: form9_candidate_status_status;

          if (soc.election_type === "UNOPPOSED") {
            status =
              c.id === soc.president_form5_candidate_id
                ? form9_candidate_status_status.ELECTED
                : form9_candidate_status_status.LOST;
          } else {
            status = form9_candidate_status_status.CONTESTING;
          }

          await tx.form9_candidate_status.upsert({
            where: {
              form9_society_id_form5_member_id: {
                form9_society_id: soc.id,
                form5_member_id: c.id
              }
            },
            update: { status },
            create: {
              form9_society_id: soc.id,
              form5_member_id: c.id,
              status
            }
          });
        }
      }

      await tx.form9.update({
        where: { id: form9_id },
        data: { status: form9_status.SUBMITTED }
      });

      return true;
    });
  },

 async listForm9(user: any, query: any) {

  const whereCondition: any = {
    status: form9_status.SUBMITTED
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

  const form9List = await prisma.form9.findMany({
    where: whereCondition,
    orderBy: { id: "desc" }
  });

  if (!form9List.length) return [];

  const result: any[] = [];

  for (const form9 of form9List) {

    const societies = await prisma.form9_society.findMany({
      where: {
        form9_id: form9.id,
        status: form9_society_status.FINALIZED
      }
    });

    const [department, district, zone] = await Promise.all([
      form9.department_id
        ? prisma.department.findUnique({ where: { id: form9.department_id } })
        : null,
      form9.district_id
        ? prisma.district.findUnique({ where: { id: form9.district_id } })
        : null,
      form9.zone_id
        ? prisma.zone.findUnique({ where: { id: Number(form9.zone_id) } })
        : null
    ]);

    const societyResponses: any[] = [];

    for (const soc of societies) {

      const filedSoc = await prisma.form4_filed_soc_mem_count.findUnique({
        where: { id: soc.form4_filed_soc_id }
      });

      if (!filedSoc) continue;

      const candidates = await prisma.form5.findMany({
        where: {
          form4_filed_soc_id: soc.form4_filed_soc_id,
          is_active: true
        }
      });

      const candidateStatuses =
        await prisma.form9_candidate_status.findMany({
          where: { form9_society_id: soc.id }
        });

      const statusMap = new Map<number, form9_candidate_status_status>();

      for (const cs of candidateStatuses) {
        if (cs.status) {
          statusMap.set(cs.form5_member_id, cs.status);
        }
      }

      

      const finalCounts = {
        sc_st: candidates.filter(c => c.category_type === "sc_st").length,
        women: candidates.filter(c => c.category_type === "women").length,
        general: candidates.filter(c => c.category_type === "general").length,
        total: candidates.length
      };

      const rejectedCounts = { sc_st: 0, women: 0, general: 0, total: 0 };
      const withdrawnCounts = { sc_st: 0, women: 0, general: 0, total: 0 };

      for (const c of candidates) {

        const status = statusMap.get(c.id);

        if (status === form9_candidate_status_status.REJECTED) {
          if (c.category_type === "sc_st") rejectedCounts.sc_st++;
          else if (c.category_type === "women") rejectedCounts.women++;
          else rejectedCounts.general++;
          rejectedCounts.total++;
        }

        if (status === form9_candidate_status_status.WITHDRAWN) {
          if (c.category_type === "sc_st") withdrawnCounts.sc_st++;
          else if (c.category_type === "women") withdrawnCounts.women++;
          else withdrawnCounts.general++;
          withdrawnCounts.total++;
        }
      }

      societyResponses.push({
        form9_society_id: soc.id,
        society_id: filedSoc.society_id,
        society_name: filedSoc.society_name,
        election_type: soc.election_type,

        president_winner: soc.president_form5_candidate_id
          ? candidates.find(c => c.id === soc.president_form5_candidate_id)
          : null,

        final_counts: finalCounts,
        rejected_counts: rejectedCounts,
        withdrawn_counts: withdrawnCounts,

        candidates: candidates.map(c => ({
          form5_member_id: c.id,
          member_name: c.member_name,
          aadhar_no: c.aadhar_no,
          category_type: c.category_type,
          status: statusMap.get(c.id) ?? null
        }))
      });
    }

    result.push({
      form9_id: form9.id,
      department,
      district,
      zone,
      societies: societyResponses
    });
  }

  return result;
}

};