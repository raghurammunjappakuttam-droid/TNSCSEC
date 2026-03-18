import { ComplaintRegisterForm1Service } from "./complaintRegisterForm1Service";

export const ComplaintRegisterForm1Usecase = {
  async create(data: any, file?: Express.Multer.File) {
    return ComplaintRegisterForm1Service.create(data, file);
  },

  async getAll() {
    return ComplaintRegisterForm1Service.getAll();
  },
};
