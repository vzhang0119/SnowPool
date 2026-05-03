import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import Home from "@/pages/home";
import DriverDashboard from "@/pages/driver";
import RideDetail from "@/pages/ride-detail";
import TripTracker from "@/pages/trips";
import MyBookings from "@/pages/my-bookings";
import DriverProfile from "@/pages/driver-profile";
import GearExchange from "@/pages/gear";
import InstructorFinder from "@/pages/instructors";
import NotFound from "@/pages/not-found";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/driver" component={DriverDashboard} />
      <Route path="/trips" component={TripTracker} />
      <Route path="/my-bookings" component={MyBookings} />
      <Route path="/rides/:rideId" component={RideDetail} />
      <Route path="/driver-profile" component={DriverProfile} />
      <Route path="/gear" component={GearExchange} />
      <Route path="/instructors" component={InstructorFinder} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
