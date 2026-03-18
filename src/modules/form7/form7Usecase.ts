import { Form7Service } from "./form7Service";

export const Form7Usecase = {

  getPreview(uid: number) {
    return Form7Service.getPreview(uid);
  },
    submitForm7(payload: any, uid: number) {
    return Form7Service.submitForm7(payload, uid);
  },
   listForm7(user: any, query: any) {
  return Form7Service.listForm7(user, query);
},

 


};  
