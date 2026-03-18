import { Form5BService } from "./form5bService";

export const Form5BUsecase = {

  preview(uid: number) {
    return Form5BService.preview(uid);
  },

  stopSociety(payload: any, uid: number) {
    return Form5BService.stopSociety(payload, uid);
  },

  stopCandidates(payload: any) {
    return Form5BService.stopCandidates(payload);
  },

  submit() {
    return Form5BService.submit();
  },

 

async listForm5B(user:any, query:any){

return await Form5BService.listForm5BService(user, query);

}


};