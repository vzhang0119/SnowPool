import { useState } from "react";
import { Link } from "wouter";
import { format, addWeeks } from "date-fns";
import { MapPin, Users, Car, Calendar, PlusCircle, CheckCircle2, XCircle, RefreshCw, Repeat, ChevronRight, LogOut, ShieldCheck, Star, Award, UserCircle2, ExternalLink } from "lucide-react";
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
  useGetDriverProfile,
  getListRidesQueryKey,
  getListRideBookingsQueryKey,
  getGetRidesSummaryQueryKey,
  getListDriverRecurringGroupsQueryKey,
  getGetDriverProfileQueryKey,
  BookingStatus,
  type RecurringGroupWithRides,
  type DriverCompletedRide,
  type Review,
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
import { VerificationGate, useVerifiedContact } from "@/components/verification-gate";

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
  const { contact, signOut, handleVerified } = useVerifiedContact();

  return (
    <PageWrapper>
      <div className="bg-black text-white relative">
        <div className="absolute inset-0 z-0">
          <img src={driverBg} alt="Driving to the mountain" className="w-full h-full object-cover opacity-40" />
          <div className="absolute inset-0 bg-gradient-to-r from-background/90 via-background/60 to-transparent" />
        </div>
        <div className="container mx-auto px-4 py-16 relative z-10">
          <h1 className="text-4xl font-bold mb-2">Driver Dashboard</h1>
          <p className="text-xl text-gray-300 max-w-2xl">
            {contact
              ? "Manage your rides, review passenger requests, and plan your trips to the mountains."
              : "Verify your identity to post rides and manage your bookings."}
          </p>
        </div>
      </div>

      <div className="container mx-auto px-4 py-10 flex-1 max-w-6xl">
        {!contact ? (
          <div className="max-w-md mx-auto">
            <VerificationGate
              title="Driver Verification"
              description="Confirm your contact to access the driver dashboard and post rides."
              onVerified={handleVerified}
            />
          </div>
        ) : (
          <DriverContent contact={contact} onSignOut={signOut} />
        )}
      </div>
    </PageWrapper>
  );
}

