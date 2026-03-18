import { DepartmentService } from "./departmentService";

export const DepartmentUsecase = {
  async getDepartments() {
    return await DepartmentService.getDepartments();
  }
};
