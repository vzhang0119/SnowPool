import { Router, type IRouter } from "express";
import healthRouter from "./health";
import ridesRouter from "./rides";
import bookingsRouter from "./bookings";
import intersectionsRouter from "./intersections";
import reviewsRouter from "./reviews";
import driverProfileRouter from "./driver-profile";

const router: IRouter = Router();

router.use(healthRouter);
router.use(ridesRouter);
router.use(bookingsRouter);
router.use(intersectionsRouter);
router.use(reviewsRouter);
router.use(driverProfileRouter);

export default router;
