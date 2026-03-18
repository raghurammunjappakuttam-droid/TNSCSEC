import { Request, Response } from "express";
import { DistrictUsecase } from "./districtUsecase";
import { sendResponse, sendError } from "../../../utils/response";

export const getDistricts = async (req: Request, res: Response) => {
  try {
    const districts = await DistrictUsecase.getDistricts();
    return sendResponse(res, 200, "Districts fetched successfully", districts);
  } catch (error) {
    return sendError(res, 500, "Failed to fetch districts", error);
  }
};
