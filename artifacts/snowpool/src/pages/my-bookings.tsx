import { useState } from "react";
import { Link } from "wouter";
import { format } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";
import {
  Search, CalendarIcon, MapPin, Users, Ticket, User, XCircle, Bell,
  BellOff, BellRing, Star, Car, Copy, CheckCircle2, AlertCircle,
  Tag, ShieldCheck, GraduationCap,
} from "lucide-react";
import {
  useLookupBookings, getLookupBookingsQueryKey, useCancelBooking,
  useListBundleClaimsByBookings, getListBundleClaimsByBookingsQueryKey,
  type BundleClaimWithDetails,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { PageWrapper } from "@/components/layout/page-wrapper";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useRideNotifications } from "@/hooks/use-ride-notifications";
import { ReviewDialog } from "@/components/review-dialog";

const DEAL_TYPE_LABEL: Record<string, { label: string; icon: React.ReactNode }> = {
  carpool_bundle: { label: "Carpool + Lesson", icon: <Car className="w-3.5 h-3.5 text-emerald-600" /> },
  rider_bundle: { label: "Give a Ride", icon: <Users className="w-3.5 h-3.5 text-sky-600" /> },
};

export default function MyBookings() {
  const [inputValue, setInputValue] = useState("");
  const [searchContact, setSearchContact] = useState("");
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: bookings, isLoading, isError } = useLookupBookings(
    { contact: searchContact },
    {
      query: {
        enabled: !!searchContact,
        queryKey: getLookupBookingsQueryKey({ contact: searchContact }),
        refetchInterval: 30000,
      },
    }
  );

  const { permission, requestPermission } = useRideNotifications(bookings);
  const [selectedBookingForReview, setSelectedBookingForReview] = useState<any>(null);

  // Fetch bundle claims for all of the student's bookings
  const bookingIds = bookings?.map(b => b.id) ?? [];
  const bookingIdsParam = bookingIds.length > 0 ? bookingIds.join(",") : undefined;

  const { data: deals, isLoading: dealsLoading } = useListBundleClaimsByBookings(
    { bookingIds: bookingIdsParam ?? "" },
    {
      query: {
        queryKey: getListBundleClaimsByBookingsQueryKey({ bookingIds: bookingIdsParam ?? "" }),
        enabled: bookingIds.length > 0,
      },
    }
  );

  const cancelBooking = useCancelBooking({
    mutation: {
      onSuccess: () => {
        toast({ title: "Booking Cancelled", description: "Your booking has been successfully cancelled." });
        queryClient.invalidateQueries({ queryKey: getLookupBookingsQueryKey({ contact: searchContact }) });
      },
      onError: () => {
        toast({ title: "Failed to cancel", description: "An unexpected error occurred.", variant: "destructive" });
      },
    },
  });

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim()) return;
    setSearchContact(inputValue.trim());
  };

  const handleEnableNotifications = async () => {
    if (typeof Notification === "undefined") {
      toast({ title: "Not supported", description: "Your browser does not support notifications.", variant: "destructive" });
      return;
    }
    if (permission === "denied") {
      toast({ title: "Notifications blocked", description: "Please allow notifications in your browser settings.", variant: "destructive" });
      return;
    }
    const result = await requestPermission();
    if (result === "granted") {
      toast({ title: "Notifications enabled", description: "You'll be alerted when your ride status changes." });
    }
  };

  const getBookingStatusBadge = (status: string) => {
    switch (status) {
      case "confirmed": return <Badge className="bg-green-500/10 text-green-700 hover:bg-green-500/20 border-green-500/20">Confirmed</Badge>;
      case "pending": return <Badge className="bg-yellow-500/10 text-yellow-700 hover:bg-yellow-500/20 border-yellow-500/20">Pending</Badge>;
      case "cancelled": return <Badge variant="outline" className="text-muted-foreground bg-muted/50">Cancelled</Badge>;
      default: return <Badge variant="outline">{status}</Badge>;
    }
  };

  const getRideStatusBadge = (status: string) => {
    switch (status) {
      case "open": return <Badge className="bg-blue-500/10 text-blue-700 hover:bg-blue-500/20 border-blue-500/20">Open</Badge>;
      case "full": return <Badge className="bg-orange-500/10 text-orange-700 hover:bg-orange-500/20 border-orange-500/20">Full</Badge>;
      case "in_progress":
        return (
          <Badge className="bg-cyan-500/10 text-cyan-700 hover:bg-cyan-500/20 border-cyan-500/20 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-500 animate-pulse" />In Progress
          </Badge>
        );
      case "completed": return <Badge className="bg-green-500/10 text-green-700 hover:bg-green-500/20 border-green-500/20">Completed</Badge>;
      case "cancelled": return <Badge variant="outline" className="text-muted-foreground bg-muted/50">Cancelled</Badge>;
      default: return <Badge variant="outline">{status}</Badge>;
    }
  };

  const notificationButtonProps = () => {
    if (typeof Notification === "undefined") return null;
    if (permission === "granted") return { icon: <BellRing className="w-4 h-4" />, label: "Notifications On", variant: "outline" as const, className: "text-green-700 border-green-500/30 bg-green-500/5 hover:bg-green-500/10", disabled: true };
    if (permission === "denied") return { icon: <BellOff className="w-4 h-4" />, label: "Notifications Blocked", variant: "outline" as const, className: "text-muted-foreground", disabled: false };
    return { icon: <Bell className="w-4 h-4" />, label: "Enable Notifications", variant: "outline" as const, className: "text-primary border-primary/30 hover:bg-primary/5", disabled: false };
  };

  const sortedBookings = bookings ? [...bookings].sort((a, b) => {
    const aEnded = a.status === "cancelled" || ["completed", "cancelled"].includes(a.ride.status);
    const bEnded = b.status === "cancelled" || ["completed", "cancelled"].includes(b.ride.status);
    if (aEnded && !bEnded) return 1;
    if (!aEnded && bEnded) return -1;
    return new Date(a.ride.departureDate).getTime() - new Date(b.ride.departureDate).getTime();
  }) : [];

  const notifProps = notificationButtonProps();
  const hasResults = searchContact && sortedBookings.length > 0;
  const dealsCount = deals?.length ?? 0;

  return (
    <PageWrapper>
      {/* Hero */}
      <section className="bg-muted/30 py-12 md:py-16 border-b">
        <div className="container mx-auto px-4 max-w-4xl text-center">
          <Badge className="bg-primary/10 text-primary hover:bg-primary/20 border-primary/20 mb-4">
            <Ticket className="w-3 h-3 mr-1" />
            Passenger Access
          </Badge>
          <h1 className="text-4xl md:text-5xl font-bold mb-4">My Bookings</h1>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            Enter your contact info to see all your rides and manage your upcoming snowboard trips.
          </p>
        </div>
      </section>

      {/* Search */}
      <section className="container mx-auto px-4 py-8 -mt-8 relative z-10">
        <Card className="max-w-2xl mx-auto shadow-md border-primary/10">
          <CardContent className="pt-6">
            <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-4">
              <div className="flex-1 relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                <Input
                  data-testid="contact-input"
                  placeholder="Phone number or email address..."
                  className="pl-10 h-12 text-lg"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                />
              </div>
              <Button data-testid="search-button" type="submit" size="lg" className="h-12 px-8" disabled={!inputValue.trim()}>
                Find My Bookings
              </Button>
            </form>
          </CardContent>
        </Card>
      </section>

      {/* Results */}
      <section className="container mx-auto px-4 py-8 mb-16 max-w-5xl">
        {isError && (
          <Alert variant="destructive" className="max-w-2xl mx-auto mb-6">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Error looking up bookings</AlertTitle>
            <AlertDescription>We couldn't retrieve your bookings. Please try again later.</AlertDescription>
          </Alert>
        )}

        {searchContact && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <h2 className="text-2xl font-bold">Results for "{searchContact}"</h2>
              {sortedBookings.length > 0 && notifProps && (
                <Button
                  data-testid="enable-notifications-button"
                  variant={notifProps.variant}
                  size="sm"
                  className={notifProps.className}
                  disabled={notifProps.disabled}
                  onClick={handleEnableNotifications}
                >
                  {notifProps.icon}
                  <span className="ml-1.5">{notifProps.label}</span>
                </Button>
              )}
            </div>
            <div className="flex items-center gap-2">
              {permission === "granted" && sortedBookings.length > 0 && (
                <span className="text-xs text-muted-foreground">Checking for updates every 30s</span>
              )}
              <Button variant="ghost" size="sm" onClick={() => setSearchContact("")}>Clear Search</Button>
            </div>
          </div>
        )}

        {isLoading ? (
          <div className="grid gap-6 md:grid-cols-2">
            {[1, 2].map(i => (
              <Card key={i} className="overflow-hidden">
                <CardContent className="pt-6 space-y-4">
                  <Skeleton className="h-6 w-1/3" />
                  <Skeleton className="h-4 w-1/2" />
                  <Skeleton className="h-4 w-2/3" />
                  <Separator />
                  <Skeleton className="h-8 w-3/4" />
                  <Skeleton className="h-20 w-full" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : searchContact && sortedBookings.length === 0 ? (
          <div className="text-center py-16 bg-muted/30 rounded-2xl border border-dashed max-w-2xl mx-auto">
            <Ticket className="w-12 h-12 mx-auto text-muted-foreground mb-4 opacity-50" />
            <h3 className="text-xl font-bold mb-2">No bookings found</h3>
            <p className="text-muted-foreground max-w-md mx-auto">
              No rides booked with "{searchContact}". Try a different phone number or email, or find a new ride.
            </p>
            <div className="mt-6">
              <Link href="/"><Button>Find a Ride</Button></Link>
            </div>
          </div>
        ) : hasResults ? (
          <Tabs defaultValue="rides">
            <TabsList className="mb-6">
              <TabsTrigger value="rides" className="gap-2">
                <Ticket className="w-4 h-4" />
                My Rides
                <Badge variant="secondary" className="ml-1 text-xs">{sortedBookings.length}</Badge>
              </TabsTrigger>
              <TabsTrigger value="deals" className="gap-2">
                <Tag className="w-4 h-4" />
                My Deals
                {dealsCount > 0 && (
                  <Badge className="ml-1 text-xs bg-emerald-500 text-white hover:bg-emerald-500">{dealsCount}</Badge>
                )}
              </TabsTrigger>
            </TabsList>

            {/* Rides Tab */}
            <TabsContent value="rides">
              <div className="grid gap-6 md:grid-cols-2">
                {sortedBookings.map((booking) => (
                  <Card key={booking.id} className="flex flex-col overflow-hidden transition-all hover:shadow-md">
                    <div className="bg-muted/40 p-4 border-b flex justify-between items-start">
                      <div>
                        <div className="text-sm font-medium text-muted-foreground mb-1 flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5" />
                          Passenger Details
                        </div>
                        <div className="font-semibold text-lg">{booking.passengerName}</div>
                        <div className="text-sm text-muted-foreground">{booking.passengerContact}</div>
                      </div>
                      <div className="text-right space-y-2">
                        {getBookingStatusBadge(booking.status)}
                        <div className="text-sm font-medium bg-background px-2 py-1 rounded-md border inline-flex items-center gap-1.5">
                          <Users className="w-3.5 h-3.5 text-primary" />
                          {booking.seatsBooked} {booking.seatsBooked === 1 ? "seat" : "seats"}
                        </div>
                      </div>
                    </div>

                    <CardContent className="p-5 flex-1">
                      <div className="mb-4">
                        <div className="text-sm font-medium text-muted-foreground mb-1">Your Pickup Location</div>
                        <div className="flex items-start gap-2 bg-secondary/50 p-3 rounded-lg border">
                          <MapPin className="w-4 h-4 text-primary mt-0.5 shrink-0" />
                          <span className="font-medium">{booking.pickupIntersection}</span>
                        </div>
                      </div>

                      <Separator className="my-5" />

                      <div className="space-y-4">
                        <div className="flex justify-between items-start">
                          <div>
                            <div className="text-sm font-medium text-primary uppercase tracking-wider mb-1 flex items-center gap-1">
                              <CalendarIcon className="w-3.5 h-3.5" />
                              {format(new Date(booking.ride.departureDate), "MMM d, yyyy")} &bull; {booking.ride.departureTime}
                            </div>
                            <h3 className="text-xl font-bold leading-tight">{booking.ride.destination}</h3>
                          </div>
                          <div>{getRideStatusBadge(booking.ride.status)}</div>
                        </div>

                        <div className="grid grid-cols-2 gap-y-3 gap-x-4 text-sm mt-4 bg-muted/20 p-4 rounded-xl border border-border/50">
                          <div>
                            <span className="text-muted-foreground block text-xs mb-0.5">Driver</span>
                            <span className="font-medium">{booking.ride.driverName}</span>
                          </div>
                          <div>
                            <span className="text-muted-foreground block text-xs mb-0.5">Driver Contact</span>
                            <span className="font-medium">{booking.ride.driverContact}</span>
                          </div>
                          <div className="col-span-2">
                            <span className="text-muted-foreground block text-xs mb-0.5">Vehicle</span>
                            <span className="font-medium">{booking.ride.vehicleDescription}</span>
                          </div>
                          <div>
                            <span className="text-muted-foreground block text-xs mb-0.5">Price per seat</span>
                            <span className="font-medium">${booking.ride.pricePerPerson}</span>
                          </div>
                          <div>
                            <span className="text-muted-foreground block text-xs mb-0.5">Total</span>
                            <span className="font-medium">${(booking.ride.pricePerPerson * booking.seatsBooked).toFixed(2)}</span>
                          </div>
                        </div>
                      </div>

                      {/* Show deal count for this booking */}
                      {deals && deals.filter(d => d.bookingId === booking.id).length > 0 && (
                        <div className="mt-3 flex items-center gap-2 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                          <Tag className="w-3.5 h-3.5 shrink-0" />
                          {deals.filter(d => d.bookingId === booking.id).length} bundle deal{deals.filter(d => d.bookingId === booking.id).length !== 1 ? "s" : ""} linked to this booking
                        </div>
                      )}
                    </CardContent>

                    {booking.status !== "cancelled" && (
                      <CardFooter className="p-4 pt-0 border-t bg-muted/10 mt-auto flex flex-col gap-2">
                        {booking.ride.status === "completed" ? (
                          <Button
                            variant="outline"
                            className="w-full text-accent hover:text-accent hover:bg-accent/10 border-accent/20"
                            onClick={() => setSelectedBookingForReview(booking)}
                            data-testid={`review-booking-${booking.id}`}
                          >
                            <Star className="w-4 h-4 mr-2" />
                            Leave a Review
                          </Button>
                        ) : (
                          <Button
                            variant="outline"
                            className="w-full text-destructive hover:bg-destructive hover:text-destructive-foreground border-destructive/20"
                            onClick={() => {
                              if (confirm("Are you sure you want to cancel this booking?")) {
                                cancelBooking.mutate({ bookingId: booking.id });
                              }
                            }}
                            disabled={cancelBooking.isPending}
                            data-testid={`cancel-booking-${booking.id}`}
                          >
                            {cancelBooking.isPending ? "Cancelling..." : "Cancel Booking"}
                            <XCircle className="w-4 h-4 ml-2" />
                          </Button>
                        )}
                      </CardFooter>
                    )}
                  </Card>
                ))}
              </div>
            </TabsContent>

            {/* My Deals Tab */}
            <TabsContent value="deals">
              {dealsLoading ? (
                <div className="grid gap-4 md:grid-cols-2">
                  {[1, 2].map(i => <Skeleton key={i} className="h-48 rounded-xl" />)}
                </div>
              ) : dealsCount === 0 ? (
                <div className="text-center py-20 bg-muted/20 rounded-2xl border border-dashed">
                  <GraduationCap className="w-12 h-12 mx-auto text-muted-foreground mb-4 opacity-40" />
                  <h3 className="text-xl font-bold mb-2">No bundle deals yet</h3>
                  <p className="text-muted-foreground max-w-md mx-auto mb-6">
                    Visit an instructor's profile and click <strong>Claim Bundle Deal</strong> with your booking ID to get a discount code.
                  </p>
                  <Link href="/instructors">
                    <Button>
                      <GraduationCap className="w-4 h-4 mr-2" />Browse Instructors
                    </Button>
                  </Link>
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {deals!.map(deal => <DealCard key={deal.id} deal={deal} />)}
                </div>
              )}
            </TabsContent>
          </Tabs>
        ) : null}
      </section>

      {selectedBookingForReview && (
        <ReviewDialog
          rideId={selectedBookingForReview.rideId}
          bookingId={selectedBookingForReview.id}
          passengerContact={selectedBookingForReview.passengerContact}
          destination={selectedBookingForReview.ride.destination}
          open={!!selectedBookingForReview}
          onOpenChange={(open) => { if (!open) setSelectedBookingForReview(null); }}
        />
      )}
    </PageWrapper>
  );
}

function DealCard({ deal }: { deal: BundleClaimWithDetails }) {
  const [copied, setCopied] = useState(false);

  const dealInfo = DEAL_TYPE_LABEL[deal.dealType];

  const statusConfig: Record<string, { label: string; classes: string; icon: React.ReactNode }> = {
    pending: { label: "Valid — Not Used", classes: "bg-yellow-100 text-yellow-700 border-yellow-300", icon: <AlertCircle className="w-3.5 h-3.5" /> },
    verified: { label: "Verified", classes: "bg-blue-100 text-blue-700 border-blue-300", icon: <ShieldCheck className="w-3.5 h-3.5" /> },
    used: { label: "Used", classes: "bg-gray-100 text-gray-500 border-gray-300", icon: <CheckCircle2 className="w-3.5 h-3.5" /> },
  };
  const sc = statusConfig[deal.status] ?? statusConfig.pending;

  function handleCopy() {
    navigator.clipboard.writeText(deal.discountCode).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  return (
    <Card className={`overflow-hidden ${deal.status === "used" ? "opacity-60" : "ring-1 ring-emerald-200"}`}>
      <div className={`h-1.5 ${deal.status === "used" ? "bg-muted" : "bg-gradient-to-r from-emerald-400 via-violet-500 to-indigo-400"}`} />
      <CardContent className="p-5 space-y-4">
        {/* Header row */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-1">
              {dealInfo?.icon}
              <span>{dealInfo?.label ?? deal.dealType}</span>
            </div>
            {deal.instructor && (
              <p className="font-bold text-base leading-tight">
                <GraduationCap className="inline w-4 h-4 mr-1 text-violet-500" />
                {deal.instructor.name}
              </p>
            )}
            {deal.booking?.destination && (
              <p className="text-sm text-muted-foreground mt-0.5 flex items-center gap-1">
                <MapPin className="w-3 h-3" />
                {deal.booking.destination}
              </p>
            )}
          </div>
          <div className={`flex items-center gap-1 px-2.5 py-1 rounded-full border text-xs font-semibold shrink-0 ${sc.classes}`}>
            {sc.icon}
            {sc.label}
          </div>
        </div>

        <Separator />

        {/* Discount code */}
        <div className="bg-muted/40 border border-dashed border-emerald-300 rounded-xl px-4 py-3">
          <p className="text-xs text-muted-foreground mb-1">Discount Code</p>
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-xl font-bold tracking-widest">{deal.discountCode}</span>
            <Button
              size="sm"
              variant="ghost"
              className="h-8 px-2 shrink-0"
              onClick={handleCopy}
              disabled={deal.status === "used"}
            >
              {copied
                ? <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                : <Copy className="w-4 h-4" />}
            </Button>
          </div>
          <p className="text-emerald-600 font-semibold text-sm mt-1">{deal.discountPercent}% off your lesson</p>
        </div>

        {/* Footer info */}
        <div className="text-xs text-muted-foreground space-y-1">
          {deal.booking && (
            <div className="flex items-center gap-1.5">
              <Ticket className="w-3 h-3" />
              Booking #{deal.booking.id}
              {deal.booking.departureDate && (
                <span>· {format(new Date(deal.booking.departureDate), "MMM d, yyyy")}</span>
              )}
            </div>
          )}
          {deal.status === "used"
            ? <p className="text-muted-foreground italic">This discount has already been applied.</p>
            : <p>Show this code to your instructor at the resort to apply the discount.</p>
          }
        </div>
      </CardContent>
    </Card>
  );
}
