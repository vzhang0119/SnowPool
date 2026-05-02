import { useState } from "react";
import { format } from "date-fns";
import { MapPin, Users, Car, Calendar, DollarSign, PlusCircle, CheckCircle2, XCircle } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  useGetRidesSummary,
  useListRides,
  useListIntersections,
  useCreateRide,
  useListRideBookings,
  useUpdateBooking,
  getListRidesQueryKey,
  getListRideBookingsQueryKey,
  getGetRidesSummaryQueryKey,
  BookingStatus
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { PageWrapper } from "@/components/layout/page-wrapper";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import driverBg from "@/assets/driver-bg.png";

const createRideSchema = z.object({
  driverName: z.string().min(2, "Name is required"),
  driverContact: z.string().min(5, "Contact info is required"),
  vehicleDescription: z.string().min(5, "Vehicle info is required"),
  totalSeats: z.coerce.number().min(1).max(8),
  departureDate: z.string().min(1, "Date is required"),
  departureTime: z.string().min(1, "Time is required"),
  pickupIntersection: z.string().min(1, "Pickup location is required"),
  destination: z.string().min(2, "Destination is required"),
  pricePerPerson: z.coerce.number().min(0, "Price cannot be negative"),
  notes: z.string().optional(),
});

type CreateRideFormValues = z.infer<typeof createRideSchema>;

