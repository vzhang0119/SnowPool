import { useState } from "react";
import { format, addWeeks } from "date-fns";
import { MapPin, Users, Car, Calendar, PlusCircle, CheckCircle2, XCircle, RefreshCw, Repeat, ChevronRight } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  useGetRidesSummary,
  useListRides,
  useListIntersections,
  useCreateRide,
  useCreateRecurringRide,
  useListDriverRecurringGroups,
  useCancelRecurringGroup,
  useListRideBookings,
  useUpdateBooking,
  getListRidesQueryKey,
  getListRideBookingsQueryKey,
  getGetRidesSummaryQueryKey,
  getListDriverRecurringGroupsQueryKey,
  BookingStatus,
  type RecurringGroupWithRides,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { PageWrapper } from "@/components/layout/page-wrapper";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import driverBg from "@/assets/driver-bg.png";

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const createRideSchema = z.object({
  driverName: z.string().min(2, "Name is required"),
  driverContact: z.string().min(5, "Contact info is required"),
  vehicleDescription: z.string().min(5, "Vehicle info is required"),
  totalSeats: z.coerce.number().min(1).max(8),
  departureDate: z.string().optional(),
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
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurringDays, setRecurringDays] = useState<number[]>([6]); // Default: Saturday
  const [recurringContactQuery, setRecurringContactQuery] = useState("");

  const { data: summary, isLoading: isLoadingSummary } = useGetRidesSummary();
  const { data: rides, isLoading: isLoadingRides } = useListRides();
  const { data: intersections } = useListIntersections();
  const { data: recurringGroups, isLoading: isLoadingGroups } = useListDriverRecurringGroups(
    { contact: recurringContactQuery },
    { query: { enabled: recurringContactQuery.length >= 5, queryKey: getListDriverRecurringGroupsQueryKey({ contact: recurringContactQuery }) } }
  );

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

  const createRecurringMutation = useCreateRecurringRide({
    mutation: {
      onSuccess: (data) => {
        queryClient.invalidateQueries({ queryKey: getListRidesQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetRidesSummaryQueryKey() });
        toast.success(`Recurring series created! ${data.totalCreated} rides posted over 8 weeks.`);
        setIsDialogOpen(false);
        setIsRecurring(false);
        setRecurringDays([6]);
        form.reset();
      },
      onError: (err: any) => {
        toast.error(err?.error || "Failed to create recurring rides.");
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

  function toggleDay(day: number) {
    setRecurringDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  }

  function onSubmit(data: CreateRideFormValues) {
    if (isRecurring) {
      if (recurringDays.length === 0) {
        toast.error("Please select at least one day of the week.");
        return;
      }
      createRecurringMutation.mutate({
        data: {
          driverName: data.driverName,
          driverContact: data.driverContact,
          vehicleDescription: data.vehicleDescription,
          totalSeats: data.totalSeats,
          departureTime: data.departureTime,
          pickupIntersection: data.pickupIntersection,
          destination: data.destination,
          pricePerPerson: data.pricePerPerson,
          notes: data.notes || null,
          recurringDays,
        },
      });
    } else {
      if (!data.departureDate) {
        toast.error("Please select a departure date.");
        return;
      }
      createRideMutation.mutate({ data: { ...data, departureDate: data.departureDate! } });
    }
  }

  const dayPreview = recurringDays.length > 0
    ? `Every ${recurringDays.sort().map((d) => DAY_LABELS[d]).join(" & ")} for 8 weeks`
    : "Select days above";

  const isPending = createRideMutation.isPending || createRecurringMutation.isPending;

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

          <Dialog open={isDialogOpen} onOpenChange={(open) => { setIsDialogOpen(open); if (!open) { setIsRecurring(false); setRecurringDays([6]); } }}>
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
                  Fill in the details for your trip. Toggle "Repeat weekly" to auto-create rides every week.
                </DialogDescription>
              </DialogHeader>

              {/* Recurring toggle */}
              <div className="flex items-center justify-between rounded-xl border bg-muted/30 px-4 py-3">
                <div className="flex items-center gap-3">
                  <Repeat className="w-4 h-4 text-primary" />
                  <div>
                    <Label htmlFor="recurring-toggle" className="text-sm font-semibold cursor-pointer">Repeat weekly</Label>
                    <p className="text-xs text-muted-foreground">Auto-create rides every selected day for 8 weeks</p>
                  </div>
                </div>
                <Switch
                  id="recurring-toggle"
                  checked={isRecurring}
                  onCheckedChange={setIsRecurring}
                />
              </div>

              {/* Day of week picker (shown when recurring) */}
              {isRecurring && (
                <div className="space-y-3">
                  <p className="text-sm font-medium">Repeat on</p>
                  <div className="flex gap-2 flex-wrap">
                    {DAY_LABELS.map((label, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => toggleDay(idx)}
                        className={`w-12 h-12 rounded-full text-sm font-semibold border-2 transition-colors ${
                          recurringDays.includes(idx)
                            ? "bg-primary text-primary-foreground border-primary"
                            : "border-border text-muted-foreground hover:border-primary/50"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div className="bg-primary/5 border border-primary/20 rounded-lg px-4 py-2 flex items-center gap-2 text-sm text-primary">
                    <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                    <span>{dayPreview}</span>
                  </div>
                </div>
              )}

              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 pt-2">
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
                    {!isRecurring && (
                      <FormField control={form.control} name="departureDate" render={({ field }) => (
                        <FormItem>
                          <FormLabel>Departure Date</FormLabel>
                          <FormControl><Input type="date" {...field} /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )} />
                    )}
                    <FormField control={form.control} name="departureTime" render={({ field }) => (
                      <FormItem className={isRecurring ? "col-span-2 md:col-span-1" : ""}>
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

                  <Button type="submit" className="w-full" disabled={isPending}>
                    {isPending
                      ? "Posting..."
                      : isRecurring
                      ? `Post Recurring Series (${recurringDays.length === 0 ? "0" : "~" + (recurringDays.length * 8)} rides)`
                      : "Post Ride"}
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
              <TabsTrigger value="recurring" className="flex items-center gap-1">
                <Repeat className="w-3.5 h-3.5" />
                Recurring
              </TabsTrigger>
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

          <TabsContent value="recurring" className="mt-0">
            <RecurringSeriesTab
              contactQuery={recurringContactQuery}
              onContactChange={setRecurringContactQuery}
              groups={recurringGroups}
              isLoading={isLoadingGroups}
            />
          </TabsContent>
        </Tabs>
      </div>
    </PageWrapper>
  );
}

function RecurringSeriesTab({
  contactQuery,
  onContactChange,
  groups,
  isLoading,
}: {
  contactQuery: string;
  onContactChange: (v: string) => void;
  groups?: RecurringGroupWithRides[];
  isLoading: boolean;
}) {
  const queryClient = useQueryClient();

  const cancelMutation = useCancelRecurringGroup({
    mutation: {
      onSuccess: (data, vars) => {
        toast.success(`Cancelled ${data.cancelledCount} future ride${data.cancelledCount !== 1 ? "s" : ""}.`);
        queryClient.invalidateQueries({ queryKey: getListDriverRecurringGroupsQueryKey({ contact: contactQuery }) });
        queryClient.invalidateQueries({ queryKey: getListRidesQueryKey() });
      },
      onError: () => toast.error("Failed to cancel series."),
    },
  });

  return (
    <div className="space-y-6">
      <Card className="border-primary/20">
        <CardContent className="pt-6">
          <div className="flex gap-3 items-end">
            <div className="flex-1">
              <Label className="text-sm font-medium mb-2 block">Your Contact Info</Label>
              <Input
                placeholder="Enter your phone/IG to view your recurring series"
                value={contactQuery}
                onChange={(e) => onContactChange(e.target.value)}
              />
            </div>
          </div>
          <p className="text-xs text-muted-foreground mt-2">
            Enter the same contact you used when posting recurring rides.
          </p>
        </CardContent>
      </Card>

      {contactQuery.length >= 5 && (
        isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-40 w-full rounded-xl" />
            <Skeleton className="h-40 w-full rounded-xl" />
          </div>
        ) : groups && groups.length > 0 ? (
          <div className="space-y-4">
            {groups.map((item) => (
              <RecurringGroupCard
                key={item.group.id}
                item={item}
                onCancel={() => cancelMutation.mutate({ groupId: item.group.id })}
                isCancelling={cancelMutation.isPending}
              />
            ))}
          </div>
        ) : (
          <div className="text-center py-16 bg-muted/30 rounded-xl border border-dashed">
            <Repeat className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
            <h3 className="font-bold text-lg mb-1">No recurring series found</h3>
            <p className="text-muted-foreground text-sm">Post a ride with "Repeat weekly" enabled to create your first series.</p>
          </div>
        )
      )}

      {contactQuery.length < 5 && (
        <div className="text-center py-16 bg-muted/30 rounded-xl border border-dashed">
          <Repeat className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
          <p className="text-muted-foreground">Enter your contact info above to view your recurring ride series.</p>
        </div>
      )}
    </div>
  );
}

function RecurringGroupCard({
  item,
  onCancel,
  isCancelling,
}: {
  item: RecurringGroupWithRides;
  onCancel: () => void;
  isCancelling: boolean;
}) {
  const { group, rides, upcomingCount, cancelledCount } = item;
  const upcomingRides = rides
    .filter((r) => r.departureDate >= new Date().toISOString().split("T")[0] && r.status !== "cancelled")
    .sort((a, b) => a.departureDate.localeCompare(b.departureDate))
    .slice(0, 3);

  const dayNames = group.recurringDays
    .sort()
    .map((d: number) => DAY_LABELS[d])
    .join(", ");

  return (
    <Card className="overflow-hidden border-primary/10 shadow-sm">
      <div className="bg-muted/30 border-b px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Badge className="bg-primary/10 text-primary hover:bg-primary/10 border-primary/20 text-xs">
              <Repeat className="w-3 h-3 mr-1" />
              Recurring
            </Badge>
            {upcomingCount > 0 ? (
              <Badge className="bg-green-100 text-green-700 hover:bg-green-100 text-xs">{upcomingCount} upcoming</Badge>
            ) : (
              <Badge variant="secondary" className="text-xs">Series ended</Badge>
            )}
          </div>
          <h3 className="font-bold text-lg">Ride to {group.destination}</h3>
          <div className="flex flex-wrap gap-3 text-sm text-muted-foreground mt-1">
            <span className="flex items-center gap-1">
              <RefreshCw className="w-3.5 h-3.5" />
              {dayNames} at {group.departureTime}
            </span>
            <span className="flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5" />
              {group.pickupIntersection}
            </span>
            <span className="flex items-center gap-1">
              <Users className="w-3.5 h-3.5" />
              {group.totalSeats} seats · ${group.pricePerPerson}/person
            </span>
          </div>
        </div>
        {upcomingCount > 0 && (
          <Button
            size="sm"
            variant="outline"
            className="text-red-500 hover:text-red-600 hover:bg-red-50 border-red-200 shrink-0"
            onClick={onCancel}
            disabled={isCancelling}
          >
            <XCircle className="w-4 h-4 mr-1" />
            Cancel All Future Rides
          </Button>
        )}
      </div>

      {upcomingRides.length > 0 && (
        <CardContent className="px-6 py-4">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">Next Dates</p>
          <div className="flex flex-wrap gap-2">
            {upcomingRides.map((ride) => (
              <div
                key={ride.id}
                className="flex items-center gap-1.5 bg-muted/50 border rounded-lg px-3 py-1.5 text-sm"
              >
                <Calendar className="w-3.5 h-3.5 text-primary" />
                <span>{format(new Date(ride.departureDate), "EEE, MMM d")}</span>
                <Badge variant="secondary" className="text-[10px] ml-1">
                  {ride.availableSeats} left
                </Badge>
              </div>
            ))}
            {upcomingCount > 3 && (
              <div className="flex items-center gap-1 text-sm text-muted-foreground px-2 py-1.5">
                <ChevronRight className="w-3.5 h-3.5" />
                {upcomingCount - 3} more
              </div>
            )}
          </div>
        </CardContent>
      )}
    </Card>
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

  const statusColors: Record<string, string> = {
    open: "bg-green-500/10 text-green-700 border-green-500/20",
    full: "bg-blue-500/10 text-blue-700 border-blue-500/20",
    cancelled: "bg-red-500/10 text-red-700 border-red-500/20",
    in_progress: "bg-yellow-500/10 text-yellow-700 border-yellow-500/20",
    completed: "bg-gray-500/10 text-gray-600 border-gray-500/20",
  };

  return (
    <Card className="overflow-hidden border-border/60 shadow-sm">
      <div className="flex flex-col md:flex-row">
        <div className="p-6 bg-muted/20 md:w-1/3 border-b md:border-b-0 md:border-r flex flex-col">
          <div className="flex justify-between items-start mb-4">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant="outline" className={statusColors[ride.status] || ""}>
                {ride.status.toUpperCase()}
              </Badge>
              {ride.recurringGroupId && (
                <Badge className="bg-primary/10 text-primary hover:bg-primary/10 border-primary/20 text-[10px] px-1.5">
                  <Repeat className="w-2.5 h-2.5 mr-1" />
                  RECURRING
                </Badge>
              )}
            </div>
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
