import { ComplaintRegisterForm2Service } from "./complaintRegisterForm2Service";

export const ComplaintRegisterForm2Usecase = {
  async getAll() {
    return await ComplaintRegisterForm2Service.getAll();
  },

  async updateStatus(payload: any) {
    return await ComplaintRegisterForm2Service.updateStatus(payload);
  },

  async createFromForm1(form1Data: any) {
    return await ComplaintRegisterForm2Service.create(form1Data);
  },
  async listByUser(userId: number) {
  return await ComplaintRegisterForm2Service.listByUser(userId);
}

};
