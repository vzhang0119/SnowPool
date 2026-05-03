import { format } from "date-fns";
import { Car, MapPin, Users, Calendar, CheckCircle2, PlayCircle, Clock } from "lucide-react";
import {
  useListRides,
  useUpdateTripStatus,
  useListRideBookings,
  getListRidesQueryKey,
  getGetRidesSummaryQueryKey,
  getListRideBookingsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { PageWrapper } from "@/components/layout/page-wrapper";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";

export default function TripTracker() {
  const queryClient = useQueryClient();
  const { data: rides, isLoading: isLoadingRides } = useListRides();

  const updateTripStatusMutation = useUpdateTripStatus({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListRidesQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetRidesSummaryQueryKey() });
        toast.success("Trip status updated successfully.");
      },
      onError: (err: any) => {
        toast.error(err?.error || "Failed to update trip status.");
      }
    }
  });

  const handleUpdateStatus = (rideId: number, status: "in_progress" | "completed") => {
    updateTripStatusMutation.mutate({ rideId, data: { status } });
  };

  const activeRides = rides?.filter(r => r.status === "in_progress") || [];
  const departingRides = rides?.filter(r => r.status === "open" || r.status === "full") || [];
  const completedRides = rides?.filter(r => r.status === "completed") || [];

  return (
    <PageWrapper>
      <div className="bg-black text-white relative">
        <div className="absolute inset-0 z-0">
          <div className="absolute inset-0 bg-gradient-to-r from-background/90 via-background/60 to-transparent"></div>
        </div>
        <div className="container mx-auto px-4 py-12 relative z-10">
          <h1 className="text-4xl font-bold mb-4">Trip Tracker</h1>
          <p className="text-xl text-gray-300 max-w-2xl">
            Manage your live trips. Start rides when you pick up passengers and mark them complete upon arrival.
          </p>
        </div>
      </div>

      <div className="container mx-auto px-4 py-12 flex-1 space-y-12">
        <section>
          <div className="flex items-center gap-2 mb-6 border-b pb-2">
            <div className="w-3 h-3 rounded-full bg-accent animate-pulse"></div>
            <h2 className="text-2xl font-bold">Active Trips</h2>
          </div>
          {isLoadingRides ? (
            <Skeleton className="h-64 w-full" />
          ) : activeRides.length > 0 ? (
            <div className="grid grid-cols-1 gap-6">
              {activeRides.map(ride => (
                <ActiveRideCard key={ride.id} ride={ride} onComplete={() => handleUpdateStatus(ride.id, "completed")} isUpdating={updateTripStatusMutation.isPending} />
              ))}
            </div>
          ) : (
            <EmptyState icon={<Car className="w-12 h-12" />} title="No active trips" description="You don't have any trips currently in progress." />
          )}
        </section>

        <section>
          <div className="flex items-center gap-2 mb-6 border-b pb-2">
            <Clock className="w-6 h-6 text-primary" />
            <h2 className="text-2xl font-bold">Departing Soon</h2>
          </div>
          {isLoadingRides ? (
            <Skeleton className="h-64 w-full" />
          ) : departingRides.length > 0 ? (
            <div className="grid grid-cols-1 gap-6">
              {departingRides.map(ride => (
                <PendingRideCard key={ride.id} ride={ride} onStart={() => handleUpdateStatus(ride.id, "in_progress")} isUpdating={updateTripStatusMutation.isPending} />
              ))}
            </div>
          ) : (
            <EmptyState icon={<Calendar className="w-12 h-12" />} title="No upcoming trips" description="You don't have any open or full rides departing soon." />
          )}
        </section>

        <section>
          <div className="flex items-center gap-2 mb-6 border-b pb-2">
            <CheckCircle2 className="w-6 h-6 text-green-500" />
            <h2 className="text-2xl font-bold">Completed Trips</h2>
          </div>
          {isLoadingRides ? (
            <Skeleton className="h-64 w-full" />
          ) : completedRides.length > 0 ? (
            <div className="grid grid-cols-1 gap-6">
              {completedRides.map(ride => (
                <CompletedRideCard key={ride.id} ride={ride} />
              ))}
            </div>
          ) : (
            <EmptyState icon={<CheckCircle2 className="w-12 h-12" />} title="No completed trips" description="Your finished trips will appear here." />
          )}
        </section>
      </div>
    </PageWrapper>
  );
}

