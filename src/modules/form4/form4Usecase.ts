import { Form4Service } from "./form4Service";

export const Form4Usecase = {
  loadForm4(uid: number) {
    return Form4Service.loadForm4(uid);
  },

  checkboxUpdate(uid: number, selectedIds: number[]) {
    return Form4Service.getCheckboxPreview(uid, selectedIds);
  },

  submitForm4(payload: any) {
    return Form4Service.submitForm4(payload);
  },

  getForm4Details(form4_id: number) {
    return Form4Service.getForm4Details(form4_id);
  },
 listForm4(user: any, query: any) {
  return Form4Service.listForm4Service(user, query);
},
 async getEditableForm4(uid: number) {
    return Form4Service.getEditableForm4(uid);
  },

  async editForm4(payload: any) {
    
    return Form4Service.submitForm4(payload);
  },

//   listForm4ForAdmin(
//   departmentId: number,
//   districtId?: number,
//   zoneId?: number
// ) {
//   return Form4Service.listForm4ForAdmin(
//     departmentId,
//     districtId,
//     zoneId
//   );
// },

};
