import { Form8Service } from "./form8Service";

export const Form8Usecase = {
  getPreview(uid: number) {
    return Form8Service.getPreview(uid);
  },

  checkboxPreview(payload: any, uid: number) {
    return Form8Service.checkboxPreview(payload, uid);
  },

  submitForm8(payload: any, uid: number) {
    return Form8Service.submitForm8(payload, uid);
  },


 listForm8(user: any, query: any) {
  return Form8Service.listForm8(user, query);
}

};
