import { useState } from "react";
import { useParams, Link } from "wouter";
import { format } from "date-fns";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { MapPin, Users, Calendar, ArrowLeft, Info, CheckCircle2, Star } from "lucide-react";
import { 
  useGetRide, 
  getGetRideQueryKey, 
  useListIntersections, 
  useCreateBooking,
  getListRidesQueryKey,
  useListRideReviews,
  getListRideReviewsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";

import { PageWrapper } from "@/components/layout/page-wrapper";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { Separator } from "@/components/ui/separator";

const createBookingSchema = z.object({
  passengerName: z.string().min(2, "Name is required"),
  passengerContact: z.string().min(5, "Contact info is required"),
  pickupIntersection: z.string().min(1, "Pickup location is required"),
  seatsBooked: z.coerce.number().min(1).max(8),
  notes: z.string().optional(),
});

type CreateBookingFormValues = z.infer<typeof createBookingSchema>;

function RideReviews({ rideId, isCompleted }: { rideId: number, isCompleted: boolean }) {
  const { data, isLoading } = useListRideReviews(rideId, {
    query: { enabled: !!rideId, queryKey: getListRideReviewsQueryKey(rideId) }
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-1/3" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }

  const reviews = data?.reviews || [];
  const averageRating = data?.averageRating;
  const totalReviews = data?.totalReviews || 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <h3 className="text-2xl font-bold">Reviews</h3>
          {totalReviews > 0 && (
            <div className="flex items-center gap-2 bg-muted/50 px-3 py-1 rounded-full">
              <Star className="w-5 h-5 fill-yellow-400 text-yellow-400" />
              <span className="font-bold text-lg">{averageRating?.toFixed(1)}</span>
              <span className="text-muted-foreground">({totalReviews})</span>
            </div>
          )}
        </div>
        {isCompleted && (
          <Link href="/my-bookings">
            <Button variant="outline">Leave a Review</Button>
          </Link>
        )}
      </div>

      {reviews.length === 0 ? (
        <div className="bg-muted/30 border border-dashed rounded-xl p-8 text-center">
          <p className="text-muted-foreground">No reviews yet. Be the first!</p>
        </div>
      ) : (
        <div className="space-y-4">
          {reviews.map((review) => {
            const nameParts = review.passengerName.split(" ");
            const firstName = nameParts[0];
            const lastInitial = nameParts.length > 1 ? nameParts[nameParts.length - 1][0] + "." : "";
            const displayName = `${firstName} ${lastInitial}`.trim();

            return (
              <Card key={review.id} className="bg-card shadow-sm border-primary/10">
                <CardContent className="p-5 space-y-3">
                  <div className="flex justify-between items-start">
                    <div className="font-semibold">{displayName}</div>
                    <div className="flex text-muted-foreground">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          className={`w-4 h-4 ${
                            star <= review.rating ? "fill-yellow-400 text-yellow-400" : "text-muted-foreground/30"
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {format(new Date(review.createdAt), "MMM d, yyyy")}
                  </div>
                  {review.reviewText && (
                    <p className="text-foreground/90 mt-2">{review.reviewText}</p>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function RideDetail() {
  const { rideId } = useParams();
  const id = parseInt(rideId || "0");
  const queryClient = useQueryClient();
  const [hasBooked, setHasBooked] = useState(false);

  const { data: ride, isLoading: isLoadingRide } = useGetRide(id, {
    query: { enabled: !!id, queryKey: getGetRideQueryKey(id) }
  });
  
  const { data: intersections } = useListIntersections();

  const createBookingMutation = useCreateBooking({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetRideQueryKey(id) });
        queryClient.invalidateQueries({ queryKey: getListRidesQueryKey() });
        setHasBooked(true);
        toast.success("Request sent to driver!");
      },
      onError: (err: any) => {
        toast.error(err?.error || "Failed to book seat. Please try again.");
      }
    }
  });

  const form = useForm<CreateBookingFormValues>({
    resolver: zodResolver(createBookingSchema),
    defaultValues: {
      passengerName: "",
      passengerContact: "",
      pickupIntersection: "",
      seatsBooked: 1,
      notes: "",
    },
  });

  function onSubmit(data: CreateBookingFormValues) {
    if (!ride) return;
    if (data.seatsBooked > ride.availableSeats) {
      toast.error(`Only ${ride.availableSeats} seats available.`);
      return;
    }
    createBookingMutation.mutate({ rideId: id, data });
  }

  if (isLoadingRide) {
    return (
      <PageWrapper>
        <div className="container mx-auto px-4 py-8">
          <Skeleton className="h-8 w-32 mb-6" />
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-6">
              <Skeleton className="h-[400px] w-full rounded-xl" />
            </div>
            <div>
              <Skeleton className="h-[500px] w-full rounded-xl" />
            </div>
          </div>
        </div>
      </PageWrapper>
    );
  }

  if (!ride) {
    return (
      <PageWrapper>
        <div className="container mx-auto px-4 py-20 text-center">
          <h2 className="text-2xl font-bold mb-4">Ride not found</h2>
          <Link href="/">
            <Button>Back to Available Rides</Button>
          </Link>
        </div>
      </PageWrapper>
    );
  }

  const isFull = ride.status === 'full' || ride.availableSeats === 0;

  return (
    <PageWrapper>
      <div className="bg-muted/30 border-b">
        <div className="container mx-auto px-4 py-4">
          <Link href="/">
            <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground -ml-3">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Rides
            </Button>
          </Link>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Ride Details */}
          <div className="lg:col-span-2 space-y-8">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <Badge className={isFull ? 'bg-blue-100 text-blue-800 hover:bg-blue-100' : 'bg-primary/10 text-primary hover:bg-primary/20'}>
                  {ride.status.toUpperCase()}
                </Badge>
                <span className="text-sm font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                  <Calendar className="w-4 h-4" />
                  {format(new Date(ride.departureDate), 'EEEE, MMMM d, yyyy')}
                </span>
              </div>
              <h1 className="text-4xl md:text-5xl font-display font-bold mb-6 text-foreground tracking-tight">
                Ride to {ride.destination}
              </h1>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 bg-card border rounded-2xl p-6 shadow-sm">
              <div className="space-y-4">
                <div className="flex items-start gap-4">
                  <div className="bg-primary/10 p-2.5 rounded-lg shrink-0">
                    <MapPin className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-foreground">Pickup Location</h3>
                    <p className="text-muted-foreground">{ride.pickupIntersection}</p>
                    <p className="text-sm text-foreground font-medium mt-1">Leaves at {ride.departureTime}</p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <div className="bg-accent/10 p-2.5 rounded-lg shrink-0">
                    <Users className="w-5 h-5 text-accent" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-foreground">Available Seats</h3>
                    <p className="text-muted-foreground">{ride.availableSeats} of {ride.totalSeats} remaining</p>
                  </div>
                </div>
              </div>
              <div className="space-y-4">
                <div className="flex items-start gap-4">
                  <div className="bg-muted p-2.5 rounded-lg shrink-0">
                    <Info className="w-5 h-5 text-muted-foreground" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-foreground">Driver Info</h3>
                    <Link href={`/driver-profile?driver=${encodeURIComponent(ride.driverContact)}`}>
                      <span className="text-foreground hover:text-primary hover:underline cursor-pointer font-medium transition-colors">
                        {ride.driverName}
                      </span>
                    </Link>
                    <p className="text-sm text-muted-foreground">Vehicle: {ride.vehicleDescription}</p>
                  </div>
                </div>
              </div>
            </div>

            {ride.notes && (
              <div>
                <h3 className="text-xl font-bold mb-3">Driver's Notes</h3>
                <div className="bg-muted/40 p-6 rounded-xl border border-dashed text-foreground/80 leading-relaxed">
                  {ride.notes}
                </div>
              </div>
            )}

            <Separator className="my-8" />
            
            <RideReviews rideId={id} isCompleted={ride.status === 'completed'} />
          </div>

          {/* Booking Sidebar */}
          <div className="lg:col-span-1">
            <Card className="sticky top-24 border-primary/20 shadow-md">
              <CardHeader className="bg-muted/20 border-b pb-6">
                <CardTitle className="text-2xl flex justify-between items-end">
                  <span>Reserve a Seat</span>
                  <div className="text-right">
                    <span className="text-3xl font-display font-bold text-accent">${ride.pricePerPerson}</span>
                    <span className="text-sm text-muted-foreground font-normal block -mt-1">per passenger</span>
                  </div>
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-6">
                {hasBooked ? (
                  <div className="text-center py-8">
                    <div className="mx-auto w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center mb-4">
                      <CheckCircle2 className="w-8 h-8" />
                    </div>
                    <h3 className="text-xl font-bold mb-2">Request Sent!</h3>
                    <p className="text-muted-foreground mb-6">
                      The driver has received your request and will contact you via {form.getValues().passengerContact} to confirm.
                    </p>
                    <Button variant="outline" className="w-full" onClick={() => setHasBooked(false)}>
                      Book Another Seat
                    </Button>
                  </div>
                ) : isFull ? (
                  <div className="text-center py-6">
                    <Badge variant="outline" className="bg-red-50 text-red-600 border-red-200 mb-4 text-sm px-3 py-1">Ride is Full</Badge>
                    <p className="text-muted-foreground">Sorry, there are no more seats available for this ride.</p>
                  </div>
                ) : (
                  <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                      <FormField control={form.control} name="passengerName" render={({ field }) => (
                        <FormItem>
                          <FormLabel>Your Name</FormLabel>
                          <FormControl><Input placeholder="Alex S." {...field} /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )} />
                      
                      <FormField control={form.control} name="passengerContact" render={({ field }) => (
                        <FormItem>
                          <FormLabel>Contact Info (Phone/IG)</FormLabel>
                          <FormControl><Input placeholder="416-555-0199 or @alexs" {...field} /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )} />
                      
                      <FormField control={form.control} name="seatsBooked" render={({ field }) => (
                        <FormItem>
                          <FormLabel>Number of Seats</FormLabel>
                          <FormControl>
                            <Input 
                              type="number" 
                              min="1" 
                              max={ride.availableSeats} 
                              {...field} 
                              onChange={(e) => field.onChange(parseInt(e.target.value))}
                            />
                          </FormControl>
                          <p className="text-xs text-muted-foreground mt-1">Max {ride.availableSeats} available</p>
                          <FormMessage />
                        </FormItem>
                      )} />

                      <FormField control={form.control} name="pickupIntersection" render={({ field }) => (
                        <FormItem>
                          <FormLabel>Desired Pickup Location</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Where should we pick you up?" />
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

                      <FormField control={form.control} name="notes" render={({ field }) => (
                        <FormItem>
                          <FormLabel>Notes for Driver (Optional)</FormLabel>
                          <FormControl>
                            <Textarea placeholder="e.g. I have 1 snowboard and a small bag." className="resize-none h-20" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )} />

                      <Separator className="my-6" />

                      <div className="flex justify-between items-center mb-6 text-lg font-bold">
                        <span>Total:</span>
                        <span className="text-accent">${ride.pricePerPerson * (form.watch("seatsBooked") || 1)}</span>
                      </div>

                      <Button type="submit" size="lg" className="w-full text-base h-12" disabled={createBookingMutation.isPending}>
                        {createBookingMutation.isPending ? "Sending Request..." : "Request to Book"}
                      </Button>
                    </form>
                  </Form>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </PageWrapper>
  );
}