function ActiveRideCard({ ride, onComplete, isUpdating }: { ride: any, onComplete: () => void, isUpdating: boolean }) {
  const { data: bookings, isLoading } = useListRideBookings(ride.id, {
    query: { enabled: !!ride.id, queryKey: getListRideBookingsQueryKey(ride.id) }
  });

  const confirmedBookings = bookings?.filter(b => b.status === "confirmed") || [];

  return (
    <Card className="overflow-hidden border-accent/50 shadow-md">
      <CardHeader className="bg-accent/10 border-b border-accent/20 pb-4">
        <div className="flex justify-between items-start">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="relative flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-accent"></span>
              </span>
              <Badge className="bg-accent text-accent-foreground hover:bg-accent uppercase tracking-wider font-bold">IN PROGRESS</Badge>
            </div>
            <CardTitle className="text-2xl">{ride.destination}</CardTitle>
            <div className="text-sm text-muted-foreground mt-1 flex items-center gap-2">
              <Calendar className="w-4 h-4" />
              {format(new Date(ride.departureDate), 'MMM d, yyyy')} &bull; {ride.departureTime}
            </div>
          </div>
          <div className="text-right">
            <span className="text-sm text-muted-foreground block">Driver</span>
            <span className="font-bold">{ride.driverName}</span>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="space-y-4">
            <h4 className="font-semibold uppercase tracking-wider text-muted-foreground text-xs">Trip Details</h4>
            <div className="flex items-start gap-3">
              <MapPin className="w-5 h-5 text-primary shrink-0 mt-0.5" />
              <div>
                <div className="font-medium">Pickup</div>
                <div className="text-muted-foreground text-sm">{ride.pickupIntersection}</div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Car className="w-5 h-5 text-primary shrink-0 mt-0.5" />
              <div>
                <div className="font-medium">Vehicle</div>
                <div className="text-muted-foreground text-sm">{ride.vehicleDescription}</div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Users className="w-5 h-5 text-primary shrink-0 mt-0.5" />
              <div>
                <div className="font-medium">Seats</div>
                <div className="text-muted-foreground text-sm">{ride.totalSeats - ride.availableSeats} occupied / {ride.totalSeats} total</div>
              </div>
            </div>
          </div>

          <div>
            <h4 className="font-semibold uppercase tracking-wider text-muted-foreground text-xs mb-4">Passenger Manifest</h4>
            {isLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : confirmedBookings.length > 0 ? (
              <div className="space-y-3">
                {confirmedBookings.map(booking => (
                  <div key={booking.id} className="p-3 bg-muted/30 rounded-lg border flex justify-between items-center">
                    <div>
                      <div className="font-bold flex items-center gap-2">
                        {booking.passengerName}
                        <Badge variant="secondary" className="text-[10px]">{booking.seatsBooked} {booking.seatsBooked > 1 ? 'seats' : 'seat'}</Badge>
                      </div>
                      <div className="text-xs text-muted-foreground">{booking.passengerContact}</div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-4 bg-muted/10 text-muted-foreground text-sm rounded-lg border border-dashed text-center">
                No confirmed passengers on this trip.
              </div>
            )}
          </div>
        </div>
      </CardContent>
      <CardFooter className="bg-muted/10 p-6 border-t flex justify-end">
        <Button 
          size="lg" 
          className="bg-green-600 hover:bg-green-700 text-white"
          onClick={onComplete}
          disabled={isUpdating}
          data-testid="complete-trip-btn"
        >
          <CheckCircle2 className="w-5 h-5 mr-2" />
          {isUpdating ? "Updating..." : "Complete Trip"}
        </Button>
      </CardFooter>
    </Card>
  );
}

function PendingRideCard({ ride, onStart, isUpdating }: { ride: any, onStart: () => void, isUpdating: boolean }) {
  return (
    <Card className="overflow-hidden border-border/60">
      <div className="flex flex-col md:flex-row">
        <div className="p-6 flex-1">
          <div className="flex justify-between items-start mb-4">
            <Badge variant="outline" className={ride.status === 'full' ? "bg-blue-500/10 text-blue-700 border-blue-500/20" : "bg-green-500/10 text-green-700 border-green-500/20"}>
              {ride.status.toUpperCase()}
            </Badge>
            <div className="text-sm font-medium">
              {format(new Date(ride.departureDate), 'MMM d, yyyy')} &bull; {ride.departureTime}
            </div>
          </div>
          <CardTitle className="text-xl mb-4">{ride.destination}</CardTitle>
          <div className="flex flex-wrap gap-4 text-sm">
            <div className="flex items-center gap-1"><MapPin className="w-4 h-4 text-muted-foreground" /> {ride.pickupIntersection}</div>
            <div className="flex items-center gap-1"><Users className="w-4 h-4 text-muted-foreground" /> {ride.availableSeats} of {ride.totalSeats} seats available</div>
          </div>
        </div>
        <div className="p-6 bg-muted/20 border-t md:border-t-0 md:border-l flex items-center justify-center min-w-[200px]">
          <Button 
            className="w-full bg-accent hover:bg-accent/90 text-accent-foreground"
            onClick={onStart}
            disabled={isUpdating}
            data-testid="start-trip-btn"
          >
            <PlayCircle className="w-5 h-5 mr-2" />
            {isUpdating ? "Starting..." : "Start Trip"}
          </Button>
        </div>
      </div>
    </Card>
  );
}

function CompletedRideCard({ ride }: { ride: any }) {
  return (
    <Card className="overflow-hidden border-border/40 opacity-75 grayscale-[0.5]">
      <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <CheckCircle2 className="w-4 h-4 text-green-500" />
            <span className="font-semibold text-green-600 dark:text-green-500 uppercase text-xs tracking-wider">Completed</span>
          </div>
          <CardTitle className="text-lg">{ride.destination}</CardTitle>
          <div className="text-sm text-muted-foreground mt-1">
            {format(new Date(ride.departureDate), 'MMM d, yyyy')} from {ride.pickupIntersection}
          </div>
        </div>
        <div className="text-right">
          <Badge variant="secondary">Finished</Badge>
        </div>
      </div>
    </Card>
  );
}

function EmptyState({ icon, title, description }: { icon: React.ReactNode, title: string, description: string }) {
  return (
    <div className="flex flex-col items-center justify-center p-12 text-center bg-muted/20 rounded-xl border border-dashed">
      <div className="text-muted-foreground mb-4 opacity-50">{icon}</div>
      <h3 className="text-xl font-bold mb-2">{title}</h3>
      <p className="text-muted-foreground max-w-sm">{description}</p>
    </div>
  );
}
