import { useState, useEffect, useCallback } from "react";
import { useRequestVerificationCode, useVerifyCode } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { ShieldCheck, Phone, ArrowRight, RotateCcw, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";

const STORAGE_KEY = "snowpool_verified_contact";

interface StoredVerification {
  contact: string;
  verifiedAt: string;
}

function getStoredVerification(): StoredVerification | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: StoredVerification = JSON.parse(raw);
    // Sessions expire after 7 days
    const age = Date.now() - new Date(parsed.verifiedAt).getTime();
    if (age > 7 * 24 * 60 * 60 * 1000) {
      localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function storeVerification(contact: string) {
  const data: StoredVerification = { contact, verifiedAt: new Date().toISOString() };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function clearVerification() {
  localStorage.removeItem(STORAGE_KEY);
}

interface VerificationGateProps {
  /** Label shown above the contact input */
  title: string;
  description: string;
  /** Called with the verified contact string when auth succeeds */
  onVerified: (contact: string) => void;
  /** Optional contact hint to pre-fill (e.g. from a URL param) */
  initialContact?: string;
}

/** Renders the two-step contact → OTP gate. The parent decides when to show it. */
export function VerificationGate({ title, description, onVerified, initialContact = "" }: VerificationGateProps) {
  const [contact, setContact] = useState(initialContact);
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"contact" | "code">("contact");
  const [devCode, setDevCode] = useState<string | null>(null);
  const [showDevCode, setShowDevCode] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  // Countdown timer for resend cooldown
  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setInterval(() => setCooldown(c => Math.max(0, c - 1)), 1000);
    return () => clearInterval(id);
  }, [cooldown]);

  const requestMutation = useRequestVerificationCode({
    mutation: {
      onSuccess: (data) => {
        setStep("code");
        setCooldown(60);
        if (data.devCode) {
          setDevCode(data.devCode);
          // Auto-show the dev code for convenience
          setShowDevCode(true);
        }
        toast.success("Code generated! Check the banner below.");
      },
      onError: (err: unknown) => {
        const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error
          ?? "Failed to send code. Please try again.";
        toast.error(msg);
      },
    },
  });

  const verifyMutation = useVerifyCode({
    mutation: {
      onSuccess: (data) => {
        storeVerification(data.contact);
        onVerified(data.contact);
        toast.success("Identity confirmed!");
      },
      onError: (err: unknown) => {
        const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error
          ?? "Invalid or expired code. Please try again.";
        toast.error(msg);
        setCode("");
      },
    },
  });

  function handleRequestCode(e: React.FormEvent) {
    e.preventDefault();
    if (!contact.trim()) return;
    requestMutation.mutate({ data: { contact: contact.trim() } });
  }

  function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    if (code.length !== 6) return;
    verifyMutation.mutate({ data: { contact: contact.trim(), code } });
  }

  function handleResend() {
    if (cooldown > 0) return;
    setCode("");
    setDevCode(null);
    requestMutation.mutate({ data: { contact: contact.trim() } });
  }

  return (
    <Card className="max-w-md mx-auto shadow-md border-primary/10">
      <CardContent className="pt-6 pb-8 px-6">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h2 className="font-bold text-lg leading-tight">{title}</h2>
            <p className="text-sm text-muted-foreground">{description}</p>
          </div>
        </div>

        {step === "contact" ? (
          <form onSubmit={handleRequestCode} className="space-y-4">
            <div className="relative">
              <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Phone number, email, or IG handle"
                className="pl-10 h-11"
                value={contact}
                onChange={e => setContact(e.target.value)}
                autoFocus
              />
            </div>
            <Button
              type="submit"
              className="w-full h-11"
              disabled={!contact.trim() || requestMutation.isPending}
            >
              {requestMutation.isPending ? "Sending code…" : <>Send Verification Code <ArrowRight className="ml-2 w-4 h-4" /></>}
            </Button>
          </form>
        ) : (
          <div className="space-y-4">
            {/* Dev mode banner */}
            {devCode && (
              <div className="bg-amber-50 border border-amber-300 rounded-xl px-4 py-3">
                <div className="flex items-center justify-between mb-1">
                  <p className="text-xs font-semibold text-amber-700 uppercase tracking-wide">Dev Mode — Code</p>
                  <button
                    onClick={() => setShowDevCode(v => !v)}
                    className="text-amber-600 hover:text-amber-800"
                  >
                    {showDevCode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {showDevCode ? (
                  <p className="font-mono text-2xl font-bold tracking-widest text-amber-900">{devCode}</p>
                ) : (
                  <p className="text-xs text-amber-600 italic">In production this is sent via SMS/email</p>
                )}
              </div>
            )}

            <p className="text-sm text-muted-foreground">
              Enter the 6-digit code sent to <span className="font-semibold text-foreground">{contact}</span>
            </p>

            <form onSubmit={handleVerify} className="space-y-3">
              <Input
                placeholder="000000"
                className="h-14 text-center text-3xl font-mono tracking-widest"
                maxLength={6}
                value={code}
                onChange={e => setCode(e.target.value.replace(/\D/g, ""))}
                autoFocus
              />
              <Button
                type="submit"
                className="w-full h-11"
                disabled={code.length !== 6 || verifyMutation.isPending}
              >
                {verifyMutation.isPending ? "Verifying…" : <>Verify Code <ShieldCheck className="ml-2 w-4 h-4" /></>}
              </Button>
            </form>

            <div className="flex items-center justify-between text-xs text-muted-foreground pt-1">
              <button
                className="hover:underline"
                onClick={() => { setStep("contact"); setCode(""); setDevCode(null); }}
              >
                ← Change contact
              </button>
              <button
                disabled={cooldown > 0}
                onClick={handleResend}
                className={`flex items-center gap-1 ${cooldown > 0 ? "text-muted-foreground/50 cursor-not-allowed" : "hover:underline"}`}
              >
                <RotateCcw className="w-3 h-3" />
                {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend code"}
              </button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/** Hook: returns the currently verified contact (or null) and a signOut function. */
export function useVerifiedContact() {
  const [verified, setVerified] = useState<StoredVerification | null>(() => getStoredVerification());

  const signOut = useCallback(() => {
    clearVerification();
    setVerified(null);
  }, []);

  const handleVerified = useCallback((contact: string) => {
    storeVerification(contact);
    setVerified({ contact, verifiedAt: new Date().toISOString() });
  }, []);

  return { contact: verified?.contact ?? null, signOut, handleVerified };
}
