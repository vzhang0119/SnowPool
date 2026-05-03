import { useState } from "react";
import { Star, GraduationCap, MapPin, Globe, Clock, PlusCircle, Phone, Award, ChevronDown, X, SlidersHorizontal, Car, Users, Tag, Percent } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  useListInstructors,
  useCreateInstructor,
  getListInstructorsQueryKey,
  type Instructor,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { PageWrapper } from "@/components/layout/page-wrapper";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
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
  "Blue Mountain",
  "Horseshoe Resort",
  "Mount St. Louis Moonstone",
  "Ski Doo Snow Valley",
  "Searchmont",
  "Loch Lomond",
];

const SKILL_LEVELS = [
  { value: "beginner", label: "Beginner", desc: "First time on the hill" },
  { value: "intermediate", label: "Intermediate", desc: "Comfortable with groomed runs" },
  { value: "advanced", label: "Advanced", desc: "Carving, park, powder" },
];

const LANGUAGES = ["English", "French", "Mandarin", "Cantonese", "Spanish", "Korean", "Hindi", "Portuguese"];

const SPECIALTIES_LIST = [
  "Freestyle / Park",
  "All-Mountain",
  "Freeriding / Powder",
  "Carving",
  "Kids & Youth",
  "Adaptive Snowboarding",
  "Racing",
  "Backcountry",
];

const SKILL_COLORS: Record<string, string> = {
  beginner: "bg-green-100 text-green-700",
  intermediate: "bg-blue-100 text-blue-700",
  advanced: "bg-purple-100 text-purple-700",
};

