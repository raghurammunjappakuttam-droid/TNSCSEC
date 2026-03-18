export function buildAccessFilter(user: any) {

  //  ADMIN
  if (user.role_id === 1) {
    return {};
  }

  //  JRCS (multiple zones)
  if (user.role_id === 4 || user.role_id === 19) {
    return {
      department_id: user.departmentId,
      district_id: user.districtId,
      zone_id: {
        in: user.zoneIds,
      },
    };
  }

  //  NORMAL USER
  return {
    uid: user.id,
  };
}