import { useState } from "react";
import { format } from "date-fns";
import { Snowflake, PackageSearch, Tag, ArrowLeftRight, DollarSign, MapPin, Phone, Trash2, PlusCircle, SlidersHorizontal, X } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  useListGearListings,
  useCreateGearListing,
  useDeleteGearListing,
  getListGearListingsQueryKey,
  type GearListing,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { PageWrapper } from "@/components/layout/page-wrapper";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";

const CATEGORIES = [
  { value: "board", label: "Snowboard" },
  { value: "boots", label: "Boots" },
  { value: "bindings", label: "Bindings" },
  { value: "helmet", label: "Helmet" },
  { value: "goggles", label: "Goggles" },
  { value: "outerwear", label: "Outerwear" },
  { value: "other", label: "Other" },
];

const CONDITIONS = [
  { value: "new", label: "New" },
  { value: "like_new", label: "Like New" },
  { value: "good", label: "Good" },
  { value: "fair", label: "Fair" },
];

const LISTING_TYPES = [
  { value: "sell", label: "For Sale" },
  { value: "trade", label: "For Trade" },
  { value: "both", label: "Sale or Trade" },
];

const CONDITION_COLORS: Record<string, string> = {
  new: "bg-emerald-100 text-emerald-700",
  like_new: "bg-green-100 text-green-700",
  good: "bg-blue-100 text-blue-700",
  fair: "bg-yellow-100 text-yellow-700",
};

const TYPE_COLORS: Record<string, string> = {
  sell: "bg-purple-100 text-purple-700",
  trade: "bg-orange-100 text-orange-700",
  both: "bg-pink-100 text-pink-700",
};

const formSchema = z.object({
  title: z.string().min(3, "Title must be at least 3 characters"),
  description: z.string().min(10, "Please add a description"),
  category: z.enum(["board", "boots", "bindings", "helmet", "goggles", "outerwear", "other"]),
  condition: z.enum(["new", "like_new", "good", "fair"]),
  listingType: z.enum(["sell", "trade", "both"]),
  price: z.coerce.number().min(0).optional().nullable(),
  tradeFor: z.string().optional(),
  location: z.string().min(2, "Location is required"),
  contact: z.string().min(4, "Contact info is required"),
});

type FormValues = z.infer<typeof formSchema>;

