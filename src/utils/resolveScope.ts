import { Request } from "express";

export interface ScopeResult {
  departmentId: number;
  districtId?: number;
  zoneId?: number;
  isAdmin: boolean;
}

export const resolveScope = (req: Request): ScopeResult => {
  const user = (req as any).user;

  if (!user?.uid) {
    throw new Error("Unauthorized");
  }

  const role = Number(user.role);

  // 👑 ADMIN
  if (role === 1) {
    const departmentId = req.query.department_id
      ? Number(req.query.department_id)
      : null;

    if (!departmentId) {
      throw new Error("department_id is required for admin");
    }

    const districtId = req.query.district_id
      ? Number(req.query.district_id)
      : undefined;

    const zoneId = req.query.zone_id
      ? Number(req.query.zone_id)
      : undefined;

    return {
      departmentId,
      districtId,
      zoneId,
      isAdmin: true,
    };
  }

  // 🔐 NORMAL USER (FIXED)

  return {
    departmentId: Number(user.departmentId),
    districtId: user.districtId
      ? Number(user.districtId)
      : undefined,
    zoneId: user.zoneId
      ? Number(user.zoneId)
      : undefined,
    isAdmin: false,
  };
};