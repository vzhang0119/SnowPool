import { Link, useRoute } from "wouter";
import { MountainSnow, ArrowLeftRight, GraduationCap, Home, BookOpen, Car, Navigation } from "lucide-react";
import { Button } from "@/components/ui/button";

function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  const [isActive] = useRoute(href === "/" ? "/" : `${href}*`);
  return (
    <Link href={href}>
      <Button
        variant="ghost"
        className={`font-medium transition-colors ${isActive ? "text-primary bg-primary/10 hover:bg-primary/15" : ""}`}
      >
        {children}
      </Button>
    </Link>
  );
}

export function Header() {
  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/80 backdrop-blur-md">
      <div className="container mx-auto px-4 h-16 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2 group shrink-0">
          <div className="bg-primary text-primary-foreground p-1.5 rounded-lg group-hover:bg-accent transition-colors">
            <MountainSnow className="w-6 h-6" />
          </div>
          <span className="font-display font-bold text-xl tracking-tight">SnowPool</span>
        </Link>
        <nav className="flex items-center gap-1 overflow-x-auto">
          <NavLink href="/">Find a Ride</NavLink>
          <NavLink href="/my-bookings">My Bookings</NavLink>
          <NavLink href="/gear">Gear Exchange</NavLink>
          <NavLink href="/instructors">Instructors</NavLink>
          <NavLink href="/driver">Driver</NavLink>
          <Link href="/trips">
            <Button className="font-medium ml-1">Trip Tracker</Button>
          </Link>
        </nav>
      </div>
    </header>
  );
}
