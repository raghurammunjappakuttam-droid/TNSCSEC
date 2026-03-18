import { Request, Response } from "express";
import { ComplaintRegisterForm2Usecase } from "./complaintRegisterForm2Usecase";
import { complaintRegisterForm2StatusSchema } from "./schema";
import { sendResponse, sendError } from "../../utils/response";

export const ComplaintRegisterForm2Controller = {
  async getAll(req: Request, res: Response) {
    try {
      const data = await ComplaintRegisterForm2Usecase.getAll();
      return sendResponse(res, 200, "Form2 Data Fetched", data);
    } catch (error: any) {
      return sendError(res, 500, "Failed to fetch Form2 data", error.message);
    }
  },

  async updateStatus(req: any, res: Response) {
  try {
    // ✅ ID from URL
    const id = Number(req.params.id);
    if (!id) {
      return sendError(res, 400, "Form2 ID is required");
    }

    // ✅ Validate BODY only
    const { error, value } = complaintRegisterForm2StatusSchema.validate(
      req.body,
      { abortEarly: false }
    );

    if (error) {
      return sendError(
        res,
        400,
        "Validation failed",
        error.details.map((e) => e.message)
      );
    }

    const adminId = Number(req.user?.uid);
    if (!adminId) {
      return sendError(res, 401, "Unauthorized - Admin ID missing");
    }

    const updated = await ComplaintRegisterForm2Usecase.updateStatus({
      id,
      status: value.status,
      adminId,
      approvedByName: value.approvedByName,
      approvedPrNo: value.approvedPrNo,
      approvedByNature: value.approvedByNature,
      approvedRemarks: value.approvedRemarks,
    });

    return sendResponse(
      res,
      200,
      "Form2 status updated successfully",
      updated
    );
  } catch (error: any) {
    return sendError(res, 500, "Error updating Form2 status", error.message);
  }
}
,

  async list(req: any, res: Response) {
  try {
    const userId = Number(req.user?.uid);
    if (!userId) {
      return sendError(res, 401, "Unauthorized - User ID missing");
    }

    const data = await ComplaintRegisterForm2Usecase.listByUser(userId);
    return sendResponse(res, 200, "Form2 list fetched successfully", data);
  } catch (error: any) {
    return sendError(res, 500, "Error fetching Form2 list", error.message);
  }
}

};
