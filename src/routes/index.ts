import { Router } from "express";
import { cropRouter } from "../modules/crop/crop.route.ts";
import { paymentRouter } from "../modules/payment/payment.route.ts";
import { userRouter } from "../modules/user/user.route.ts";


const router = Router();
router.use('/crops', cropRouter);
router.use('/payments', paymentRouter);
router.use('/users', userRouter);

export default router;