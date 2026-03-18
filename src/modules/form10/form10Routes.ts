import { Router } from "express";
import { verifyToken } from "../../middleware/auth.middleware";
import { Form10Controller } from "./form10Controller";

const router = Router();

router.post("/init", verifyToken, Form10Controller.init);
router.get("/preview", verifyToken, Form10Controller.getPreview);

router.post("/reject", verifyToken, Form10Controller.reject);
router.post("/withdraw", verifyToken, Form10Controller.withdraw);
router.post("/society-finalize", verifyToken, Form10Controller.finalize);
router.post("/submit", verifyToken, Form10Controller.submit);
router.get("/", verifyToken, Form10Controller.listForm10);

export default router;
