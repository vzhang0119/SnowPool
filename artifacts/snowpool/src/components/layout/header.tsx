import { Link } from "wouter";
import { MountainSnow } from "lucide-react";
import { Button } from "@/components/ui/button";

export function Header() {
  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/80 backdrop-blur-md">
      <div className="container mx-auto px-4 h-16 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2 group">
          <div className="bg-primary text-primary-foreground p-1.5 rounded-lg group-hover:bg-accent transition-colors">
            <MountainSnow className="w-6 h-6" />
          </div>
          <span className="font-display font-bold text-xl tracking-tight">SnowPool</span>
        </Link>
        <nav className="flex items-center gap-4">
          <Link href="/">
            <Button variant="ghost" className="font-medium">Find a Ride</Button>
          </Link>
          <Link href="/my-bookings">
            <Button variant="ghost" className="font-medium">My Bookings</Button>
          </Link>
          <Link href="/driver">
            <Button variant="ghost" className="font-medium">Driver Dashboard</Button>
          </Link>
          <Link href="/trips">
            <Button className="font-medium">Trip Tracker</Button>
          </Link>
        </nav>
      </div>
    </header>
  );
}
