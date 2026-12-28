"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useMemo } from "react";
import { signIn } from "next-auth/react";
import {
  Loader2,
  Check,
  X,
  ShieldAlert,
  Building2,
  User,
  Phone,
  Mail,
  Lock,
  Eye,
  EyeOff,
} from "lucide-react";
import { registerGymAction } from "./actions";

const inputCls =
  "h-11 w-full rounded-xl border border-[#E5D9C5] bg-[#F9F8F6] pl-10 pr-4 text-sm text-[#33281E] placeholder:text-[#6B5B4D]/60 outline-none transition-all focus:border-[#8B5E34] focus:bg-white focus:ring-2 focus:ring-[#8B5E34]/15";

const inputNoIconCls =
  "h-11 w-full rounded-xl border border-[#E5D9C5] bg-[#F9F8F6] px-4 text-sm text-[#33281E] placeholder:text-[#6B5B4D]/60 outline-none transition-all focus:border-[#8B5E34] focus:bg-white focus:ring-2 focus:ring-[#8B5E34]/15";

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    gymName: "",
    ownerName: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
    address: "",
    city: "",
    state: "",
    country: "India",
    gstNumber: "",
    termsAccepted: false,
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  // Password criteria evaluation
  const passwordCriteria = useMemo(() => {
    const pwd = form.password;
    return {
      minLength: pwd.length >= 12,
      hasUpper: /[A-Z]/.test(pwd),
      hasLower: /[a-z]/.test(pwd),
      hasNumber: /[0-9]/.test(pwd),
      hasSpecial: /[^A-Za-z0-9]/.test(pwd),
    };
  }, [form.password]);

  const strengthScore = useMemo(() => {
    let score = 0;
    if (passwordCriteria.minLength) score += 1;
    if (passwordCriteria.hasUpper) score += 1;
    if (passwordCriteria.hasLower) score += 1;
    if (passwordCriteria.hasNumber) score += 1;
    if (passwordCriteria.hasSpecial) score += 1;
    return score;
  }, [passwordCriteria]);

  const strengthLabel = useMemo(() => {
    if (!form.password) return { text: "Too weak", color: "bg-zinc-300", textCol: "text-[#6B5B4D]" };
    if (strengthScore <= 2) return { text: "Weak", color: "bg-red-500", textCol: "text-red-600" };
    if (strengthScore === 3) return { text: "Fair", color: "bg-amber-500", textCol: "text-amber-700" };
    if (strengthScore === 4) return { text: "Good", color: "bg-blue-500", textCol: "text-blue-700" };
    return { text: "Strong", color: "bg-emerald-600", textCol: "text-emerald-700" };
  }, [form.password, strengthScore]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!form.phone.trim()) {
      setError("Please enter your mobile phone number.");
      return;
    }

    if (strengthScore < 5) {
      setError("Please satisfy all password complexity requirements (minimum 12 characters, uppercase, lowercase, number, and symbol).");
      return;
    }

    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (!form.termsAccepted) {
      setError("You must accept the terms of service.");
      return;
    }

    setLoading(true);

    try {
      const result = await registerGymAction(form);
      if (!result.ok) {
        setError(result.error);
        setLoading(false);
        return;
      }

      // Redirect to 6-digit email OTP verification screen
      router.push(`/verify-otp?email=${encodeURIComponent(form.email)}`);
    } catch {
      setError("Something went wrong during registration. Please try again.");
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-2xl rounded-3xl border border-[#E5D9C5] bg-white p-8 md:p-10 shadow-[0_12px_40px_rgba(51,40,30,0.06)]">
      <div className="text-center">
        <h1 className="font-display text-3xl font-bold text-[#33281E]">
          Launch your gym on XYRO
        </h1>
        <p className="mt-2 text-sm text-[#6B5B4D]">
          Create your workspace — members, payments, attendance, trainers, and growth in one place.
        </p>
      </div>

      {error && (
        <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={onSubmit} className="mt-8 space-y-5">
        <div className="grid gap-5 sm:grid-cols-2">
          {/* Gym Name */}
          <div className="sm:col-span-2">
            <label htmlFor="gymName" className="mb-1.5 block text-xs font-semibold text-[#33281E]">
              Gym Name <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <Building2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B5B4D]" />
              <input
                id="gymName"
                required
                value={form.gymName}
                onChange={(e) => set("gymName", e.target.value)}
                placeholder="Forma Fitness"
                className={inputCls}
              />
            </div>
          </div>

          {/* Owner Full Name */}
          <div>
            <label htmlFor="ownerName" className="mb-1.5 block text-xs font-semibold text-[#33281E]">
              Your Full Name <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B5B4D]" />
              <input
                id="ownerName"
                required
                value={form.ownerName}
                onChange={(e) => set("ownerName", e.target.value)}
                placeholder="Vikram Nair"
                className={inputCls}
              />
            </div>
          </div>

          {/* Mobile Number */}
          <div>
            <label htmlFor="phone" className="mb-1.5 block text-xs font-semibold text-[#33281E]">
              Mobile Number <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B5B4D]" />
              <input
                id="phone"
                required
                type="tel"
                value={form.phone}
                onChange={(e) => set("phone", e.target.value)}
                placeholder="+91 98765 43210"
                className={inputCls}
              />
            </div>
          </div>

          {/* Account Email */}
          <div className="sm:col-span-2">
            <label htmlFor="email" className="mb-1.5 block text-xs font-semibold text-[#33281E]">
              Work / Account Email <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B5B4D]" />
              <input
                id="email"
                required
                type="email"
                autoComplete="email"
                value={form.email}
                onChange={(e) => set("email", e.target.value)}
                placeholder="you@gym.com"
                className={inputCls}
              />
            </div>
          </div>

          {/* Password */}
          <div className="sm:col-span-2">
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="password" className="block text-xs font-semibold text-[#33281E]">
                Password <span className="text-red-500">*</span>
              </label>
              {form.password && (
                <span className={`text-xs font-semibold ${strengthLabel.textCol}`}>
                  Strength: {strengthLabel.text}
                </span>
              )}
            </div>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B5B4D]" />
              <input
                id="password"
                required
                type={showPassword ? "text" : "password"}
                minLength={12}
                value={form.password}
                onChange={(e) => set("password", e.target.value)}
                placeholder="Minimum 12 characters"
                className="h-11 w-full rounded-xl border border-[#E5D9C5] bg-[#F9F8F6] pl-10 pr-10 text-sm text-[#33281E] placeholder:text-[#6B5B4D]/60 outline-none transition-all focus:border-[#8B5E34] focus:bg-white focus:ring-2 focus:ring-[#8B5E34]/15"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#6B5B4D] hover:text-[#33281E] cursor-pointer"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>

            {/* Password Strength Progress Bar */}
            {form.password && (
              <div className="mt-2 flex gap-1.5">
                {[1, 2, 3, 4, 5].map((level) => (
                  <div
                    key={level}
                    className={`h-1.5 flex-1 rounded-full transition-all duration-300 ${
                      level <= strengthScore ? strengthLabel.color : "bg-[#E5D9C5]"
                    }`}
                  />
                ))}
              </div>
            )}

            {/* Criteria Checklist */}
            <div className="mt-3 grid grid-cols-1 gap-1.5 rounded-xl border border-[#E5D9C5] bg-[#F9F8F6] p-3 text-xs sm:grid-cols-2">
              <div className={`flex items-center gap-1.5 ${passwordCriteria.minLength ? "text-emerald-700 font-semibold" : "text-[#6B5B4D]"}`}>
                {passwordCriteria.minLength ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
                <span>At least 12 characters</span>
              </div>
              <div className={`flex items-center gap-1.5 ${passwordCriteria.hasUpper && passwordCriteria.hasLower ? "text-emerald-700 font-semibold" : "text-[#6B5B4D]"}`}>
                {passwordCriteria.hasUpper && passwordCriteria.hasLower ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
                <span>Uppercase &amp; lowercase</span>
              </div>
              <div className={`flex items-center gap-1.5 ${passwordCriteria.hasNumber ? "text-emerald-700 font-semibold" : "text-[#6B5B4D]"}`}>
                {passwordCriteria.hasNumber ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
                <span>At least one number (0-9)</span>
              </div>
              <div className={`flex items-center gap-1.5 ${passwordCriteria.hasSpecial ? "text-emerald-700 font-semibold" : "text-[#6B5B4D]"}`}>
                {passwordCriteria.hasSpecial ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
                <span>Special symbol (!@#$%^&*)</span>
              </div>
            </div>
          </div>

          {/* Confirm Password */}
          <div className="sm:col-span-2">
            <label htmlFor="confirmPassword" className="mb-1.5 block text-xs font-semibold text-[#33281E]">
              Confirm Password <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B5B4D]" />
              <input
                id="confirmPassword"
                required
                type={showConfirmPassword ? "text" : "password"}
                value={form.confirmPassword}
                onChange={(e) => set("confirmPassword", e.target.value)}
                placeholder="Repeat password"
                className="h-11 w-full rounded-xl border border-[#E5D9C5] bg-[#F9F8F6] pl-10 pr-10 text-sm text-[#33281E] placeholder:text-[#6B5B4D]/60 outline-none transition-all focus:border-[#8B5E34] focus:bg-white focus:ring-2 focus:ring-[#8B5E34]/15"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#6B5B4D] hover:text-[#33281E] cursor-pointer"
              >
                {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {form.confirmPassword && form.password !== form.confirmPassword && (
              <p className="mt-1 text-xs text-red-600">Passwords do not match.</p>
            )}
          </div>

          {/* Optional Gym Details (Collapsed by default for faster signup) */}
          <details className="sm:col-span-2 rounded-xl border border-[#E5D9C5] bg-[#F9F8F6]/70 px-4 py-3">
            <summary className="cursor-pointer text-xs font-semibold text-[#5C4D40] hover:text-[#33281E]">
              Add address &amp; GST details (optional — you can do this later)
            </summary>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="address" className="mb-1.5 block text-xs font-semibold text-[#33281E]">
                  Gym Address
                </label>
                <input
                  id="address"
                  value={form.address}
                  onChange={(e) => set("address", e.target.value)}
                  placeholder="Street, area, landmark"
                  className={inputNoIconCls}
                />
              </div>

              <div>
                <label htmlFor="city" className="mb-1.5 block text-xs font-semibold text-[#33281E]">
                  City
                </label>
                <input
                  id="city"
                  value={form.city}
                  onChange={(e) => set("city", e.target.value)}
                  placeholder="Mumbai"
                  className={inputNoIconCls}
                />
              </div>

              <div>
                <label htmlFor="state" className="mb-1.5 block text-xs font-semibold text-[#33281E]">
                  State
                </label>
                <input
                  id="state"
                  value={form.state}
                  onChange={(e) => set("state", e.target.value)}
                  placeholder="Maharashtra"
                  className={inputNoIconCls}
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="gst" className="mb-1.5 block text-xs font-semibold text-[#33281E]">
                  GST Number
                </label>
                <input
                  id="gst"
                  value={form.gstNumber}
                  onChange={(e) => set("gstNumber", e.target.value)}
                  placeholder="27ABCDE1234F1Z5"
                  className={inputNoIconCls}
                />
              </div>
            </div>
          </details>
        </div>

        {/* Terms */}
        <label className="flex items-start gap-3 pt-2 text-xs text-[#6B5B4D] cursor-pointer">
          <input
            type="checkbox"
            checked={form.termsAccepted}
            onChange={(e) => set("termsAccepted", e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-[#E5D9C5] text-[#8B5E34] focus:ring-[#8B5E34]"
          />
          <span>
            I agree to XYRO&apos;s{" "}
            <Link href="/terms" className="font-semibold text-[#8B5E34] underline">
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link href="/privacy" className="font-semibold text-[#8B5E34] underline">
              Privacy Policy
            </Link>
            , and I confirm I&apos;m authorized to operate this gym.
          </span>
        </label>

        {/* Submit */}
        <button
          type="submit"
          disabled={loading}
          className="btn-primary inline-flex h-12 w-full items-center justify-center gap-2 rounded-full text-sm font-semibold text-white disabled:opacity-60 cursor-pointer"
        >
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          {loading ? "Creating account & sending code…" : "Create free account"}
        </button>

        <div className="relative my-6">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-[#E5D9C5]" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-white px-2 text-[10px] font-mono font-bold text-[#6B5B4D]">
              Or continue with
            </span>
          </div>
        </div>

        {/* Google SSO */}
        <button
          type="button"
          onClick={() => signIn("google", { callbackUrl: "/dashboard" })}
          className="flex h-11 w-full items-center justify-center gap-2.5 rounded-full border border-[#E5D9C5] bg-white text-xs font-bold text-[#33281E] shadow-xs hover:border-[#8B5E34] hover:bg-[#FAF9F7] transition-colors cursor-pointer"
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24">
            <path
              fill="#4285F4"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="#34A853"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="#FBBC05"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
            />
            <path
              fill="#EA4335"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
            />
          </svg>
          <span>Continue with Google</span>
        </button>

        <p className="text-center text-xs text-[#6B5B4D]">
          Already have a workspace?{" "}
          <Link
            href="/login"
            className="font-semibold text-[#8B5E34] transition-colors hover:underline"
          >
            Login
          </Link>
        </p>
      </form>
    </div>
  );
}
