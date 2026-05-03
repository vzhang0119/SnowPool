import { useState, useMemo } from "react";
import { Link } from "wouter";
import { format } from "date-fns";
import { CalendarIcon, MapPin, Users, ArrowRight, Snowflake, Mountain } from "lucide-react";
import { useListRides, useListIntersections } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { PageWrapper } from "@/components/layout/page-wrapper";
import heroBg from "@/assets/hero-bg.png";

export default function Home() {
  const [dateFilter, setDateFilter] = useState<string>("");
  const [intersectionFilter, setIntersectionFilter] = useState<string>("all");
  const [destinationFilter, setDestinationFilter] = useState<string>("all");

  const { data: intersections } = useListIntersections();
  const { data: allRides, isLoading } = useListRides({
    status: "open",
    date: dateFilter || undefined,
    intersection: intersectionFilter !== "all" ? intersectionFilter : undefined,
  });

  const destinations = useMemo(() => {
    if (!allRides) return [];
    return Array.from(new Set(allRides.map((r) => r.destination))).sort();
  }, [allRides]);

  const rides = useMemo(() => {
    if (!allRides) return allRides;
    if (destinationFilter === "all") return allRides;
    return allRides.filter((r) => r.destination === destinationFilter);
  }, [allRides, destinationFilter]);

  return (
    <PageWrapper>
      {/* Hero Section */}
      <section className="relative bg-black text-white pt-24 pb-32 lg:pt-32 lg:pb-48 overflow-hidden">
        <div className="absolute inset-0 z-0">
          <img src={heroBg} alt="Snowboarders getting ready" className="w-full h-full object-cover opacity-50" />
          <div className="absolute inset-0 bg-gradient-to-b from-background/20 via-background/60 to-background"></div>
        </div>
        <div className="container mx-auto px-4 relative z-10">
          <div className="max-w-2xl">
            <Badge className="bg-primary/20 text-primary-foreground hover:bg-primary/30 border-primary/30 mb-6 backdrop-blur-md">
              <Snowflake className="w-3 h-3 mr-1" />
              GTA to the Mountains
            </Badge>
            <h1 className="text-5xl lg:text-7xl font-bold mb-6 text-white leading-tight">
              Share the ride.<br/> <span className="text-primary drop-shadow-md">Shred the hill.</span>
            </h1>
            <p className="text-xl text-gray-300 mb-8 max-w-xl">
              Connect with drivers heading from Toronto to your favorite ski resorts. Split gas, make friends, and skip the solo drive.
            </p>
            <div className="flex gap-4">
              <Button size="lg" className="bg-accent text-accent-foreground hover:bg-accent/90" onClick={() => {
                document.getElementById('rides-section')?.scrollIntoView({ behavior: 'smooth' });
              }}>
                Find a Ride
              </Button>
              <Link href="/driver">
                <Button size="lg" variant="outline" className="bg-white/10 border-white/20 text-white hover:bg-white/20 backdrop-blur-sm">
                  Offer a Ride
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Rides Section */}
      <section id="rides-section" className="py-16 container mx-auto px-4">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
          <div>
            <h2 className="text-3xl font-bold">Upcoming Rides</h2>
            {rides && rides.length > 0 && (
              <p className="text-muted-foreground text-sm mt-1">
                {rides.length} {rides.length === 1 ? "ride" : "rides"} available
              </p>
            )}
          </div>
          <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
            <Select value={destinationFilter} onValueChange={setDestinationFilter}>
              <SelectTrigger className="w-full sm:w-[210px]">
                <Mountain className="w-4 h-4 mr-2 text-muted-foreground shrink-0" />
                <SelectValue placeholder="All resorts" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Resorts</SelectItem>
                {destinations.map((dest) => (
                  <SelectItem key={dest} value={dest}>{dest}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="w-full sm:w-[175px]"
            />
            <Select value={intersectionFilter} onValueChange={setIntersectionFilter}>
              <SelectTrigger className="w-full sm:w-[210px]">
                <SelectValue placeholder="Pickup location" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Anywhere in GTA</SelectItem>
                {intersections?.map(intersection => (
                  <SelectItem key={intersection.id} value={intersection.name}>
                    {intersection.name} ({intersection.area})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {(dateFilter || intersectionFilter !== "all" || destinationFilter !== "all") && (
              <Button variant="ghost" onClick={() => {
                setDateFilter("");
                setIntersectionFilter("all");
                setDestinationFilter("all");
              }}>
                Clear
              </Button>
            )}
          </div>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map(i => (
              <Card key={i} className="overflow-hidden">
                <CardHeader className="pb-2"><Skeleton className="h-6 w-3/4" /></CardHeader>
                <CardContent className="space-y-4">
                  <Skeleton className="h-4 w-1/2" />
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-10 w-full mt-4" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : rides && rides.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {rides.map(ride => (
              <Card key={ride.id} className="flex flex-col hover:shadow-md transition-shadow hover:border-primary/50 group">
                <CardHeader className="pb-4 border-b bg-muted/30">
                  <div className="flex justify-between items-start">
                    <div>
                      <div className="text-sm font-medium text-primary uppercase tracking-wider mb-1 flex items-center gap-1">
                        <CalendarIcon className="w-3 h-3" />
                        {format(new Date(ride.departureDate), 'MMM d')} &bull; {ride.departureTime}
                      </div>
                      <h3 className="text-xl font-bold">{ride.destination}</h3>
                    </div>
                    <div className="text-right">
                      <div className="text-2xl font-bold text-accent">${ride.pricePerPerson}</div>
                      <div className="text-xs text-muted-foreground">per seat</div>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="pt-4 flex-1">
                  <div className="space-y-3 text-sm">
                    <div className="flex items-start gap-2">
                      <MapPin className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
                      <div>
                        <div className="font-medium text-foreground">Pickup</div>
                        <div className="text-muted-foreground">{ride.pickupIntersection}</div>
                      </div>
                    </div>
                    <div className="flex items-start gap-2">
                      <Users className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
                      <div>
                        <div className="font-medium text-foreground">Seats</div>
                        <div className="flex items-center gap-2 mt-1">
                          {Array.from({ length: ride.totalSeats }).map((_, i) => (
                            <div 
                              key={i} 
                              className={`w-2.5 h-5 rounded-sm ${i < (ride.totalSeats - ride.availableSeats) ? 'bg-primary' : 'bg-muted'}`} 
                            />
                          ))}
                          <span className="text-xs text-muted-foreground ml-1">
                            {ride.availableSeats} left
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
                <CardFooter className="pt-0 pb-4 px-6">
                  <Link href={`/rides/${ride.id}`} className="w-full">
                    <Button className="w-full group-hover:bg-primary/90 transition-colors">
                      View Details
                      <ArrowRight className="w-4 h-4 ml-2 group-hover:translate-x-1 transition-transform" />
                    </Button>
                  </Link>
                </CardFooter>
              </Card>
            ))}
          </div>
        ) : (
          <div className="text-center py-24 bg-muted/30 rounded-2xl border border-dashed">
            <Snowflake className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-xl font-bold mb-2">No rides found</h3>
            <p className="text-muted-foreground max-w-md mx-auto mb-6">
              There aren't any open rides matching your current filters. Check back later or consider offering a ride if you're driving!
            </p>
            <Button variant="outline" onClick={() => { setDateFilter(""); setIntersectionFilter("all"); setDestinationFilter("all"); }}>
              Clear Filters
            </Button>
          </div>
        )}
      </section>
    </PageWrapper>
  );
}
