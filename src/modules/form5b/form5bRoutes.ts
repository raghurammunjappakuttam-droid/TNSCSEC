import { Router } from "express";
import { Form5BController } from "./form5bController";
import { verifyToken } from "../../middleware/auth.middleware";

const router = Router();

router.get("/preview", verifyToken, Form5BController.preview);
router.post("/stop-society", verifyToken, Form5BController.stopSociety);
router.post("/stop-candidates", verifyToken, Form5BController.stopCandidates);
router.post("/submit", verifyToken, Form5BController.submit);
router.get("/list", verifyToken, Form5BController.listForm5B);

export default router;