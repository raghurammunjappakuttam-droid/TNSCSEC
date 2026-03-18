import { Request, Response } from "express";
import { DepartmentUsecase } from "./departmentUsecase";
import { sendResponse, sendError } from "../../../utils/response";

export const getDepartments = async (req: Request, res: Response) => {
  try {
    const departments = await DepartmentUsecase.getDepartments();
    return sendResponse(res, 200, "Departments fetched successfully", departments);
  } catch (error) {
    return sendError(res, 500, "Failed to fetch departments", error);
  }
};
