import { Request, Response } from "express";
import { Form5BUsecase } from "./form5bUsecase";
import { sendResponse, sendError } from "../../utils/response";

export const Form5BController = {

  async preview(req: Request, res: Response) {
    try {
      const uid = Number((req as any).user.id);
      const data = await Form5BUsecase.preview(uid);
      return sendResponse(res, 200, "Preview fetched", data);
    } catch (err: any) {
      return sendError(res, 400, err.message);
    }
  },

  async stopSociety(req: Request, res: Response) {
    try {
      const uid = Number((req as any).user.id);
      const data = await Form5BUsecase.stopSociety(req.body, uid);
      return sendResponse(res, 200, "Society stopped", data);
    } catch (err: any) {
      return sendError(res, 400, err.message);
    }
  },

  async stopCandidates(req: Request, res: Response) {
    try {
      const data = await Form5BUsecase.stopCandidates(req.body);
      return sendResponse(res, 200, "Candidates stopped", data);
    } catch (err: any) {
      return sendError(res, 400, err.message);
    }
  },

  async submit(req: Request, res: Response) {
    try {
      const data = await Form5BUsecase.submit();
      return sendResponse(res, 200, "Form5B submitted", data);
    } catch (err: any) {
      return sendError(res, 400, err.message);
    }
  },

async listForm5B(req:Request,res:Response){

try{

const user = (req as any).user;

if(!user){
return sendError(res,401,"Unauthorized");
}

const data = await Form5BUsecase.listForm5B(user, req.query);

return sendResponse(res,200,"Form5B list fetched successfully",data);

}
catch(err:any){

return sendError(res,400,err.message);

}

}

};