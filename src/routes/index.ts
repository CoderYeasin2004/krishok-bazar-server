import { Router } from "express";
import { cropRouter } from "../modules/crop/crop.route.ts";
import { paymentRouter } from "../modules/payment/payment.route.ts";


const router = Router();
router.use('/crops', cropRouter);
router.use('/payments', paymentRouter);

export default router;