import { Router } from "express";
import { getDepartments } from "./departmentController";

const router = Router();

router.get("/", getDepartments);

export default router;
