import { Form10Service } from "./form10Service";

export const Form10Usecase = {

  getPreview(uid: number) {
    return Form10Service.getPreview(uid);
  },

  init(uid: number) {
    return Form10Service.init(uid);
  },

  reject(payload: any, uid: number) {
    return Form10Service.rejectCandidates(payload, uid);
  },

  withdraw(payload: any, uid: number) {
    return Form10Service.withdrawCandidates(payload, uid);
  },

  finalize(payload: any, uid: number) {
    return Form10Service.finalizeSociety(payload, uid);
  },

  submit(form10_id: number, uid: number) {
    return Form10Service.submitForm10(form10_id, uid);
  },

 listForm10(user: any, query: any) {
  return Form10Service.listForm10(user, query);
}


};
