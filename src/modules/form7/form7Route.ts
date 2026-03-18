import { Router } from "express";
import { verifyToken } from "../../middleware/auth.middleware";
import { Form7Controller } from "./form7Controller";

const router = Router();

router.get("/preview", verifyToken, Form7Controller.getPreview);
router.post("/submit", verifyToken, Form7Controller.submitForm7);
router.get("/", verifyToken, Form7Controller.listForm7);


export default router;
