import { Router } from "express";
import { verifyToken } from "../../middleware/auth.middleware";
import { Form8Controller } from "./form8Controller";

const router = Router();

router.get("/preview", verifyToken, Form8Controller.getPreview);

router.post("/checkbox", verifyToken, Form8Controller.checkboxPreview);

router.post("/submit", verifyToken, Form8Controller.submitForm8);

router.get("/", verifyToken, Form8Controller.listForm8);

export default router;
