import { Request, Response } from "express";
import { ZoneUsecase } from "./zoneUsecase";
import { sendResponse,sendError} from "../../../utils/response/index"


export const getZones = async (req: Request, res: Response) => {
  try {
    const zones = await ZoneUsecase.getZones();
    return sendResponse(res, 200, "Zones fetched successfully", zones);
  } catch (error) {
    return sendError(res, 500, "Failed to fetch zones", error);
  }
};
 