export default function GearExchange() {
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [activeType, setActiveType] = useState<string>("all");
  const [activeCategory, setActiveCategory] = useState<string>("all");

  const { data: listings, isLoading } = useListGearListings(
    {
      listingType: activeType !== "all" ? activeType : undefined,
      category: activeCategory !== "all" ? activeCategory : undefined,
    },
    {
      query: {
        queryKey: getListGearListingsQueryKey({ listingType: activeType !== "all" ? activeType : undefined, category: activeCategory !== "all" ? activeCategory : undefined }),
      },
    }
  );

  const createMutation = useCreateGearListing({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListGearListingsQueryKey() });
        toast.success("Listing posted!");
        setIsDialogOpen(false);
        form.reset();
      },
      onError: () => toast.error("Failed to post listing."),
    },
  });

  const deleteMutation = useDeleteGearListing({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListGearListingsQueryKey() });
        toast.success("Listing removed.");
      },
    },
  });

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: "",
      description: "",
      category: "board",
      condition: "good",
      listingType: "sell",
      price: undefined,
      tradeFor: "",
      location: "",
      contact: "",
    },
  });

  const watchType = form.watch("listingType");

  function onSubmit(data: FormValues) {
    createMutation.mutate({
      data: {
        ...data,
        price: data.price ?? null,
        tradeFor: data.tradeFor || null,
      },
    });
  }

  const hasFilters = activeType !== "all" || activeCategory !== "all";

  return (
    <PageWrapper>
      {/* Hero */}
      <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 text-white">
        <div className="container mx-auto px-4 py-16">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div>
              <div className="flex items-center gap-3 mb-3">
                <div className="bg-blue-500/20 p-2.5 rounded-xl">
                  <ArrowLeftRight className="w-6 h-6 text-blue-300" />
                </div>
                <span className="text-blue-300 font-medium text-sm uppercase tracking-wider">Gear Exchange</span>
              </div>
              <h1 className="text-4xl font-bold mb-2">Buy, Sell & Trade Gear</h1>
              <p className="text-blue-100/70 text-lg max-w-xl">
                Connect with the GTA snowboard community to find great deals on gear or pass along your old setup.
              </p>
            </div>
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
              <DialogTrigger asChild>
                <Button size="lg" className="bg-blue-500 hover:bg-blue-400 text-white shrink-0">
                  <PlusCircle className="mr-2 h-5 w-5" />
                  Post a Listing
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[90dvh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle className="text-2xl font-display">Post Gear Listing</DialogTitle>
                  <DialogDescription>List your gear for sale, trade, or both.</DialogDescription>
                </DialogHeader>

                <Form {...form}>
                  <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5 pt-2">
                    <FormField control={form.control} name="title" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Title</FormLabel>
                        <FormControl><Input placeholder="e.g. Burton Custom 158 Snowboard" {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <FormField control={form.control} name="category" render={({ field }) => (
                        <FormItem>
                          <FormLabel>Category</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                            <SelectContent>
                              {CATEGORIES.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )} />
                      <FormField control={form.control} name="condition" render={({ field }) => (
                        <FormItem>
                          <FormLabel>Condition</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                            <SelectContent>
                              {CONDITIONS.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )} />
                      <FormField control={form.control} name="listingType" render={({ field }) => (
                        <FormItem>
                          <FormLabel>Listing Type</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                            <SelectContent>
                              {LISTING_TYPES.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )} />
                    </div>

                    <FormField control={form.control} name="description" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Description</FormLabel>
                        <FormControl>
                          <Textarea placeholder="Describe the gear — size, brand, any damage or wear, reason for selling..." className="resize-none h-24" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {(watchType === "sell" || watchType === "both") && (
                        <FormField control={form.control} name="price" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Asking Price ($)</FormLabel>
                            <FormControl>
                              <Input type="number" min="0" placeholder="150" {...field} value={field.value ?? ""} onChange={e => field.onChange(e.target.value === "" ? null : Number(e.target.value))} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )} />
                      )}
                      {(watchType === "trade" || watchType === "both") && (
                        <FormField control={form.control} name="tradeFor" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Will Trade For</FormLabel>
                            <FormControl><Input placeholder="e.g. Boots size 10, Burton bindings..." {...field} /></FormControl>
                            <FormMessage />
                          </FormItem>
                        )} />
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <FormField control={form.control} name="location" render={({ field }) => (
                        <FormItem>
                          <FormLabel>Your Location (GTA area)</FormLabel>
                          <FormControl><Input placeholder="e.g. North York, Mississauga" {...field} /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )} />
                      <FormField control={form.control} name="contact" render={({ field }) => (
                        <FormItem>
                          <FormLabel>Contact (Phone/IG/Signal)</FormLabel>
                          <FormControl><Input placeholder="@username or 416-555-0199" {...field} /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )} />
                    </div>

                    <Button type="submit" className="w-full" disabled={createMutation.isPending}>
                      {createMutation.isPending ? "Posting..." : "Post Listing"}
                    </Button>
                  </form>
                </Form>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="border-b bg-muted/20 sticky top-16 z-30">
        <div className="container mx-auto px-4 py-3 flex flex-wrap gap-3 items-center">
          <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
            <SlidersHorizontal className="w-4 h-4" />
            Filter:
          </div>
          <Tabs value={activeType} onValueChange={setActiveType}>
            <TabsList className="h-8">
              <TabsTrigger value="all" className="text-xs h-7">All Types</TabsTrigger>
              <TabsTrigger value="sell" className="text-xs h-7">For Sale</TabsTrigger>
              <TabsTrigger value="trade" className="text-xs h-7">For Trade</TabsTrigger>
              <TabsTrigger value="both" className="text-xs h-7">Sale or Trade</TabsTrigger>
            </TabsList>
          </Tabs>
          <div className="flex flex-wrap gap-1.5">
            {[{ value: "all", label: "All Gear" }, ...CATEGORIES].map(cat => (
              <button
                key={cat.value}
                onClick={() => setActiveCategory(cat.value)}
                className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                  activeCategory === cat.value
                    ? "bg-primary text-primary-foreground border-primary"
                    : "border-border text-muted-foreground hover:border-primary/40 bg-background"
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
          {hasFilters && (
            <button
              onClick={() => { setActiveType("all"); setActiveCategory("all"); }}
              className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground ml-auto"
            >
              <X className="w-3 h-3" /> Clear filters
            </button>
          )}
        </div>
      </div>

      {/* Listings grid */}
      <div className="container mx-auto px-4 py-10 flex-1">
        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-56 rounded-xl" />
            ))}
          </div>
        ) : listings && listings.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {listings.map(listing => (
              <GearCard
                key={listing.id}
                listing={listing}
                onDelete={() => deleteMutation.mutate({ listingId: listing.id })}
                isDeleting={deleteMutation.isPending}
              />
            ))}
          </div>
        ) : (
          <div className="text-center py-24 bg-muted/20 rounded-2xl border border-dashed">
            <PackageSearch className="w-14 h-14 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-xl font-bold mb-2">No listings yet</h3>
            <p className="text-muted-foreground mb-6">
              {hasFilters ? "No listings match these filters." : "Be the first to post your gear!"}
            </p>
            {!hasFilters && (
              <Button onClick={() => setIsDialogOpen(true)}>
                <PlusCircle className="mr-2 h-4 w-4" />
                Post a Listing
              </Button>
            )}
          </div>
        )}
      </div>
    </PageWrapper>
  );
}

