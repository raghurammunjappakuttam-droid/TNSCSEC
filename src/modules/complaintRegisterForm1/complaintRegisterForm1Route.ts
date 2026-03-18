import { Router } from "express";
import { ComplaintRegisterForm1Controller } from "./complaintRegisterForm1Controller";
import { upload } from "../../middleware/uploadFile";

const router = Router();

router.post("/", upload.single("pdfFile"), ComplaintRegisterForm1Controller.create);
router.get("/", ComplaintRegisterForm1Controller.getAll);

export default router;
