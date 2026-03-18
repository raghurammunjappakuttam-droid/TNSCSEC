import { DistrictService } from "./districtService";

export const DistrictUsecase = {
  async getDistricts() {
    return await DistrictService.getDistricts();
  }
};
