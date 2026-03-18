import { Request, Response } from "express";
import { ComplaintStatusUsecase } from "./complaintStatusUsecase";
import { sendResponse, sendError } from "../../utils/response";

export const ComplaintStatusController = {
  async get(req: Request, res: Response) {
    try {
      const { mobileNumber } = req.query;

      if (!mobileNumber) {
        return sendError(res, 400, "mobileNumber is required");
      }

      const response = await ComplaintStatusUsecase.getComplaintStatus(String(mobileNumber));

      return sendResponse(res, 200, "Complaint status fetched", response);

    } catch (error: any) {
      return sendError(res, 500, "Error fetching complaint status", error.message);
    }
  },
};
