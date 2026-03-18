import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import prisma from "../shared/prisma";

export interface AuthRequest extends Request {
  user?: any;
}

export const verifyToken = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  const token = authHeader?.split(" ")[1];

  if (!token) {
    return res.status(401).json({ message: "Token missing" });
  }

  const JWT_SECRET = process.env.JWT_SECRET || "uthamapal12am";

  try {
    const decoded: any = jwt.verify(token, JWT_SECRET);

    const user = await prisma.users.findFirst({
      where: { id: decoded.data.id },
      select: {
        id: true,
        role_id: true,
        department_id: true,
        district_id: true,
        zone_id: true,
      },
    });

    if (!user) {
      return res.status(401).json({ message: "User not found" });
    }

    
    let zoneIds: number[] = [];

    if (user.zone_id) {
      if (typeof user.zone_id === "string" && user.zone_id.startsWith("[")) {
        zoneIds = JSON.parse(user.zone_id);
      } else {
        zoneIds = [Number(user.zone_id)];
      }
    }

    req.user = {
      id: user.id,
      uid: user.id,
      role_id: user.role_id,
      departmentId: user.department_id,
      districtId: user.district_id,
      zoneIds,
    };

    next();
  } catch (err) {
    return res.status(401).json({ message: "Invalid token" });
  }
};