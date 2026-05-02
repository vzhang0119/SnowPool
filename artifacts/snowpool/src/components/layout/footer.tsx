export function Footer() {
  return (
    <footer className="border-t bg-muted/30">
      <div className="container mx-auto px-4 py-8 flex flex-col md:flex-row justify-between items-center gap-4">
        <div className="text-sm text-muted-foreground font-medium">
          &copy; {new Date().getFullYear()} SnowPool. Built for GTA winter action.
        </div>
        <div className="flex gap-4 text-sm text-muted-foreground">
          <span className="hover:text-foreground cursor-pointer transition-colors">Terms</span>
          <span className="hover:text-foreground cursor-pointer transition-colors">Privacy</span>
          <span className="hover:text-foreground cursor-pointer transition-colors">Contact</span>
        </div>
      </div>
    </footer>
  );
}
