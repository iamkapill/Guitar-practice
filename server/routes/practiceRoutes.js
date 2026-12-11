import { Router } from "express";
import {
  getPractice,
  savePractice,
} from "../controllers/practiceController.js";

const router = Router();

router.get("/", getPractice);
router.put("/", savePractice);

export default router;