const formSchema = z.object({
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

type FormValues = z.infer<typeof formSchema>;

export default function InstructorFinder() {
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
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
        setIsDialogOpen(false);
        form.reset();
      },
      onError: () => toast.error("Failed to create instructor profile."),
    },
  });

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      contact: "",
      bio: "",
      specialties: [],
      skillLevels: [],
      resorts: [],
      languages: ["English"],
      pricePerHour: 60,
      yearsExperience: 1,
      certifications: "",
      carpoolBundleDiscount: null,
      riderBundleDiscount: null,
    },
  });

  function onSubmit(data: FormValues) {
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
    setFilterSkill("all");
    setFilterResort("all");
    setFilterLang("all");
    setFilterBundle(false);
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
              {/* Bundle deal explainer */}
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
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
              <DialogTrigger asChild>
                <Button size="lg" className="bg-violet-500 hover:bg-violet-400 text-white shrink-0">
                  <PlusCircle className="mr-2 h-5 w-5" />
                  List Yourself
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[90dvh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle className="text-2xl font-display">Create Instructor Profile</DialogTitle>
                  <DialogDescription>Fill in your details so riders can find and book you.</DialogDescription>
                </DialogHeader>

                <Form {...form}>
                  <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5 pt-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <FormField control={form.control} name="name" render={({ field }) => (
                        <FormItem>
                          <FormLabel>Full Name</FormLabel>
                          <FormControl><Input placeholder="Alex Smith" {...field} /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )} />
                      <FormField control={form.control} name="contact" render={({ field }) => (
                        <FormItem>
                          <FormLabel>Contact (Phone/IG/Signal)</FormLabel>
                          <FormControl><Input placeholder="@alexsmith or 416-555-0199" {...field} /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )} />
                    </div>

                    <FormField control={form.control} name="bio" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Bio</FormLabel>
                        <FormControl>
                          <Textarea placeholder="Tell riders about yourself — your background, teaching style, what you love about snowboarding..." className="resize-none h-24" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <FormField control={form.control} name="pricePerHour" render={({ field }) => (
                        <FormItem>
                          <FormLabel>Regular Rate ($/hour)</FormLabel>
                          <FormControl><Input type="number" min="0" placeholder="60" {...field} /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )} />
                      <FormField control={form.control} name="yearsExperience" render={({ field }) => (
                        <FormItem>
                          <FormLabel>Years of Experience</FormLabel>
                          <FormControl><Input type="number" min="0" placeholder="5" {...field} /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )} />
                    </div>

                    <FormField control={form.control} name="certifications" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Certifications (optional)</FormLabel>
                        <FormControl><Input placeholder="e.g. CASI Level 2, CASI Level 1" {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />

                    {/* Bundle Deals */}
                    <div className="rounded-xl border-2 border-dashed border-emerald-200 bg-emerald-50/50 p-4 space-y-4">
                      <div className="flex items-center gap-2">
                        <Tag className="w-4 h-4 text-emerald-600" />
                        <p className="font-semibold text-emerald-800 text-sm">Bundle Deals (optional)</p>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <FormField control={form.control} name="carpoolBundleDiscount" render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-emerald-700 flex items-center gap-1.5">
                              <Car className="w-3.5 h-3.5" />
                              Carpool + Lesson Discount (%)
                            </FormLabel>
                            <FormControl>
                              <Input
                                type="number"
                                min="1"
                                max="100"
                                placeholder="e.g. 15"
                                {...field}
                                value={field.value ?? ""}
                                onChange={e => field.onChange(e.target.value === "" ? null : Number(e.target.value))}
                              />
                            </FormControl>
                            <FormDescription className="text-xs">
                              % off when student books your carpool ride + lesson together
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )} />
                        <FormField control={form.control} name="riderBundleDiscount" render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-sky-700 flex items-center gap-1.5">
                              <Users className="w-3.5 h-3.5" />
                              Student Drives Me Discount (%)
                            </FormLabel>
                            <FormControl>
                              <Input
                                type="number"
                                min="1"
                                max="100"
                                placeholder="e.g. 10"
                                {...field}
                                value={field.value ?? ""}
                                onChange={e => field.onChange(e.target.value === "" ? null : Number(e.target.value))}
                              />
                            </FormControl>
                            <FormDescription className="text-xs">
                              % off when the student provides a carpool seat to you
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )} />
                      </div>
                    </div>

                    {/* Skill Levels */}
                    <FormField control={form.control} name="skillLevels" render={() => (
                      <FormItem>
                        <FormLabel>Levels You Teach</FormLabel>
                        <div className="flex flex-wrap gap-3 mt-1">
                          {SKILL_LEVELS.map(sl => (
                            <FormField key={sl.value} control={form.control} name="skillLevels" render={({ field }) => (
                              <FormItem className="flex flex-row items-start space-x-2 space-y-0">
                                <FormControl>
                                  <Checkbox
                                    checked={field.value?.includes(sl.value as "beginner" | "intermediate" | "advanced")}
                                    onCheckedChange={(checked) => {
                                      const current = field.value ?? [];
                                      field.onChange(
                                        checked ? [...current, sl.value] : current.filter(v => v !== sl.value)
                                      );
                                    }}
                                  />
                                </FormControl>
                                <Label className="font-normal cursor-pointer">{sl.label}</Label>
                              </FormItem>
                            )} />
                          ))}
                        </div>
                        <FormMessage />
                      </FormItem>
                    )} />

                    {/* Specialties */}
                    <FormField control={form.control} name="specialties" render={() => (
                      <FormItem>
                        <FormLabel>Specialties</FormLabel>
                        <div className="grid grid-cols-2 gap-2 mt-1">
                          {SPECIALTIES_LIST.map(s => (
                            <FormField key={s} control={form.control} name="specialties" render={({ field }) => (
                              <FormItem className="flex flex-row items-start space-x-2 space-y-0">
                                <FormControl>
                                  <Checkbox
                                    checked={field.value?.includes(s)}
                                    onCheckedChange={(checked) => {
                                      const current = field.value ?? [];
                                      field.onChange(checked ? [...current, s] : current.filter(v => v !== s));
                                    }}
                                  />
                                </FormControl>
                                <Label className="font-normal cursor-pointer text-sm">{s}</Label>
                              </FormItem>
                            )} />
                          ))}
                        </div>
                        <FormMessage />
                      </FormItem>
                    )} />

                    {/* Resorts */}
                    <FormField control={form.control} name="resorts" render={() => (
                      <FormItem>
                        <FormLabel>Resorts You Work At</FormLabel>
                        <div className="grid grid-cols-2 gap-2 mt-1">
                          {GTA_RESORTS.map(r => (
                            <FormField key={r} control={form.control} name="resorts" render={({ field }) => (
                              <FormItem className="flex flex-row items-start space-x-2 space-y-0">
                                <FormControl>
                                  <Checkbox
                                    checked={field.value?.includes(r)}
                                    onCheckedChange={(checked) => {
                                      const current = field.value ?? [];
                                      field.onChange(checked ? [...current, r] : current.filter(v => v !== r));
                                    }}
                                  />
                                </FormControl>
                                <Label className="font-normal cursor-pointer text-sm">{r}</Label>
                              </FormItem>
                            )} />
                          ))}
                        </div>
                        <FormMessage />
                      </FormItem>
                    )} />

                    {/* Languages */}
                    <FormField control={form.control} name="languages" render={() => (
                      <FormItem>
                        <FormLabel>Languages</FormLabel>
                        <div className="flex flex-wrap gap-3 mt-1">
                          {LANGUAGES.map(lang => (
                            <FormField key={lang} control={form.control} name="languages" render={({ field }) => (
                              <FormItem className="flex flex-row items-start space-x-2 space-y-0">
                                <FormControl>
                                  <Checkbox
                                    checked={field.value?.includes(lang)}
                                    onCheckedChange={(checked) => {
                                      const current = field.value ?? [];
                                      field.onChange(checked ? [...current, lang] : current.filter(v => v !== lang));
                                    }}
                                  />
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

      {/* Filters */}
      <div className="border-b bg-muted/20 sticky top-16 z-30">
        <div className="container mx-auto px-4 py-3 flex flex-wrap gap-3 items-center">
          <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
            <SlidersHorizontal className="w-4 h-4" />
            Filter:
          </div>

          <Select value={filterSkill} onValueChange={setFilterSkill}>
            <SelectTrigger className="w-40 h-8 text-xs">
              <SelectValue placeholder="Skill Level" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Levels</SelectItem>
              {SKILL_LEVELS.map(sl => <SelectItem key={sl.value} value={sl.value}>{sl.label}</SelectItem>)}
            </SelectContent>
          </Select>

          <Select value={filterResort} onValueChange={setFilterResort}>
            <SelectTrigger className="w-52 h-8 text-xs">
              <SelectValue placeholder="Resort" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Resorts</SelectItem>
              {GTA_RESORTS.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
            </SelectContent>
          </Select>

          <Select value={filterLang} onValueChange={setFilterLang}>
            <SelectTrigger className="w-36 h-8 text-xs">
              <SelectValue placeholder="Language" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Languages</SelectItem>
              {LANGUAGES.map(l => <SelectItem key={l} value={l}>{l}</SelectItem>)}
            </SelectContent>
          </Select>

          <button
            onClick={() => setFilterBundle(!filterBundle)}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
              filterBundle
                ? "bg-emerald-500 text-white border-emerald-500"
                : "border-border text-muted-foreground hover:border-emerald-400 bg-background"
            }`}
          >
            <Tag className="w-3 h-3" />
            Bundle Deals Only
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
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-72 rounded-xl" />
            ))}
          </div>
        ) : instructors && instructors.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {instructors.map(instructor => (
              <InstructorCard key={instructor.id} instructor={instructor} />
            ))}
          </div>
        ) : (
          <div className="text-center py-24 bg-muted/20 rounded-2xl border border-dashed">
            <GraduationCap className="w-14 h-14 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-xl font-bold mb-2">No instructors found</h3>
            <p className="text-muted-foreground mb-6">
              {hasFilters ? "No instructors match these filters." : "Be the first to list yourself!"}
            </p>
            {!hasFilters && (
              <Button onClick={() => setIsDialogOpen(true)}>
                <PlusCircle className="mr-2 h-4 w-4" />
                List Yourself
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

        {/* Skill level badges */}
        <div className="flex flex-wrap gap-1.5 mb-3">
          {instructor.skillLevels.map(sl => (
            <span key={sl} className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${SKILL_COLORS[sl] ?? "bg-muted"}`}>
              {sl.charAt(0).toUpperCase() + sl.slice(1)}
            </span>
          ))}
        </div>

        {/* Bio */}
        <p className={`text-sm text-muted-foreground mb-2 ${expanded ? "" : "line-clamp-2"}`}>{instructor.bio}</p>
        {instructor.bio.length > 120 && (
          <button onClick={() => setExpanded(!expanded)} className="text-xs text-violet-600 hover:underline flex items-center gap-1 mb-3">
            {expanded ? "Show less" : "Read more"}
            <ChevronDown className={`w-3 h-3 transition-transform ${expanded ? "rotate-180" : ""}`} />
          </button>
        )}

        {/* Specialties */}
        <div className="flex flex-wrap gap-1.5 mb-3">
          {instructor.specialties.map(s => (
            <Badge key={s} variant="secondary" className="text-[11px]">{s}</Badge>
          ))}
        </div>

        {/* Certifications */}
        {instructor.certifications && (
          <div className="flex items-center gap-1.5 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mb-3">
            <Award className="w-3.5 h-3.5 shrink-0" />
            {instructor.certifications}
          </div>
        )}

        {/* Bundle deals section */}
        {hasBundle && (
          <>
            <Separator className="my-3" />
            <div className="space-y-2">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                <Tag className="w-3 h-3 text-emerald-500" />
                Bundle Deals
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
              <p className="text-[11px] text-muted-foreground">
                Contact the instructor to arrange your bundle deal.
              </p>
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
          <div className="flex items-center gap-1.5 mt-0.5">
            <Phone className="w-3.5 h-3.5 shrink-0 text-violet-500" />
            <span className="font-medium text-foreground">{instructor.contact}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