function DriverContent({ contact, onSignOut }: { contact: string; onSignOut: () => void }) {
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurringDays, setRecurringDays] = useState<number[]>([6]);

  const { data: summary, isLoading: isLoadingSummary } = useGetRidesSummary();
  const { data: rides, isLoading: isLoadingRides } = useListRides();
  const { data: intersections } = useListIntersections();
  const { data: recurringGroups, isLoading: isLoadingGroups } = useListDriverRecurringGroups(
    { contact },
    { query: { enabled: contact.length >= 3, queryKey: getListDriverRecurringGroupsQueryKey({ contact }) } }
  );

  const createRideMutation = useCreateRide({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListRidesQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetRidesSummaryQueryKey() });
        toast.success("Ride posted successfully!");
        setIsDialogOpen(false);
        form.reset({ ...form.getValues(), driverContact: contact });
      },
      onError: (err: any) => {
        toast.error(err?.error || "Failed to post ride. Please try again.");
      },
    },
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
        form.reset({ ...form.getValues(), driverContact: contact });
      },
      onError: (err: any) => {
        toast.error(err?.error || "Failed to create recurring rides.");
      },
    },
  });

  const form = useForm<CreateRideFormValues>({
    resolver: zodResolver(createRideSchema),
    defaultValues: {
      driverName: "",
      driverContact: contact,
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
    setRecurringDays((prev) => prev.includes(day) ? prev.filter(d => d !== day) : [...prev, day]);
  }

  function onSubmit(data: CreateRideFormValues) {
    if (isRecurring) {
      if (recurringDays.length === 0) { toast.error("Please select at least one day of the week."); return; }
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
      if (!data.departureDate) { toast.error("Please select a departure date."); return; }
      createRideMutation.mutate({ data: { ...data, departureDate: data.departureDate! } });
    }
  }

  const dayPreview = recurringDays.length > 0
    ? `Every ${recurringDays.sort().map(d => DAY_LABELS[d]).join(" & ")} for 8 weeks`
    : "Select days above";

  const isPending = createRideMutation.isPending || createRecurringMutation.isPending;

  return (
    <>
      {/* Verified identity bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-8 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3">
        <div className="flex items-center gap-2 text-sm">
          <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
          <span className="text-emerald-800 font-medium">Driving as</span>
          <span className="font-bold text-emerald-900">{contact}</span>
        </div>
        <Button variant="ghost" size="sm" className="text-muted-foreground gap-1.5" onClick={onSignOut}>
          <LogOut className="w-3.5 h-3.5" />
          Switch Account
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <StatCard label="Total Rides" value={summary?.totalRides} isLoading={isLoadingSummary} />
        <StatCard label="Open Rides" value={summary?.openRides} isLoading={isLoadingSummary} className="border-primary bg-primary/10" />
        <StatCard label="Seats Available" value={summary?.totalSeatsAvailable} isLoading={isLoadingSummary} />
        <StatCard label="Total Bookings" value={summary?.totalBookings} isLoading={isLoadingSummary} />
      </div>

      {/* Post a Ride */}
      <div className="mb-8">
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
              <DialogDescription>Fill in the details for your trip. Toggle "Repeat weekly" to auto-create rides every week.</DialogDescription>
            </DialogHeader>

            <div className="flex items-center justify-between rounded-xl border bg-muted/30 px-4 py-3">
              <div className="flex items-center gap-3">
                <Repeat className="w-4 h-4 text-primary" />
                <div>
                  <Label htmlFor="recurring-toggle" className="text-sm font-semibold cursor-pointer">Repeat weekly</Label>
                  <p className="text-xs text-muted-foreground">Auto-create rides every selected day for 8 weeks</p>
                </div>
              </div>
              <Switch id="recurring-toggle" checked={isRecurring} onCheckedChange={setIsRecurring} />
            </div>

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
                      <FormLabel>Contact Info</FormLabel>
                      <FormControl>
                        <Input {...field} readOnly className="bg-muted/40 text-muted-foreground cursor-not-allowed" />
                      </FormControl>
                      <p className="text-xs text-muted-foreground">Pre-filled from your verified identity</p>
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
                          <SelectTrigger><SelectValue placeholder="Select an intersection" /></SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {intersections?.map(intersection => (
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
                    ? `Post Recurring Series (~${recurringDays.length * 8} rides)`
                    : "Post Ride"}
                </Button>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Rides tabs */}
      <Tabs defaultValue="all" className="w-full">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <h2 className="text-2xl font-bold">Your Posted Rides</h2>
          <TabsList>
            <TabsTrigger value="all">All Rides</TabsTrigger>
            <TabsTrigger value="open">Open</TabsTrigger>
            <TabsTrigger value="full">Full</TabsTrigger>
            <TabsTrigger value="recurring" className="flex items-center gap-1">
              <Repeat className="w-3.5 h-3.5" />Recurring
            </TabsTrigger>
            <TabsTrigger value="profile" className="flex items-center gap-1">
              <UserCircle2 className="w-3.5 h-3.5" />My Profile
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
              {rides.map(ride => <DriverRideCard key={ride.id} ride={ride} />)}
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
            {rides?.filter(r => r.status === "open").map(ride => <DriverRideCard key={ride.id} ride={ride} />)}
          </div>
        </TabsContent>

        <TabsContent value="full" className="mt-0">
          <div className="grid grid-cols-1 gap-6">
            {rides?.filter(r => r.status === "full").map(ride => <DriverRideCard key={ride.id} ride={ride} />)}
          </div>
        </TabsContent>

        <TabsContent value="recurring" className="mt-0">
          <RecurringSeriesTab
            contact={contact}
            groups={recurringGroups}
            isLoading={isLoadingGroups}
          />
        </TabsContent>

        <TabsContent value="profile" className="mt-0">
          <MyProfileTab contact={contact} />
        </TabsContent>
      </Tabs>
    </>
  );
}

function RecurringSeriesTab({
  contact,
  groups,
  isLoading,
}: {
  contact: string;
  groups?: RecurringGroupWithRides[];
  isLoading: boolean;
}) {
  const queryClient = useQueryClient();

  const cancelMutation = useCancelRecurringGroup({
    mutation: {
      onSuccess: (data) => {
        toast.success(`Cancelled ${data.cancelledCount} future ride${data.cancelledCount !== 1 ? "s" : ""}.`);
        queryClient.invalidateQueries({ queryKey: getListDriverRecurringGroupsQueryKey({ contact }) });
        queryClient.invalidateQueries({ queryKey: getListRidesQueryKey() });
      },
      onError: () => toast.error("Failed to cancel series."),
    },
  });

  return (
    <div className="space-y-6">
      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-40 w-full rounded-xl" />
          <Skeleton className="h-40 w-full rounded-xl" />
        </div>
      ) : groups && groups.length > 0 ? (
        <div className="space-y-4">
          {groups.map(item => (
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
      )}
    </div>
  );
}

function RecurringGroupCard({ item, onCancel, isCancelling }: { item: RecurringGroupWithRides; onCancel: () => void; isCancelling: boolean }) {
  const { group, rides, upcomingCount } = item;
  const upcomingRides = rides
    .filter(r => r.departureDate >= new Date().toISOString().split("T")[0] && r.status !== "cancelled")
    .sort((a, b) => a.departureDate.localeCompare(b.departureDate))
    .slice(0, 3);

  const dayNames = group.recurringDays.sort().map((d: number) => DAY_LABELS[d]).join(", ");

  return (
    <Card className="overflow-hidden border-primary/10 shadow-sm">
      <div className="bg-muted/30 border-b px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Badge className="bg-primary/10 text-primary hover:bg-primary/10 border-primary/20 text-xs">
              <Repeat className="w-3 h-3 mr-1" />Recurring
            </Badge>
            {upcomingCount > 0
              ? <Badge className="bg-green-100 text-green-700 hover:bg-green-100 text-xs">{upcomingCount} upcoming</Badge>
              : <Badge variant="secondary" className="text-xs">Series ended</Badge>
            }
          </div>
          <h3 className="font-bold text-lg">Ride to {group.destination}</h3>
          <div className="flex flex-wrap gap-3 text-sm text-muted-foreground mt-1">
            <span className="flex items-center gap-1"><RefreshCw className="w-3.5 h-3.5" />{dayNames} at {group.departureTime}</span>
            <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5" />{group.pickupIntersection}</span>
            <span className="flex items-center gap-1"><Users className="w-3.5 h-3.5" />{group.totalSeats} seats · ${group.pricePerPerson}/person</span>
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
            <XCircle className="w-4 h-4 mr-1" />Cancel All Future Rides
          </Button>
        )}
      </div>
      {upcomingRides.length > 0 && (
        <CardContent className="px-6 py-4">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">Next Dates</p>
          <div className="flex flex-wrap gap-2">
            {upcomingRides.map(ride => (
              <div key={ride.id} className="flex items-center gap-1.5 bg-muted/50 border rounded-lg px-3 py-1.5 text-sm">
                <Calendar className="w-3.5 h-3.5 text-primary" />
                <span>{format(new Date(ride.departureDate), "EEE, MMM d")}</span>
                <Badge variant="secondary" className="text-[10px] ml-1">{ride.availableSeats} left</Badge>
              </div>
            ))}
            {upcomingCount > 3 && (
              <div className="flex items-center gap-1 text-sm text-muted-foreground px-2 py-1.5">
                <ChevronRight className="w-3.5 h-3.5" />{upcomingCount - 3} more
              </div>
            )}
          </div>
        </CardContent>
      )}
    </Card>
  );
}

function StatCard({ label, value, isLoading, className = "" }: { label: string; value?: number; isLoading: boolean; className?: string }) {
  return (
    <Card className={`overflow-hidden ${className}`}>
      <CardContent className="p-6">
        <p className="text-sm font-medium opacity-80 mb-1">{label}</p>
        {isLoading ? <Skeleton className="h-8 w-16" /> : <p className="text-3xl font-display font-bold">{value || 0}</p>}
      </CardContent>
    </Card>
  );
}

function DriverRideCard({ ride }: { ride: any }) {
  const queryClient = useQueryClient();
  const { data: bookings, isLoading } = useListRideBookings(ride.id, {
    query: { enabled: !!ride.id, queryKey: getListRideBookingsQueryKey(ride.id) },
  });

  const updateBookingMutation = useUpdateBooking({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListRideBookingsQueryKey(ride.id) });
        queryClient.invalidateQueries({ queryKey: getListRidesQueryKey() });
      },
    },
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
                  <Repeat className="w-2.5 h-2.5 mr-1" />RECURRING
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
            <p className="text-sm text-muted-foreground">{format(new Date(ride.departureDate), "EEE, MMM d, yyyy")} · {ride.departureTime}</p>
          </div>

          <div className="space-y-2 text-sm text-muted-foreground mt-auto pt-4">
            <div className="flex items-center gap-2">
              <MapPin className="w-3.5 h-3.5 text-primary shrink-0" />
              <span>{ride.pickupIntersection}</span>
            </div>
            <div className="flex items-center gap-2">
              <Users className="w-3.5 h-3.5 text-primary shrink-0" />
              <span>{ride.availableSeats} of {ride.totalSeats} seats available</span>
            </div>
            <div className="flex items-center gap-2">
              <Car className="w-3.5 h-3.5 text-primary shrink-0" />
              <span>{ride.vehicleDescription}</span>
            </div>
          </div>
        </div>

        <div className="p-6 flex-1">
          <div className="flex items-center justify-between mb-4">
            <h4 className="font-semibold text-base">Booking Requests</h4>
            {bookings && bookings.length > 0 && (
              <Badge variant="secondary">{bookings.length} request{bookings.length !== 1 ? "s" : ""}</Badge>
            )}
          </div>

          {isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          ) : bookings && bookings.length > 0 ? (
            <div className="space-y-3">
              {bookings.map(booking => (
                <div key={booking.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-xl bg-muted/30 border">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium text-sm">{booking.passengerName}</span>
                      <Badge
                        variant="outline"
                        className={`text-[10px] ${booking.status === "confirmed" ? "text-green-600 border-green-400/40 bg-green-50" : booking.status === "pending" ? "text-yellow-600 border-yellow-400/40 bg-yellow-50" : "text-muted-foreground"}`}
                      >
                        {booking.status}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">{booking.pickupIntersection} · {booking.seatsBooked} seat{booking.seatsBooked !== 1 ? "s" : ""} · {booking.passengerContact}</p>
                    {booking.notes && <p className="text-xs text-muted-foreground italic mt-1">{booking.notes}</p>}
                  </div>

                  {booking.status === "pending" && (
                    <div className="flex gap-2 shrink-0">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 text-green-600 border-green-200 hover:bg-green-50 gap-1"
                        onClick={() => handleUpdateBooking(booking.id, BookingStatus.confirmed)}
                        disabled={updateBookingMutation.isPending}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />Confirm
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 text-red-500 border-red-200 hover:bg-red-50 gap-1"
                        onClick={() => handleUpdateBooking(booking.id, BookingStatus.cancelled)}
                        disabled={updateBookingMutation.isPending}
                      >
                        <XCircle className="w-3.5 h-3.5" />Decline
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <Users className="w-8 h-8 mx-auto mb-2 opacity-30" />
              <p className="text-sm">No booking requests yet.</p>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}

// ─── My Profile Tab ───────────────────────────────────────────────────────────

function StarRow({ rating, size = "sm" }: { rating: number; size?: "sm" | "lg" }) {
  const cls = size === "lg" ? "w-6 h-6" : "w-4 h-4";
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map(star => (
        <Star
          key={star}
          className={`${cls} ${star <= rating ? "fill-yellow-400 text-yellow-400" : "text-muted-foreground/30"}`}
        />
      ))}
    </div>
  );
}

function anonymizeName(fullName: string) {
  const parts = fullName.trim().split(" ");
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1][0]}.`;
}

function ProfileStatCard({ label, value, icon }: { label: string; value: string | number; icon: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center bg-card border rounded-2xl p-5 shadow-sm text-center gap-2">
      <div className="text-primary/70">{icon}</div>
      <div className="text-3xl font-display font-bold">{value}</div>
      <div className="text-sm text-muted-foreground">{label}</div>
    </div>
  );
}

function MyProfileTab({ contact }: { contact: string }) {
  const { data: profile, isLoading, isError } = useGetDriverProfile(
    { contact },
    { query: { enabled: !!contact, queryKey: getGetDriverProfileQueryKey({ contact }) } }
  );

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-40 w-full rounded-2xl" />
        <div className="grid grid-cols-3 gap-4">
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
        </div>
        <Skeleton className="h-48 rounded-2xl" />
      </div>
    );
  }

  if (isError || !profile) {
    return (
      <div className="text-center py-20 bg-muted/30 rounded-xl border border-dashed">
        <UserCircle2 className="w-12 h-12 mx-auto text-muted-foreground mb-4 opacity-40" />
        <h3 className="text-xl font-bold mb-2">No profile yet</h3>
        <p className="text-muted-foreground max-w-sm mx-auto">
          Your public driver profile will appear here once you've completed your first ride and received a passenger review.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Hero card */}
      <div className="bg-card border rounded-2xl p-8 shadow-sm flex flex-col sm:flex-row items-center sm:items-start gap-6">
        <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
          <span className="text-3xl font-display font-bold text-primary">
            {profile.driverName.charAt(0).toUpperCase()}
          </span>
        </div>
        <div className="flex-1 text-center sm:text-left">
          <h2 className="text-3xl font-display font-bold mb-1">{profile.driverName}</h2>
          <div className="flex items-center justify-center sm:justify-start gap-2 mb-3">
            {profile.averageRating !== null ? (
              <>
                <StarRow rating={Math.round(profile.averageRating)} size="lg" />
                <span className="text-xl font-bold">{profile.averageRating.toFixed(1)}</span>
                <span className="text-muted-foreground">
                  ({profile.totalReviews} {profile.totalReviews === 1 ? "review" : "reviews"})
                </span>
              </>
            ) : (
              <span className="text-muted-foreground italic">No reviews yet</span>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
            <Badge className="bg-primary/10 text-primary hover:bg-primary/20 px-3 py-1">
              Verified Driver
            </Badge>
            <Link href={`/driver-profile?driver=${encodeURIComponent(contact)}`}>
              <Button variant="outline" size="sm" className="gap-1.5 h-8 text-xs">
                <ExternalLink className="w-3 h-3" />
                View Public Profile
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        <ProfileStatCard label="Completed Trips" value={profile.totalCompletedRides} icon={<Award className="w-6 h-6" />} />
        <ProfileStatCard label="Passengers Carried" value={profile.totalPassengersCarried} icon={<Users className="w-6 h-6" />} />
        <ProfileStatCard label="Total Reviews" value={profile.totalReviews} icon={<Star className="w-6 h-6" />} />
      </div>

      {/* Trip history with reviews */}
      <div>
        <h3 className="text-xl font-bold mb-5">Trip History &amp; Reviews</h3>
        {profile.completedRides.length === 0 ? (
          <div className="bg-muted/30 border border-dashed rounded-xl p-10 text-center">
            <Car className="w-10 h-10 mx-auto text-muted-foreground mb-3 opacity-40" />
            <p className="text-muted-foreground">No completed trips yet.</p>
          </div>
        ) : (
          <div className="space-y-5">
            {profile.completedRides.map((ride: DriverCompletedRide) => (
              <Card key={ride.id} className="border-primary/10 shadow-sm overflow-hidden">
                <div className="bg-muted/30 border-b px-6 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h4 className="font-bold text-lg">Ride to {ride.destination}</h4>
                      <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground mt-1">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5" />
                          {format(new Date(ride.departureDate), "MMM d, yyyy")} · {ride.departureTime}
                        </span>
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5" />
                          {ride.pickupIntersection}
                        </span>
                        <span className="flex items-center gap-1">
                          <Users className="w-3.5 h-3.5" />
                          {ride.totalPassengers} {ride.totalPassengers === 1 ? "passenger" : "passengers"}
                        </span>
                      </div>
                    </div>
                    <Badge className="bg-green-100 text-green-700 hover:bg-green-100 shrink-0">Completed</Badge>
                  </div>
                </div>
                <CardContent className="p-6">
                  {ride.reviews.length === 0 ? (
                    <p className="text-sm text-muted-foreground italic">No reviews for this trip yet.</p>
                  ) : (
                    <div className="space-y-5">
                      {ride.reviews.map((review: Review) => (
                        <div key={review.id} className="flex gap-4">
                          <div className="w-9 h-9 rounded-full bg-muted flex items-center justify-center shrink-0 text-sm font-bold text-foreground">
                            {review.passengerName.charAt(0).toUpperCase()}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                              <span className="font-semibold text-sm">{anonymizeName(review.passengerName)}</span>
                              <div className="flex items-center gap-2">
                                <StarRow rating={review.rating} />
                                <span className="text-xs text-muted-foreground">
                                  {format(new Date(review.createdAt), "MMM d, yyyy")}
                                </span>
                              </div>
                            </div>
                            {review.reviewText && (
                              <p className="text-sm text-foreground/80 leading-relaxed">{review.reviewText}</p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