function GearCard({ listing, onDelete, isDeleting }: { listing: GearListing; onDelete: () => void; isDeleting: boolean }) {
  const categoryLabel = CATEGORIES.find(c => c.value === listing.category)?.label ?? listing.category;
  const conditionLabel = CONDITIONS.find(c => c.value === listing.condition)?.label ?? listing.condition;
  const typeLabel = LISTING_TYPES.find(t => t.value === listing.listingType)?.label ?? listing.listingType;

  return (
    <Card className="overflow-hidden border-border/60 shadow-sm hover:shadow-md transition-shadow group">
      {/* Category header strip */}
      <div className="h-1.5 bg-gradient-to-r from-blue-500 to-cyan-400" />
      <CardContent className="p-5 flex flex-col gap-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <h3 className="font-bold text-lg leading-tight truncate">{listing.title}</h3>
            <p className="text-xs text-muted-foreground mt-0.5">{categoryLabel}</p>
          </div>
          <button
            onClick={onDelete}
            disabled={isDeleting}
            className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-red-500 p-1 rounded"
            title="Remove listing"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${CONDITION_COLORS[listing.condition] ?? "bg-muted text-foreground"}`}>
            {conditionLabel}
          </span>
          <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${TYPE_COLORS[listing.listingType] ?? "bg-muted text-foreground"}`}>
            {typeLabel}
          </span>
        </div>

        <p className="text-sm text-muted-foreground line-clamp-2">{listing.description}</p>

        {/* Price / Trade row */}
        <div className="flex flex-wrap gap-3 text-sm pt-1">
          {listing.price != null && (
            <div className="flex items-center gap-1 font-bold text-base text-foreground">
              <DollarSign className="w-4 h-4 text-emerald-500" />
              {listing.price}
            </div>
          )}
          {listing.tradeFor && (
            <div className="flex items-center gap-1 text-muted-foreground">
              <ArrowLeftRight className="w-3.5 h-3.5 text-orange-500 shrink-0" />
              <span className="truncate">Trade for: {listing.tradeFor}</span>
            </div>
          )}
        </div>

        <div className="border-t pt-3 flex flex-col gap-1.5 text-xs text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 shrink-0" />
            {listing.location}
          </div>
          <div className="flex items-center gap-1.5">
            <Phone className="w-3.5 h-3.5 shrink-0" />
            <span className="font-medium text-foreground">{listing.contact}</span>
          </div>
          <div className="text-[10px] mt-0.5">
            Posted {format(new Date(listing.createdAt), "MMM d, yyyy")}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
