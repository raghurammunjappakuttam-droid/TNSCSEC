import { Router } from "express";
import { getDistricts } from "./districtController";

const router = Router();

router.get("/", getDistricts);

export default router;
