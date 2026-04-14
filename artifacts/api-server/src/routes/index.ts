import { Router, type IRouter } from "express";
import healthRouter from "./health";
import futuresRouter from "./futures";

const router: IRouter = Router();

router.use(healthRouter);
router.use(futuresRouter);

export default router;
