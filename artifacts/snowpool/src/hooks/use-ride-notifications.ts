import { useEffect, useRef, useState, useCallback } from "react";

type BookingWithRide = {
  id: number;
  ride: {
    id: number;
    status: string;
    destination: string;
    departureDate: string;
    departureTime: string;
  };
};

const STATUS_MESSAGES: Record<string, (dest: string, time: string) => { title: string; body: string }> = {
  in_progress: (dest, time) => ({
    title: "Your ride has departed!",
    body: `Your ride to ${dest} is now in progress. Head to your pickup point!`,
  }),
  completed: (dest) => ({
    title: "Ride completed",
    body: `Your ride to ${dest} has arrived. Hope you had a great day on the hill!`,
  }),
  cancelled: (dest) => ({
    title: "Ride cancelled",
    body: `Unfortunately your ride to ${dest} has been cancelled by the driver.`,
  }),
};

export function useRideNotifications(bookings: BookingWithRide[] | undefined) {
  const [permission, setPermission] = useState<NotificationPermission>(
    typeof Notification !== "undefined" ? Notification.permission : "default"
  );
  const prevStatusesRef = useRef<Record<number, string>>({});
  const initializedRef = useRef(false);

  const requestPermission = useCallback(async () => {
    if (typeof Notification === "undefined") return "denied" as NotificationPermission;
    const result = await Notification.requestPermission();
    setPermission(result);
    return result;
  }, []);

  useEffect(() => {
    if (typeof Notification !== "undefined") {
      setPermission(Notification.permission);
    }
  }, []);

  useEffect(() => {
    if (!bookings) return;

    if (!initializedRef.current) {
      bookings.forEach((b) => {
        prevStatusesRef.current[b.ride.id] = b.ride.status;
      });
      initializedRef.current = true;
      return;
    }

    if (permission !== "granted") return;

    bookings.forEach((booking) => {
      const rideId = booking.ride.id;
      const currentStatus = booking.ride.status;
      const prevStatus = prevStatusesRef.current[rideId];

      if (prevStatus !== undefined && prevStatus !== currentStatus) {
        const msgFn = STATUS_MESSAGES[currentStatus];
        if (msgFn) {
          const { title, body } = msgFn(booking.ride.destination, booking.ride.departureTime);
          try {
            new Notification(title, { body, icon: "/favicon.ico" });
          } catch {
          }
        }
      }

      prevStatusesRef.current[rideId] = currentStatus;
    });
  }, [bookings, permission]);

  return { permission, requestPermission };
}
