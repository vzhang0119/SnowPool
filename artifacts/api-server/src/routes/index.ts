import { Router, type IRouter } from "express";
import healthRouter from "./health";
import ridesRouter from "./rides";
import bookingsRouter from "./bookings";
import intersectionsRouter from "./intersections";
import reviewsRouter from "./reviews";
import driverProfileRouter from "./driver-profile";
import recurringRidesRouter from "./recurring-rides";
import { gearRouter } from "./gear";
import { instructorsRouter } from "./instructors";
import { bundleClaimsRouter } from "./bundle-claims";
import { authRouter } from "./auth";

const router: IRouter = Router();

router.use(healthRouter);
router.use(ridesRouter);
router.use(bookingsRouter);
router.use(intersectionsRouter);
router.use(reviewsRouter);
router.use(driverProfileRouter);
router.use(recurringRidesRouter);
router.use(gearRouter);
router.use(instructorsRouter);
router.use(bundleClaimsRouter);
router.use(authRouter);

export default router;
