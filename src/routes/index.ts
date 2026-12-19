import { Router } from "express";
import { cropRouter } from "../modules/crop/crop.route.ts";


const router = Router();
router.use('/crops', cropRouter);

export default router;