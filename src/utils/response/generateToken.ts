import jwt from "jsonwebtoken";

export const generateToken = (user: any) => {

  const payload = {
    data: {
      id: user.id,
      username: user.username || null,
      email: user.email || null,

      department_id: user.department_id || null,
      district_id: user.district_id || null,
      zone_id: user.zone_id ? Number(user.zone_id) : null,

      role_id: user.role_id || null,
      is_active: user.is_active || null,
    }
  };

  const JWT_SECRET = process.env.JWT_SECRET || "uthamapal12am";

  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: "25d",
  });
};