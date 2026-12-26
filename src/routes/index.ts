import { Router } from "express";
import { batchRouter } from "../modules/batch/batch.route.ts";
import { cropRouter } from "../modules/crop/crop.route.ts";
import { operatorRouter } from "../modules/operator/operator.route.ts";
import { paymentRouter } from "../modules/payment/payment.route.ts";
import { userRouter } from "../modules/user/user.route.ts";
import { orderRouter } from "../modules/order/order.route.ts";
 
 
const router = Router();
router.use('/batches', batchRouter);
router.use('/crops', cropRouter);
router.use('/operator', operatorRouter);
router.use('/orders', orderRouter);
router.use('/payments', paymentRouter);
router.use('/users', userRouter);



export default router;