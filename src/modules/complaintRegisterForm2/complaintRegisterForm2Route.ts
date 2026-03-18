import { Router } from "express";
import { ComplaintRegisterForm2Controller } from "./complaintRegisterForm2Controller";
import { verifyToken } from "../../middleware/auth.middleware";

const router = Router();

router.get("/", verifyToken, ComplaintRegisterForm2Controller.getAll);
router.put("/update-status/:id", verifyToken, ComplaintRegisterForm2Controller.updateStatus);
router.get("/list", verifyToken, ComplaintRegisterForm2Controller.list);


export default router;
