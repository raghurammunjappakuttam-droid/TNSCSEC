import { ZoneService } from "./zoneService";

export const ZoneUsecase = {
  async getZones() {
    return await ZoneService.getZones();
  }
};
 