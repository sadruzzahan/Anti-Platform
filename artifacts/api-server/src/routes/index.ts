import { Router, type IRouter } from "express";
import healthRouter from "./health";
import waitlistRouter from "./waitlist";
import usersRouter from "./users";
import vaultRouter from "./vault";
import attentionRouter from "./attention";
import marketplaceRouter from "./marketplace";
import agentRouter from "./agent";
import dashboardRouter from "./dashboard";

const router: IRouter = Router();

router.use(healthRouter);
router.use(waitlistRouter);
router.use(usersRouter);
router.use(vaultRouter);
router.use(attentionRouter);
router.use(marketplaceRouter);
router.use(agentRouter);
router.use(dashboardRouter);

export default router;
