import { Router } from "express";
import { getZones } from "./zoneController";

const router = Router();

router.get("/", getZones);

export default router;
