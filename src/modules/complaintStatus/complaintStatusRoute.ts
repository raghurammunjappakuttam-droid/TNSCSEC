import { Router } from "express";
import { ComplaintStatusController } from "./complaintStatusController";

const router = Router();

router.get("/", ComplaintStatusController.get);

export default router;
