import { Router } from "express";
import { batchRouter } from "../modules/batch/batch.route.ts";
import { cropRouter } from "../modules/crop/crop.route.ts";
import { operatorRouter } from "../modules/operator/operator.route.ts";
import { paymentRouter } from "../modules/payment/payment.route.ts";
import { userRouter } from "../modules/user/user.route.ts";
import { orderRouter } from "../modules/order/order.route.ts";
import { adminOrderRouter } from "../modules/order/order.admin.route.ts";
import { aiRouter } from "../modules/ai/ai.route.ts";
 
 
const router = Router();
router.use('/batches', batchRouter);
router.use('/crops', cropRouter);
router.use('/operator', operatorRouter);
router.use('/users', userRouter);
router.use('/orders', orderRouter);
router.use('/admin', adminOrderRouter);
router.use('/payments', paymentRouter);
router.use('/ai', aiRouter);



export default router;