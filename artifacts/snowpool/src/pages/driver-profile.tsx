import { useSearch, Link } from "wouter";
import { format } from "date-fns";
import { Star, ArrowLeft, MapPin, Calendar, Users, Award } from "lucide-react";
import { useGetDriverProfile, getGetDriverProfileQueryKey, type DriverCompletedRide, type Review } from "@workspace/api-client-react";
import { PageWrapper } from "@/components/layout/page-wrapper";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";

function StarRow({ rating, size = "sm" }: { rating: number; size?: "sm" | "lg" }) {
  const cls = size === "lg" ? "w-6 h-6" : "w-4 h-4";
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((star) => (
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

function StatCard({ label, value, icon }: { label: string; value: string | number; icon: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center bg-card border rounded-2xl p-6 shadow-sm text-center gap-2">
      <div className="text-primary/70">{icon}</div>
      <div className="text-3xl font-display font-bold text-foreground">{value}</div>
      <div className="text-sm text-muted-foreground">{label}</div>
    </div>
  );
}

export default function DriverProfile() {
  const search = useSearch();
  const params = new URLSearchParams(search);
  const contact = params.get("driver") ?? "";

  const { data: profile, isLoading, isError } = useGetDriverProfile(
    { contact },
    { query: { enabled: !!contact, queryKey: getGetDriverProfileQueryKey({ contact }) } }
  );

  if (!contact) {
    return (
      <PageWrapper>
        <div className="container mx-auto px-4 py-20 text-center">
          <h2 className="text-2xl font-bold mb-4">Driver not found</h2>
          <Link href="/"><Button>Back to Rides</Button></Link>
        </div>
      </PageWrapper>
    );
  }

  if (isLoading) {
    return (
      <PageWrapper>
        <div className="container mx-auto px-4 py-8 max-w-3xl space-y-8">
          <Skeleton className="h-8 w-32" />
          <Skeleton className="h-40 w-full rounded-2xl" />
          <div className="grid grid-cols-3 gap-4">
            <Skeleton className="h-28 rounded-2xl" />
            <Skeleton className="h-28 rounded-2xl" />
            <Skeleton className="h-28 rounded-2xl" />
          </div>
          <Skeleton className="h-48 rounded-2xl" />
        </div>
      </PageWrapper>
    );
  }

  if (isError || !profile) {
    return (
      <PageWrapper>
        <div className="container mx-auto px-4 py-20 text-center">
          <h2 className="text-2xl font-bold mb-2">Driver not found</h2>
          <p className="text-muted-foreground mb-6">No completed rides were found for this driver.</p>
          <Link href="/"><Button>Back to Rides</Button></Link>
        </div>
      </PageWrapper>
    );
  }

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

      <div className="container mx-auto px-4 py-10 max-w-3xl space-y-10">

        {/* Hero */}
        <div className="bg-card border rounded-2xl p-8 shadow-sm flex flex-col sm:flex-row items-center sm:items-start gap-6">
          <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
            <span className="text-3xl font-display font-bold text-primary">
              {profile.driverName.charAt(0).toUpperCase()}
            </span>
          </div>
          <div className="text-center sm:text-left">
            <h1 className="text-3xl font-display font-bold mb-1">{profile.driverName}</h1>
            <div className="flex items-center justify-center sm:justify-start gap-2 mb-3">
              {profile.averageRating !== null ? (
                <>
                  <StarRow rating={Math.round(profile.averageRating)} size="lg" />
                  <span className="text-xl font-bold">{profile.averageRating.toFixed(1)}</span>
                  <span className="text-muted-foreground">({profile.totalReviews} {profile.totalReviews === 1 ? "review" : "reviews"})</span>
                </>
              ) : (
                <span className="text-muted-foreground">No reviews yet</span>
              )}
            </div>
            <Badge className="bg-primary/10 text-primary hover:bg-primary/20 text-sm px-3 py-1">
              Verified Driver
            </Badge>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-4">
          <StatCard
            label="Completed Trips"
            value={profile.totalCompletedRides}
            icon={<Award className="w-6 h-6" />}
          />
          <StatCard
            label="Passengers Carried"
            value={profile.totalPassengersCarried}
            icon={<Users className="w-6 h-6" />}
          />
          <StatCard
            label="Reviews"
            value={profile.totalReviews}
            icon={<Star className="w-6 h-6" />}
          />
        </div>

        {/* Completed Rides */}
        <div>
          <h2 className="text-2xl font-display font-bold mb-6">Trip History</h2>
          {profile.completedRides.length === 0 ? (
            <div className="bg-muted/30 border border-dashed rounded-xl p-8 text-center">
              <p className="text-muted-foreground">No completed trips yet.</p>
            </div>
          ) : (
            <div className="space-y-6">
              {profile.completedRides.map((ride: DriverCompletedRide) => (
                <Card key={ride.id} className="border-primary/10 shadow-sm overflow-hidden">
                  <div className="bg-muted/30 border-b px-6 py-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="font-bold text-lg">Ride to {ride.destination}</h3>
                        <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground mt-1">
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5" />
                            {format(new Date(ride.departureDate), "MMM d, yyyy")} at {ride.departureTime}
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
                      <Badge className="bg-green-100 text-green-700 hover:bg-green-100">Completed</Badge>
                    </div>
                  </div>

                  <CardContent className="p-6">
                    {ride.reviews.length === 0 ? (
                      <p className="text-sm text-muted-foreground">No reviews for this trip.</p>
                    ) : (
                      <div className="space-y-4">
                        {ride.reviews.map((review: Review) => (
                          <div key={review.id} className="flex gap-4">
                            <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center shrink-0 text-sm font-semibold text-foreground">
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
    </PageWrapper>
  );
}
