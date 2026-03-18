import { Request, Response } from "express";
import { ComplaintRegisterForm1Usecase } from "./complaintRegisterForm1Usecase";
import { form1Schema } from "./schema";
import { sendResponse, sendError } from "../../utils/response";

export const ComplaintRegisterForm1Controller = {
  async create(req: Request, res: Response) {
    try {
      const { error, value } = form1Schema.validate(req.body, {
        abortEarly: false,
      });

      if (error) {
        return sendError(
          res,
          400,
          "Validation failed",
          error.details.map(x => x.message)
        );
      }

      const saved = await ComplaintRegisterForm1Usecase.create(
        value,
        req.file // 👈 pass file
      );

      return sendResponse(
        res,
        201,
        "Complaint Register Form1 submitted successfully",
        saved
      );
    } catch (err: any) {
      return sendError(
        res,
        500,
        "Error submitting complaint register form1",
        err.message
      );
    }
  },

  async getAll(req: Request, res: Response) {
    try {
      const list = await ComplaintRegisterForm1Usecase.getAll();
      return sendResponse(res, 200, "All Complaint Register Form1 Records", list);
    } catch (err: any) {
      return sendError(res, 500, "Error fetching Form1 records", err.message);
    }
  },
};
