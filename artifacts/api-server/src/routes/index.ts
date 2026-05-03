import { Router, type IRouter } from "express";
import healthRouter from "./health";
import waitlistRouter from "./waitlist";
import usersRouter from "./users";
import vaultRouter from "./vault";
import attentionRouter from "./attention";
import marketplaceRouter from "./marketplace";
import agentRouter from "./agent";
import dashboardRouter from "./dashboard";
import walletRouter from "./wallet";
import { requireAuth } from "../lib/current-user";

const router: IRouter = Router();

// Public routes — no authentication required.
router.use(healthRouter);
router.use(waitlistRouter);

// Authenticated routes — every handler past this point assumes a logged-in
// Clerk user and has `req.userId` populated with the local DB user id.
router.use(requireAuth);
router.use(usersRouter);
router.use(vaultRouter);
router.use(attentionRouter);
router.use(marketplaceRouter);
router.use(agentRouter);
router.use(dashboardRouter);
router.use(walletRouter);

export default router;