export default function DriverDashboard() {
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const { data: summary, isLoading: isLoadingSummary } = useGetRidesSummary();
  const { data: rides, isLoading: isLoadingRides } = useListRides();
  const { data: intersections } = useListIntersections();

  const createRideMutation = useCreateRide({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListRidesQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetRidesSummaryQueryKey() });
        toast.success("Ride posted successfully!");
        setIsDialogOpen(false);
        form.reset();
      },
      onError: (err: any) => {
        toast.error(err?.error || "Failed to post ride. Please try again.");
      }
    }
  });

  const form = useForm<CreateRideFormValues>({
    resolver: zodResolver(createRideSchema),
    defaultValues: {
      driverName: "",
      driverContact: "",
      vehicleDescription: "",
      totalSeats: 3,
      departureDate: format(new Date(), "yyyy-MM-dd"),
      departureTime: "06:00",
      pickupIntersection: "",
      destination: "Blue Mountain",
      pricePerPerson: 25,
      notes: "",
    },
  });

  function onSubmit(data: CreateRideFormValues) {
    createRideMutation.mutate({ data });
  }

  return (
    <PageWrapper>
      <div className="bg-black text-white relative">
        <div className="absolute inset-0 z-0">
          <img src={driverBg} alt="Driving to the mountain" className="w-full h-full object-cover opacity-40" />
          <div className="absolute inset-0 bg-gradient-to-r from-background/90 via-background/60 to-transparent"></div>
        </div>
        <div className="container mx-auto px-4 py-16 relative z-10">
          <h1 className="text-4xl font-bold mb-4">Driver Dashboard</h1>
          <p className="text-xl text-gray-300 max-w-2xl mb-8">
            Manage your rides, review passenger requests, and plan your trips to the mountains.
          </p>
          
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
            <StatCard label="Total Rides" value={summary?.totalRides} isLoading={isLoadingSummary} />
            <StatCard label="Open Rides" value={summary?.openRides} isLoading={isLoadingSummary} className="border-primary bg-primary/10 text-primary-foreground" />
            <StatCard label="Seats Available" value={summary?.totalSeatsAvailable} isLoading={isLoadingSummary} />
            <StatCard label="Total Bookings" value={summary?.totalBookings} isLoading={isLoadingSummary} />
          </div>

          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button size="lg" className="bg-accent text-accent-foreground hover:bg-accent/90">
                <PlusCircle className="mr-2 h-5 w-5" />
                Post a New Ride
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90dvh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle className="text-2xl font-display">Offer a Ride</DialogTitle>
                <DialogDescription>
                  Fill in the details for your trip. Passengers will be able to book seats instantly.
                </DialogDescription>
              </DialogHeader>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 pt-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <FormField control={form.control} name="driverName" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Your Name</FormLabel>
                        <FormControl><Input placeholder="John D." {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                    <FormField control={form.control} name="driverContact" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Contact Info (Phone/IG/Signal)</FormLabel>
                        <FormControl><Input placeholder="@johndoe or 416-555-0199" {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <FormField control={form.control} name="vehicleDescription" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Vehicle Details</FormLabel>
                        <FormControl><Input placeholder="Black Subaru Outback, Roof Box" {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                    <FormField control={form.control} name="totalSeats" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Available Passenger Seats</FormLabel>
                        <FormControl><Input type="number" min="1" max="8" {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <FormField control={form.control} name="departureDate" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Departure Date</FormLabel>
                        <FormControl><Input type="date" {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                    <FormField control={form.control} name="departureTime" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Departure Time</FormLabel>
                        <FormControl><Input type="time" {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <FormField control={form.control} name="pickupIntersection" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Pickup Location (Intersection)</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select an intersection" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {intersections?.map((intersection) => (
                              <SelectItem key={intersection.id} value={intersection.name}>
                                {intersection.name} ({intersection.area})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )} />
                    <FormField control={form.control} name="destination" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Destination Resort</FormLabel>
                        <FormControl><Input placeholder="Blue Mountain" {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <FormField control={form.control} name="pricePerPerson" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Price Per Seat ($)</FormLabel>
                        <FormControl><Input type="number" min="0" step="1" {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                  </div>

                  <FormField control={form.control} name="notes" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Additional Notes</FormLabel>
                      <FormControl>
                        <Textarea placeholder="e.g. Can fit 2 snowboards inside, leaving right on time." className="resize-none" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />

                  <Button type="submit" className="w-full" disabled={createRideMutation.isPending}>
                    {createRideMutation.isPending ? "Posting..." : "Post Ride"}
                  </Button>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="container mx-auto px-4 py-12 flex-1">
        <Tabs defaultValue="all" className="w-full">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold">Your Posted Rides</h2>
            <TabsList>
              <TabsTrigger value="all">All Rides</TabsTrigger>
              <TabsTrigger value="open">Open</TabsTrigger>
              <TabsTrigger value="full">Full</TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="all" className="mt-0">
            {isLoadingRides ? (
              <div className="space-y-4">
                <Skeleton className="h-[200px] w-full rounded-xl" />
                <Skeleton className="h-[200px] w-full rounded-xl" />
              </div>
            ) : rides && rides.length > 0 ? (
              <div className="grid grid-cols-1 gap-6">
                {rides.map(ride => (
                  <DriverRideCard key={ride.id} ride={ride} />
                ))}
              </div>
            ) : (
              <div className="text-center py-20 bg-muted/30 rounded-xl border border-dashed">
                <Car className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-xl font-bold mb-2">No rides posted yet</h3>
                <p className="text-muted-foreground mb-6">Start sharing your trips to the mountains.</p>
                <Button onClick={() => setIsDialogOpen(true)}>Post Your First Ride</Button>
              </div>
            )}
          </TabsContent>

          <TabsContent value="open" className="mt-0">
            <div className="grid grid-cols-1 gap-6">
              {rides?.filter(r => r.status === 'open').map(ride => (
                <DriverRideCard key={ride.id} ride={ride} />
              ))}
            </div>
          </TabsContent>

          <TabsContent value="full" className="mt-0">
            <div className="grid grid-cols-1 gap-6">
              {rides?.filter(r => r.status === 'full').map(ride => (
                <DriverRideCard key={ride.id} ride={ride} />
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </PageWrapper>
  );
}

function StatCard({ label, value, isLoading, className = "" }: { label: string, value?: number, isLoading: boolean, className?: string }) {
  return (
    <Card className={`overflow-hidden backdrop-blur-sm ${className}`}>
      <CardContent className="p-6">
        <p className="text-sm font-medium opacity-80 mb-1">{label}</p>
        {isLoading ? (
          <Skeleton className="h-8 w-16 bg-white/20" />
        ) : (
          <p className="text-3xl font-display font-bold">{value || 0}</p>
        )}
      </CardContent>
    </Card>
  );
}

function DriverRideCard({ ride }: { ride: any }) {
  const queryClient = useQueryClient();
  const { data: bookings, isLoading } = useListRideBookings(ride.id, {
    query: { enabled: !!ride.id, queryKey: getListRideBookingsQueryKey(ride.id) }
  });

  const updateBookingMutation = useUpdateBooking({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListRideBookingsQueryKey(ride.id) });
        queryClient.invalidateQueries({ queryKey: getListRidesQueryKey() });
      }
    }
  });

  const handleUpdateBooking = (bookingId: number, status: typeof BookingStatus[keyof typeof BookingStatus]) => {
    updateBookingMutation.mutate({ bookingId, data: { status } });
  };

  const statusColors = {
    open: "bg-green-500/10 text-green-700 border-green-500/20",
    full: "bg-blue-500/10 text-blue-700 border-blue-500/20",
    cancelled: "bg-red-500/10 text-red-700 border-red-500/20",
  };

  return (
    <Card className="overflow-hidden border-border/60 shadow-sm">
      <div className="flex flex-col md:flex-row">
        {/* Ride Info Side */}
        <div className="p-6 bg-muted/20 md:w-1/3 border-b md:border-b-0 md:border-r flex flex-col">
          <div className="flex justify-between items-start mb-4">
            <Badge variant="outline" className={statusColors[ride.status as keyof typeof statusColors]}>
              {ride.status.toUpperCase()}
            </Badge>
            <div className="text-right">
              <span className="text-sm text-muted-foreground block">Income</span>
              <span className="font-bold text-lg text-accent">${ride.pricePerPerson * (ride.totalSeats - ride.availableSeats)}</span>
            </div>
          </div>
          
          <div className="mb-2">
            <h3 className="font-bold text-xl">{ride.destination}</h3>
            <div className="text-muted-foreground text-sm flex items-center gap-1 mt-1">
              <Calendar className="w-3 h-3" />
              {format(new Date(ride.departureDate), 'MMM d, yyyy')} at {ride.departureTime}
            </div>
          </div>

          <div className="mt-4 space-y-3 flex-1">
            <div className="flex items-start gap-2 text-sm">
              <MapPin className="w-4 h-4 text-primary shrink-0 mt-0.5" />
              <span><span className="font-medium text-foreground">Pickup:</span> {ride.pickupIntersection}</span>
            </div>
            <div className="flex items-start gap-2 text-sm">
              <Users className="w-4 h-4 text-primary shrink-0 mt-0.5" />
              <span><span className="font-medium text-foreground">Seats:</span> {ride.availableSeats} of {ride.totalSeats} available</span>
            </div>
          </div>
        </div>

        {/* Bookings Side */}
        <div className="p-6 md:w-2/3">
          <h4 className="font-semibold mb-4 text-sm uppercase tracking-wider text-muted-foreground">Passenger Requests</h4>
          
          {isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          ) : bookings && bookings.length > 0 ? (
            <div className="space-y-3">
              {bookings.map(booking => (
                <div key={booking.id} className="flex flex-col sm:flex-row justify-between items-start sm:items-center p-4 rounded-lg border bg-card gap-4">
                  <div>
                    <div className="font-bold flex items-center gap-2">
                      {booking.passengerName}
                      <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                        {booking.seatsBooked} {booking.seatsBooked > 1 ? 'seats' : 'seat'}
                      </Badge>
                      {booking.status === 'pending' && <Badge variant="outline" className="bg-yellow-500/10 text-yellow-700 border-yellow-500/20 text-[10px]">PENDING</Badge>}
                      {booking.status === 'confirmed' && <Badge variant="outline" className="bg-green-500/10 text-green-700 border-green-500/20 text-[10px]">CONFIRMED</Badge>}
                      {booking.status === 'cancelled' && <Badge variant="outline" className="bg-red-500/10 text-red-700 border-red-500/20 text-[10px]">CANCELLED</Badge>}
                    </div>
                    <div className="text-sm text-muted-foreground mt-1 flex flex-col sm:flex-row gap-1 sm:gap-4">
                      <span>Contact: {booking.passengerContact}</span>
                      <span>Pickup: {booking.pickupIntersection}</span>
                    </div>
                    {booking.notes && (
                      <div className="text-sm mt-2 text-muted-foreground italic bg-muted/50 p-2 rounded">"{booking.notes}"</div>
                    )}
                  </div>
                  
                  {booking.status === 'pending' && (
                    <div className="flex gap-2 shrink-0">
                      <Button 
                        size="sm" 
                        variant="outline" 
                        className="text-red-500 hover:text-red-600 hover:bg-red-50"
                        onClick={() => handleUpdateBooking(booking.id, 'cancelled')}
                        disabled={updateBookingMutation.isPending}
                      >
                        <XCircle className="w-4 h-4 mr-1" /> Deny
                      </Button>
                      <Button 
                        size="sm" 
                        className="bg-green-600 hover:bg-green-700 text-white"
                        onClick={() => handleUpdateBooking(booking.id, 'confirmed')}
                        disabled={updateBookingMutation.isPending}
                      >
                        <CheckCircle2 className="w-4 h-4 mr-1" /> Approve
                      </Button>
                    </div>
                  )}
                  {booking.status === 'confirmed' && (
                    <Button 
                      size="sm" 
                      variant="ghost" 
                      className="text-red-500 hover:text-red-600 shrink-0"
                      onClick={() => handleUpdateBooking(booking.id, 'cancelled')}
                      disabled={updateBookingMutation.isPending}
                    >
                      Cancel
                    </Button>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground bg-muted/10 rounded-lg border border-dashed">
              No booking requests yet.
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
