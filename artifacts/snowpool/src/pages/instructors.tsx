import { useState } from "react";
import {
  Star, GraduationCap, MapPin, Globe, Clock, PlusCircle, Phone, Award,
  ChevronDown, X, SlidersHorizontal, Car, Users, Tag, Percent, Copy,
  CheckCircle2, ShieldCheck, AlertCircle, Ticket, Search, ArrowRight,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  useListInstructors,
  useCreateInstructor,
  useCreateBundleClaim,
  useVerifyBundleClaim,
  useMarkBundleClaimUsed,
  getListInstructorsQueryKey,
  getVerifyBundleClaimQueryKey,
  type Instructor,
  type BundleClaim,
  type BundleClaimWithDetails,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { PageWrapper } from "@/components/layout/page-wrapper";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import {
  Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";

const GTA_RESORTS = [
  "Blue Mountain", "Horseshoe Resort", "Mount St. Louis Moonstone",
  "Ski Doo Snow Valley", "Searchmont", "Loch Lomond",
];

const SKILL_LEVELS = [
  { value: "beginner", label: "Beginner", desc: "First time on the hill" },
  { value: "intermediate", label: "Intermediate", desc: "Comfortable with groomed runs" },
  { value: "advanced", label: "Advanced", desc: "Carving, park, powder" },
];

const LANGUAGES = ["English", "French", "Mandarin", "Cantonese", "Spanish", "Korean", "Hindi", "Portuguese"];

const SPECIALTIES_LIST = [
  "Freestyle / Park", "All-Mountain", "Freeriding / Powder", "Carving",
  "Kids & Youth", "Adaptive Snowboarding", "Racing", "Backcountry",
];

const SKILL_COLORS: Record<string, string> = {
  beginner: "bg-green-100 text-green-700",
  intermediate: "bg-blue-100 text-blue-700",
  advanced: "bg-purple-100 text-purple-700",
};

const DEAL_TYPE_LABEL: Record<string, string> = {
  carpool_bundle: "Carpool + Lesson",
  rider_bundle: "Give a Ride",
};

const listFormSchema = z.object({
  name: z.string().min(2, "Name is required"),
  contact: z.string().min(4, "Contact is required"),
  bio: z.string().min(10, "Please write a short bio"),
  specialties: z.array(z.string()).min(1, "Select at least one specialty"),
  skillLevels: z.array(z.enum(["beginner", "intermediate", "advanced"])).min(1, "Select at least one skill level"),
  resorts: z.array(z.string()).min(1, "Select at least one resort"),
  languages: z.array(z.string()).min(1, "Select at least one language"),
  pricePerHour: z.coerce.number().min(0, "Price is required"),
  yearsExperience: z.coerce.number().int().min(0, "Years of experience is required"),
  certifications: z.string().optional(),
  carpoolBundleDiscount: z.coerce.number().int().min(1).max(100).optional().nullable(),
  riderBundleDiscount: z.coerce.number().int().min(1).max(100).optional().nullable(),
});
type ListFormValues = z.infer<typeof listFormSchema>;

const claimFormSchema = z.object({
  bookingId: z.coerce.number().int().positive("Enter a valid booking ID"),
  dealType: z.enum(["carpool_bundle", "rider_bundle"]),
  studentName: z.string().min(2, "Your name is required"),
  studentContact: z.string().min(4, "Contact is required (phone, IG, etc.)"),
});
type ClaimFormValues = z.infer<typeof claimFormSchema>;

export default function InstructorFinder() {
  const queryClient = useQueryClient();
  const [isListDialogOpen, setIsListDialogOpen] = useState(false);
  const [isVerifyDialogOpen, setIsVerifyDialogOpen] = useState(false);
  const [filterSkill, setFilterSkill] = useState<string>("all");
  const [filterResort, setFilterResort] = useState<string>("all");
  const [filterLang, setFilterLang] = useState<string>("all");
  const [filterBundle, setFilterBundle] = useState<boolean>(false);

  const params = {
    skillLevel: filterSkill !== "all" ? filterSkill : undefined,
    resort: filterResort !== "all" ? filterResort : undefined,
    language: filterLang !== "all" ? filterLang : undefined,
  };

  const { data: allInstructors, isLoading } = useListInstructors(params, {
    query: { queryKey: getListInstructorsQueryKey(params) },
  });

  const instructors = filterBundle
    ? allInstructors?.filter(i => i.carpoolBundleDiscount != null || i.riderBundleDiscount != null)
    : allInstructors;

  const createMutation = useCreateInstructor({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListInstructorsQueryKey() });
        toast.success("Instructor profile created!");
        setIsListDialogOpen(false);
        listForm.reset();
      },
      onError: () => toast.error("Failed to create instructor profile."),
    },
  });

  const listForm = useForm<ListFormValues>({
    resolver: zodResolver(listFormSchema),
    defaultValues: {
      name: "", contact: "", bio: "", specialties: [], skillLevels: [], resorts: [],
      languages: ["English"], pricePerHour: 60, yearsExperience: 1, certifications: "",
      carpoolBundleDiscount: null, riderBundleDiscount: null,
    },
  });

  function onListSubmit(data: ListFormValues) {
    createMutation.mutate({
      data: {
        ...data,
        certifications: data.certifications || null,
        carpoolBundleDiscount: data.carpoolBundleDiscount ?? null,
        riderBundleDiscount: data.riderBundleDiscount ?? null,
      },
    });
  }

  const hasFilters = filterSkill !== "all" || filterResort !== "all" || filterLang !== "all" || filterBundle;

  function clearFilters() {
    setFilterSkill("all"); setFilterResort("all"); setFilterLang("all"); setFilterBundle(false);
  }

  return (
    <PageWrapper>
      {/* Hero */}
      <div className="bg-gradient-to-r from-indigo-950 via-violet-950 to-slate-900 text-white">
        <div className="container mx-auto px-4 py-16">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div>
              <div className="flex items-center gap-3 mb-3">
                <div className="bg-violet-500/20 p-2.5 rounded-xl">
                  <GraduationCap className="w-6 h-6 text-violet-300" />
                </div>
                <span className="text-violet-300 font-medium text-sm uppercase tracking-wider">Find an Instructor</span>
              </div>
              <h1 className="text-4xl font-bold mb-2">GTA Snowboard Instructors</h1>
              <p className="text-violet-100/70 text-lg max-w-xl">
                Connect with experienced coaches around the GTA. Save more with carpool + lesson bundle deals.
              </p>
              <div className="flex flex-wrap gap-3 mt-5">
                <div className="flex items-center gap-2 bg-white/10 rounded-xl px-4 py-2 text-sm">
                  <Car className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span><span className="font-semibold text-emerald-300">Ride + Lesson bundle</span> — take the instructor's carpool &amp; get a lesson discount</span>
                </div>
                <div className="flex items-center gap-2 bg-white/10 rounded-xl px-4 py-2 text-sm">
                  <Users className="w-4 h-4 text-sky-400 shrink-0" />
                  <span><span className="font-semibold text-sky-300">Give a ride</span> — drive the instructor to the hill &amp; save on your lesson</span>
                </div>
              </div>
            </div>
            <div className="flex flex-col gap-3 shrink-0">
              {/* Verify Code button */}
              <Dialog open={isVerifyDialogOpen} onOpenChange={setIsVerifyDialogOpen}>
                <DialogTrigger asChild>
                  <Button size="lg" variant="outline" className="border-white/30 text-white hover:bg-white/10 bg-transparent">
                    <ShieldCheck className="mr-2 h-5 w-5" />
                    Verify a Code
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-md">
                  <DialogHeader>
                    <DialogTitle className="text-xl font-display">Verify Discount Code</DialogTitle>
                    <DialogDescription>Instructors: look up a student's discount code to confirm it's valid before applying the discount.</DialogDescription>
                  </DialogHeader>
                  <VerifyCodePanel />
                </DialogContent>
              </Dialog>

              {/* List Yourself */}
              <Dialog open={isListDialogOpen} onOpenChange={setIsListDialogOpen}>
                <DialogTrigger asChild>
                  <Button size="lg" className="bg-violet-500 hover:bg-violet-400 text-white">
                    <PlusCircle className="mr-2 h-5 w-5" />
                    List Yourself
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-2xl max-h-[90dvh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle className="text-2xl font-display">Create Instructor Profile</DialogTitle>
                    <DialogDescription>Fill in your details so riders can find and book you.</DialogDescription>
                  </DialogHeader>
                  <Form {...listForm}>
                    <form onSubmit={listForm.handleSubmit(onListSubmit)} className="space-y-5 pt-2">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <FormField control={listForm.control} name="name" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Full Name</FormLabel>
                            <FormControl><Input placeholder="Alex Smith" {...field} /></FormControl>
                            <FormMessage />
                          </FormItem>
                        )} />
                        <FormField control={listForm.control} name="contact" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Contact (Phone/IG/Signal)</FormLabel>
                            <FormControl><Input placeholder="@alexsmith or 416-555-0199" {...field} /></FormControl>
                            <FormMessage />
                          </FormItem>
                        )} />
                      </div>
                      <FormField control={listForm.control} name="bio" render={({ field }) => (
                        <FormItem>
                          <FormLabel>Bio</FormLabel>
                          <FormControl>
                            <Textarea placeholder="Tell riders about yourself — your background, teaching style, what you love about snowboarding..." className="resize-none h-24" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )} />
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <FormField control={listForm.control} name="pricePerHour" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Regular Rate ($/hour)</FormLabel>
                            <FormControl><Input type="number" min="0" placeholder="60" {...field} /></FormControl>
                            <FormMessage />
                          </FormItem>
                        )} />
                        <FormField control={listForm.control} name="yearsExperience" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Years of Experience</FormLabel>
                            <FormControl><Input type="number" min="0" placeholder="5" {...field} /></FormControl>
                            <FormMessage />
                          </FormItem>
                        )} />
                      </div>
                      <FormField control={listForm.control} name="certifications" render={({ field }) => (
                        <FormItem>
                          <FormLabel>Certifications (optional)</FormLabel>
                          <FormControl><Input placeholder="e.g. CASI Level 2, CASI Level 1" {...field} /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )} />
                      <div className="rounded-xl border-2 border-dashed border-emerald-200 bg-emerald-50/50 p-4 space-y-4">
                        <div className="flex items-center gap-2">
                          <Tag className="w-4 h-4 text-emerald-600" />
                          <p className="font-semibold text-emerald-800 text-sm">Bundle Deals (optional)</p>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <FormField control={listForm.control} name="carpoolBundleDiscount" render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-emerald-700 flex items-center gap-1.5">
                                <Car className="w-3.5 h-3.5" />Carpool + Lesson Discount (%)
                              </FormLabel>
                              <FormControl>
                                <Input type="number" min="1" max="100" placeholder="e.g. 15" {...field}
                                  value={field.value ?? ""}
                                  onChange={e => field.onChange(e.target.value === "" ? null : Number(e.target.value))} />
                              </FormControl>
                              <FormDescription className="text-xs">% off when student books your carpool + lesson</FormDescription>
                              <FormMessage />
                            </FormItem>
                          )} />
                          <FormField control={listForm.control} name="riderBundleDiscount" render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-sky-700 flex items-center gap-1.5">
                                <Users className="w-3.5 h-3.5" />Student Drives Me Discount (%)
                              </FormLabel>
                              <FormControl>
                                <Input type="number" min="1" max="100" placeholder="e.g. 10" {...field}
                                  value={field.value ?? ""}
                                  onChange={e => field.onChange(e.target.value === "" ? null : Number(e.target.value))} />
                              </FormControl>
                              <FormDescription className="text-xs">% off when the student provides you a carpool seat</FormDescription>
                              <FormMessage />
                            </FormItem>
                          )} />
                        </div>
                      </div>
                      <FormField control={listForm.control} name="skillLevels" render={() => (
                        <FormItem>
                          <FormLabel>Levels You Teach</FormLabel>
                          <div className="flex flex-wrap gap-3 mt-1">
                            {SKILL_LEVELS.map(sl => (
                              <FormField key={sl.value} control={listForm.control} name="skillLevels" render={({ field }) => (
                                <FormItem className="flex flex-row items-start space-x-2 space-y-0">
                                  <FormControl>
                                    <Checkbox
                                      checked={field.value?.includes(sl.value as "beginner" | "intermediate" | "advanced")}
                                      onCheckedChange={(checked) => {
                                        const current = field.value ?? [];
                                        field.onChange(checked ? [...current, sl.value] : current.filter(v => v !== sl.value));
                                      }} />
                                  </FormControl>
                                  <Label className="font-normal cursor-pointer">{sl.label}</Label>
                                </FormItem>
                              )} />
                            ))}
                          </div>
                          <FormMessage />
                        </FormItem>
                      )} />
                      <FormField control={listForm.control} name="specialties" render={() => (
                        <FormItem>
                          <FormLabel>Specialties</FormLabel>
                          <div className="grid grid-cols-2 gap-2 mt-1">
                            {SPECIALTIES_LIST.map(s => (
                              <FormField key={s} control={listForm.control} name="specialties" render={({ field }) => (
                                <FormItem className="flex flex-row items-start space-x-2 space-y-0">
                                  <FormControl>
                                    <Checkbox
                                      checked={field.value?.includes(s)}
                                      onCheckedChange={(checked) => {
                                        const current = field.value ?? [];
                                        field.onChange(checked ? [...current, s] : current.filter(v => v !== s));
                                      }} />
                                  </FormControl>
                                  <Label className="font-normal cursor-pointer text-sm">{s}</Label>
                                </FormItem>
                              )} />
                            ))}
                          </div>
                          <FormMessage />
                        </FormItem>
                      )} />
                      <FormField control={listForm.control} name="resorts" render={() => (
                        <FormItem>
                          <FormLabel>Resorts You Work At</FormLabel>
                          <div className="grid grid-cols-2 gap-2 mt-1">
                            {GTA_RESORTS.map(r => (
                              <FormField key={r} control={listForm.control} name="resorts" render={({ field }) => (
                                <FormItem className="flex flex-row items-start space-x-2 space-y-0">
                                  <FormControl>
                                    <Checkbox
                                      checked={field.value?.includes(r)}
                                      onCheckedChange={(checked) => {
                                        const current = field.value ?? [];
                                        field.onChange(checked ? [...current, r] : current.filter(v => v !== r));
                                      }} />
                                  </FormControl>
                                  <Label className="font-normal cursor-pointer text-sm">{r}</Label>
                                </FormItem>
                              )} />
                            ))}
                          </div>
                          <FormMessage />
                        </FormItem>
                      )} />
                      <FormField control={listForm.control} name="languages" render={() => (
                        <FormItem>
                          <FormLabel>Languages</FormLabel>
                          <div className="flex flex-wrap gap-3 mt-1">
                            {LANGUAGES.map(lang => (
                              <FormField key={lang} control={listForm.control} name="languages" render={({ field }) => (
                                <FormItem className="flex flex-row items-start space-x-2 space-y-0">
                                  <FormControl>
                                    <Checkbox
                                      checked={field.value?.includes(lang)}
                                      onCheckedChange={(checked) => {
                                        const current = field.value ?? [];
                                        field.onChange(checked ? [...current, lang] : current.filter(v => v !== lang));
                                      }} />
                                  </FormControl>
                                  <Label className="font-normal cursor-pointer text-sm">{lang}</Label>
                                </FormItem>
                              )} />
                            ))}
                          </div>
                          <FormMessage />
                        </FormItem>
                      )} />
                      <Button type="submit" className="w-full" disabled={createMutation.isPending}>
                        {createMutation.isPending ? "Posting..." : "Create Profile"}
                      </Button>
                    </form>
                  </Form>
                </DialogContent>
              </Dialog>
            </div>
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
          <Select value={filterSkill} onValueChange={setFilterSkill}>
            <SelectTrigger className="w-40 h-8 text-xs"><SelectValue placeholder="Skill Level" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Levels</SelectItem>
              {SKILL_LEVELS.map(sl => <SelectItem key={sl.value} value={sl.value}>{sl.label}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={filterResort} onValueChange={setFilterResort}>
            <SelectTrigger className="w-52 h-8 text-xs"><SelectValue placeholder="Resort" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Resorts</SelectItem>
              {GTA_RESORTS.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={filterLang} onValueChange={setFilterLang}>
            <SelectTrigger className="w-36 h-8 text-xs"><SelectValue placeholder="Language" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Languages</SelectItem>
              {LANGUAGES.map(l => <SelectItem key={l} value={l}>{l}</SelectItem>)}
            </SelectContent>
          </Select>
          <button
            onClick={() => setFilterBundle(!filterBundle)}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
              filterBundle ? "bg-emerald-500 text-white border-emerald-500" : "border-border text-muted-foreground hover:border-emerald-400 bg-background"
            }`}
          >
            <Tag className="w-3 h-3" />Bundle Deals Only
          </button>
          {hasFilters && (
            <button onClick={clearFilters} className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground ml-auto">
              <X className="w-3 h-3" /> Clear
            </button>
          )}
        </div>
      </div>

      {/* Instructor cards */}
      <div className="container mx-auto px-4 py-10 flex-1">
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-72 rounded-xl" />)}
          </div>
        ) : instructors && instructors.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {instructors.map(instructor => <InstructorCard key={instructor.id} instructor={instructor} />)}
          </div>
        ) : (
          <div className="text-center py-24 bg-muted/20 rounded-2xl border border-dashed">
            <GraduationCap className="w-14 h-14 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-xl font-bold mb-2">No instructors found</h3>
            <p className="text-muted-foreground mb-6">
              {hasFilters ? "No instructors match these filters." : "Be the first to list yourself!"}
            </p>
            {!hasFilters && (
              <Button onClick={() => setIsListDialogOpen(true)}>
                <PlusCircle className="mr-2 h-4 w-4" />List Yourself
              </Button>
            )}
          </div>
        )}
      </div>
    </PageWrapper>
  );
}

function BundleBadge({ icon, label, discount, colorClass }: { icon: React.ReactNode; label: string; discount: number; colorClass: string }) {
  return (
    <div className={`flex items-start gap-2.5 rounded-xl border px-3 py-2.5 ${colorClass}`}>
      <div className="mt-0.5 shrink-0">{icon}</div>
      <div>
        <div className="flex items-center gap-1.5">
          <span className="font-bold text-lg leading-none">{discount}% off</span>
        </div>
        <p className="text-xs mt-0.5 opacity-80 leading-snug">{label}</p>
      </div>
    </div>
  );
}

function ClaimDealDialog({ instructor }: { instructor: Instructor }) {
  const [open, setOpen] = useState(false);
  const [claimedCode, setClaimedCode] = useState<BundleClaim | null>(null);
  const [copied, setCopied] = useState(false);

  const hasBoth = instructor.carpoolBundleDiscount != null && instructor.riderBundleDiscount != null;
  const defaultDealType = instructor.carpoolBundleDiscount != null ? "carpool_bundle" : "rider_bundle";

  const form = useForm<ClaimFormValues>({
    resolver: zodResolver(claimFormSchema),
    defaultValues: { bookingId: undefined as unknown as number, dealType: defaultDealType, studentName: "", studentContact: "" },
  });

  const claimMutation = useCreateBundleClaim({
    mutation: {
      onSuccess: (data) => {
        setClaimedCode(data);
        form.reset();
      },
      onError: (err: unknown) => {
        const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? "Failed to claim deal.";
        toast.error(msg);
      },
    },
  });

  function onSubmit(data: ClaimFormValues) {
    claimMutation.mutate({
      data: {
        instructorId: instructor.id,
        bookingId: data.bookingId,
        dealType: data.dealType,
        studentName: data.studentName,
        studentContact: data.studentContact,
      },
    });
  }

  function handleCopy() {
    if (!claimedCode) return;
    navigator.clipboard.writeText(claimedCode.discountCode).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  function handleClose() {
    setOpen(false);
    setClaimedCode(null);
    form.reset();
    setCopied(false);
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) handleClose(); else setOpen(true); }}>
      <DialogTrigger asChild>
        <Button size="sm" className="bg-emerald-500 hover:bg-emerald-600 text-white w-full mt-1">
          <Ticket className="mr-2 h-4 w-4" />
          Claim Bundle Deal
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl font-display">Claim Your Bundle Discount</DialogTitle>
          <DialogDescription>
            Enter your carpool booking ID to generate a verified discount code for <span className="font-semibold text-foreground">{instructor.name}</span>.
          </DialogDescription>
        </DialogHeader>

        {claimedCode ? (
          <div className="space-y-5 pt-2">
            <div className="flex flex-col items-center gap-3 py-4">
              <div className="w-16 h-16 rounded-full bg-emerald-100 flex items-center justify-center">
                <CheckCircle2 className="w-9 h-9 text-emerald-600" />
              </div>
              <div className="text-center">
                <p className="font-bold text-lg">You're all set!</p>
                <p className="text-sm text-muted-foreground">Show this code to {instructor.name} at the mountain.</p>
              </div>
            </div>

            <div className="bg-muted/50 border-2 border-dashed border-emerald-300 rounded-2xl p-5 text-center">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">Your Discount Code</p>
              <p className="font-mono text-3xl font-bold tracking-widest text-foreground mb-1">{claimedCode.discountCode}</p>
              <p className="text-sm font-semibold text-emerald-600">{claimedCode.discountPercent}% off — {DEAL_TYPE_LABEL[claimedCode.dealType]}</p>
            </div>

            <Button onClick={handleCopy} variant="outline" className="w-full gap-2">
              {copied ? <><CheckCircle2 className="w-4 h-4 text-emerald-500" />Copied!</> : <><Copy className="w-4 h-4" />Copy Code</>}
            </Button>

            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-800 space-y-1">
              <p className="font-semibold flex items-center gap-1.5"><AlertCircle className="w-3.5 h-3.5 shrink-0" />How it works</p>
              <ul className="list-disc list-inside space-y-0.5 pl-1">
                <li>Save this code — you'll need it at the resort</li>
                <li>The instructor will verify it in the SnowPool app</li>
                <li>Once verified, your {claimedCode.discountPercent}% discount applies to the lesson</li>
                <li>Each code can only be used once</li>
              </ul>
            </div>

            <Button onClick={handleClose} className="w-full">Done</Button>
          </div>
        ) : (
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 pt-2">
              {hasBoth && (
                <FormField control={form.control} name="dealType" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Deal Type</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select deal type" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {instructor.carpoolBundleDiscount != null && (
                          <SelectItem value="carpool_bundle">
                            <div className="flex items-center gap-2">
                              <Car className="w-3.5 h-3.5 text-emerald-600" />
                              Carpool + Lesson — {instructor.carpoolBundleDiscount}% off
                            </div>
                          </SelectItem>
                        )}
                        {instructor.riderBundleDiscount != null && (
                          <SelectItem value="rider_bundle">
                            <div className="flex items-center gap-2">
                              <Users className="w-3.5 h-3.5 text-sky-600" />
                              Give a Ride — {instructor.riderBundleDiscount}% off
                            </div>
                          </SelectItem>
                        )}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
              )}

              <FormField control={form.control} name="bookingId" render={({ field }) => (
                <FormItem>
                  <FormLabel>Carpool Booking ID</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      placeholder="e.g. 42"
                      {...field}
                      value={field.value ?? ""}
                      onChange={e => field.onChange(e.target.value === "" ? undefined : Number(e.target.value))}
                    />
                  </FormControl>
                  <FormDescription className="text-xs">
                    Find your booking ID in <strong>My Bookings</strong>. The ride must be confirmed or pending.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )} />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField control={form.control} name="studentName" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Your Name</FormLabel>
                    <FormControl><Input placeholder="Alex Smith" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="studentContact" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Your Contact</FormLabel>
                    <FormControl><Input placeholder="416-555-0199 or @handle" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>

              <div className="bg-violet-50 border border-violet-200 rounded-xl p-3 text-xs text-violet-800">
                <p className="font-semibold mb-0.5">
                  {instructor.carpoolBundleDiscount != null && form.watch("dealType") === "carpool_bundle"
                    ? `${instructor.carpoolBundleDiscount}% off your lesson`
                    : instructor.riderBundleDiscount != null
                    ? `${instructor.riderBundleDiscount}% off your lesson`
                    : ""}
                </p>
                <p>A unique code will be generated that {instructor.name} can verify at the resort.</p>
              </div>

              <Button type="submit" className="w-full bg-emerald-500 hover:bg-emerald-600 text-white" disabled={claimMutation.isPending}>
                {claimMutation.isPending ? "Generating code..." : <>Generate Discount Code <ArrowRight className="ml-2 w-4 h-4" /></>}
              </Button>
            </form>
          </Form>
        )}
      </DialogContent>
    </Dialog>
  );
}

function VerifyCodePanel() {
  const [code, setCode] = useState("");
  const [submittedCode, setSubmittedCode] = useState("");
  const queryClient = useQueryClient();

  const { data: claim, isLoading, isError } = useVerifyBundleClaim(submittedCode, {
    query: {
      queryKey: getVerifyBundleClaimQueryKey(submittedCode),
      enabled: submittedCode.length > 0,
      retry: false,
    },
  });

  const markUsedMutation = useMarkBundleClaimUsed({
    mutation: {
      onSuccess: () => {
        toast.success("Code marked as used!");
        queryClient.invalidateQueries({ queryKey: getVerifyBundleClaimQueryKey(submittedCode) });
      },
      onError: () => toast.error("Failed to mark as used."),
    },
  });

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    setSubmittedCode(code.trim().toUpperCase());
  }

  const statusColors: Record<string, string> = {
    pending: "bg-yellow-100 text-yellow-700 border-yellow-300",
    verified: "bg-blue-100 text-blue-700 border-blue-300",
    used: "bg-gray-100 text-gray-500 border-gray-300",
  };

  const statusIcons: Record<string, React.ReactNode> = {
    pending: <AlertCircle className="w-4 h-4" />,
    verified: <ShieldCheck className="w-4 h-4" />,
    used: <CheckCircle2 className="w-4 h-4" />,
  };

  return (
    <div className="space-y-4 pt-2">
      <form onSubmit={handleSearch} className="flex gap-2">
        <Input
          placeholder="SNOW-1-ABCD12"
          value={code}
          onChange={e => setCode(e.target.value)}
          className="font-mono uppercase"
        />
        <Button type="submit" disabled={!code.trim()}>
          <Search className="w-4 h-4" />
        </Button>
      </form>

      {isLoading && submittedCode && (
        <div className="space-y-2">
          <Skeleton className="h-24 rounded-xl" />
          <Skeleton className="h-16 rounded-xl" />
        </div>
      )}

      {isError && submittedCode && (
        <div className="flex items-center gap-3 bg-red-50 border border-red-200 rounded-xl p-4 text-red-700">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <div>
            <p className="font-semibold">Code not found</p>
            <p className="text-sm text-red-600">Double-check the code and try again.</p>
          </div>
        </div>
      )}

      {claim && !isLoading && (
        <div className="space-y-3">
          {/* Status badge */}
          <div className={`flex items-center gap-2 px-3 py-2 rounded-xl border font-semibold text-sm w-fit ${statusColors[claim.status] ?? ""}`}>
            {statusIcons[claim.status]}
            {claim.status === "pending" ? "Valid — Not Yet Used" : claim.status === "verified" ? "Verified" : "Already Used"}
          </div>

          {/* Claim details */}
          <div className="border rounded-xl divide-y text-sm">
            <div className="px-4 py-3 flex justify-between">
              <span className="text-muted-foreground">Deal Type</span>
              <span className="font-semibold">{DEAL_TYPE_LABEL[claim.dealType] ?? claim.dealType}</span>
            </div>
            <div className="px-4 py-3 flex justify-between">
              <span className="text-muted-foreground">Discount</span>
              <span className="font-bold text-emerald-600">{claim.discountPercent}% off lesson</span>
            </div>
            <div className="px-4 py-3 flex justify-between">
              <span className="text-muted-foreground">Student</span>
              <span className="font-semibold">{claim.studentName}</span>
            </div>
            <div className="px-4 py-3 flex justify-between">
              <span className="text-muted-foreground">Contact</span>
              <span className="font-semibold">{claim.studentContact}</span>
            </div>
            {claim.booking && (
              <>
                <div className="px-4 py-3 flex justify-between">
                  <span className="text-muted-foreground">Booking ID</span>
                  <span className="font-mono">#{claim.booking.id}</span>
                </div>
                {claim.booking.destination && (
                  <div className="px-4 py-3 flex justify-between">
                    <span className="text-muted-foreground">Trip</span>
                    <span className="font-semibold">{claim.booking.destination}</span>
                  </div>
                )}
                <div className="px-4 py-3 flex justify-between">
                  <span className="text-muted-foreground">Booking Status</span>
                  <span className={`font-semibold capitalize ${claim.booking.status === "confirmed" ? "text-emerald-600" : claim.booking.status === "cancelled" ? "text-red-500" : "text-yellow-600"}`}>
                    {claim.booking.status}
                  </span>
                </div>
              </>
            )}
          </div>

          {claim.status !== "used" && (
            <Button
              onClick={() => markUsedMutation.mutate({ code: submittedCode })}
              disabled={markUsedMutation.isPending}
              className="w-full"
            >
              <CheckCircle2 className="mr-2 w-4 h-4" />
              {markUsedMutation.isPending ? "Marking..." : "Mark as Used (Apply Discount)"}
            </Button>
          )}

          {claim.status === "used" && (
            <div className="text-center text-sm text-muted-foreground bg-muted/40 rounded-xl py-3">
              This discount has already been applied.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function InstructorCard({ instructor }: { instructor: Instructor }) {
  const [expanded, setExpanded] = useState(false);
  const hasBundle = instructor.carpoolBundleDiscount != null || instructor.riderBundleDiscount != null;

  return (
    <Card className={`overflow-hidden border-border/60 shadow-sm hover:shadow-md transition-shadow ${hasBundle ? "ring-1 ring-emerald-200" : ""}`}>
      <div className={`h-1.5 ${hasBundle ? "bg-gradient-to-r from-emerald-400 via-violet-500 to-indigo-400" : "bg-gradient-to-r from-violet-500 to-indigo-400"}`} />
      <CardContent className="p-6">
        <div className="flex items-start justify-between gap-4 mb-3">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <div className="w-11 h-11 rounded-full bg-gradient-to-br from-violet-500 to-indigo-500 flex items-center justify-center text-white font-bold text-lg shrink-0">
              {instructor.name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-lg leading-tight truncate">{instructor.name}</h3>
              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                <Clock className="w-3 h-3" />
                {instructor.yearsExperience} yr{instructor.yearsExperience !== 1 ? "s" : ""} experience
              </div>
            </div>
          </div>
          <div className="text-right shrink-0">
            <div className="text-2xl font-bold text-violet-600">${instructor.pricePerHour}</div>
            <div className="text-xs text-muted-foreground">/hour</div>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 mb-3">
          {instructor.skillLevels.map(sl => (
            <span key={sl} className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${SKILL_COLORS[sl] ?? "bg-muted"}`}>
              {sl.charAt(0).toUpperCase() + sl.slice(1)}
            </span>
          ))}
        </div>

        <p className={`text-sm text-muted-foreground mb-2 ${expanded ? "" : "line-clamp-2"}`}>{instructor.bio}</p>
        {instructor.bio.length > 120 && (
          <button onClick={() => setExpanded(!expanded)} className="text-xs text-violet-600 hover:underline flex items-center gap-1 mb-3">
            {expanded ? "Show less" : "Read more"}
            <ChevronDown className={`w-3 h-3 transition-transform ${expanded ? "rotate-180" : ""}`} />
          </button>
        )}

        <div className="flex flex-wrap gap-1.5 mb-3">
          {instructor.specialties.map(s => (
            <Badge key={s} variant="secondary" className="text-[11px]">{s}</Badge>
          ))}
        </div>

        {instructor.certifications && (
          <div className="flex items-center gap-1.5 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mb-3">
            <Award className="w-3.5 h-3.5 shrink-0" />
            {instructor.certifications}
          </div>
        )}

        {hasBundle && (
          <>
            <Separator className="my-3" />
            <div className="space-y-2">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                <Tag className="w-3 h-3 text-emerald-500" />Bundle Deals
              </p>
              <div className="grid grid-cols-1 gap-2">
                {instructor.carpoolBundleDiscount != null && (
                  <BundleBadge
                    icon={<Car className="w-4 h-4 text-emerald-600" />}
                    label={`Book my carpool + lesson together and save ${instructor.carpoolBundleDiscount}% on your lesson`}
                    discount={instructor.carpoolBundleDiscount}
                    colorClass="bg-emerald-50 border-emerald-200 text-emerald-800"
                  />
                )}
                {instructor.riderBundleDiscount != null && (
                  <BundleBadge
                    icon={<Users className="w-4 h-4 text-sky-600" />}
                    label={`Give me a carpool seat to the mountain and get ${instructor.riderBundleDiscount}% off your lesson`}
                    discount={instructor.riderBundleDiscount}
                    colorClass="bg-sky-50 border-sky-200 text-sky-800"
                  />
                )}
              </div>
              <ClaimDealDialog instructor={instructor} />
            </div>
          </>
        )}

        <Separator className="my-3" />
        <div className="grid grid-cols-1 gap-1.5 text-xs text-muted-foreground">
          <div className="flex items-start gap-1.5">
            <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5 text-violet-500" />
            <span>{instructor.resorts.join(", ")}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5 shrink-0 text-violet-500" />
            <span>{instructor.languages.join(", ")}</span>
          </div>
          <div className="flex items-center gap-1.5 font-medium text-foreground/80">
            <Phone className="w-3.5 h-3.5 shrink-0 text-violet-500" />
            <span>{instructor.contact}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
