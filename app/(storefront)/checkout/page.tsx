"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Script from "next/script";
import { useCartStore } from "@/lib/stores/cart.store";
import { createClient } from "@/lib/supabase/client";
import type { Address } from "@/types/database.types";
import {
  Loader2,
  MapPin,
  Plus,
  CheckCircle2,
  Mail,
  ShieldCheck,
  ChevronRight,
  AlertCircle,
  X,
  Pencil,
  Check,
} from "lucide-react";
import { INDIAN_STATES, getCitiesForState } from "@/lib/data/india-locations";
import { calculateOrderPricing } from "@/lib/pricing";
import { trackMetaInitiateCheckout, trackMetaPurchase } from "@/lib/meta-pixel";
import { cn } from "@/lib/utils";
import {
  checkEmailQuality,
  isValidEmailFormat,
  suggestEmailCorrection,
} from "@/lib/email-validator";
import {
  parseAddressMeta,
  encodeAddressMeta,
  normalizePhoneDigits,
  validatePhonePair,
} from "@/lib/address";

interface AddressForm {
  fullName: string;
  email: string;
  phone: string;
  secondaryPhone: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  pincode: string;
  addressId?: string | null;
  saveAddress?: boolean;
}

export default function CheckoutPage() {
  const router = useRouter();
  const supabase = createClient();
  const items = useCartStore((s) => s.items);
  const subtotal = useCartStore((s) => s.subtotal());
  const clearCart = useCartStore((s) => s.clearCart);

  // Authoritative dynamic pricing: free delivery above ₹2,000, ₹99 standard delivery
  const {
    shippingFee,
    total,
    isFreeShipping,
    amountNeededForFreeShipping,
  } = calculateOrderPricing(subtotal);

  // Meta Pixel Standard Event: InitiateCheckout (fires once per checkout visit)
  const trackedCheckoutRef = useRef(false);
  useEffect(() => {
    if (trackedCheckoutRef.current || items.length === 0) return;
    trackedCheckoutRef.current = true;
    trackMetaInitiateCheckout({
      contentIds: items.map((i) => i.productId),
      value: total,
      numItems: items.reduce((sum, i) => sum + i.quantity, 0),
      currency: "INR",
    });
  }, [items, total]);

  // Authentication & saved addresses state
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [savedAddresses, setSavedAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string | "new">("new");
  const [isCustomCity, setIsCustomCity] = useState(false);
  const [saveAddressToAccount, setSaveAddressToAccount] = useState(true);

  const [form, setForm] = useState<AddressForm>({
    fullName: "",
    email: "",
    phone: "",
    secondaryPhone: "",
    line1: "",
    line2: "",
    city: "",
    state: "",
    pincode: "",
    addressId: null,
    saveAddress: true,
  });

  const [loading, setLoading] = useState(false);
  const [loadingAddresses, setLoadingAddresses] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [emailSuggestion, setEmailSuggestion] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);

  // Email confirmation & OTP verification modal state
  const [loggedInUserEmail, setLoggedInUserEmail] = useState<string | null>(null);
  const [verifiedEmailsMap, setVerifiedEmailsMap] = useState<Record<string, string>>({});
  const [isEmailModalOpen, setIsEmailModalOpen] = useState(false);
  const [modalEmail, setModalEmail] = useState("");
  const [isEditingModalEmail, setIsEditingModalEmail] = useState(false);
  const [modalEmailError, setModalEmailError] = useState<string | null>(null);
  const [modalEmailSuggestion, setModalEmailSuggestion] = useState<string | null>(null);
  const [checkingOtpStatus, setCheckingOtpStatus] = useState(false);
  const [otpStep, setOtpStep] = useState<"confirm" | "otp">("confirm");
  const [otpChallengeToken, setOtpChallengeToken] = useState<string | null>(null);
  const [otpInput, setOtpInput] = useState("");
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [otpResendSeconds, setOtpResendSeconds] = useState(0);
  const [otpInfoMsg, setOtpInfoMsg] = useState<string | null>(null);

  // Available cities for the selected state
  const availableCities = form.state ? getCitiesForState(form.state) : [];

  // Check auth and load saved addresses on mount
  useEffect(() => {
    async function initUserAndAddresses() {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (user) {
          setIsLoggedIn(true);
          const userEmail = user.email || "";
          if (userEmail) {
            setLoggedInUserEmail(userEmail.trim().toLowerCase());
          }

          // Fetch user's saved addresses
          const { data: addresses } = await supabase
            .from("addresses")
            .select("*")
            .eq("user_id", user.id)
            .order("is_default", { ascending: false });

          const addressList = (addresses as Address[]) || [];
          setSavedAddresses(addressList);

          if (addressList.length > 0) {
            // Pick default address or first address
            const defaultAddr = addressList.find((a) => a.is_default) || addressList[0];
            const { secondaryPhone, cleanLine2 } = parseAddressMeta(defaultAddr.line2);
            setSelectedAddressId(defaultAddr.id);
            setForm({
              fullName: defaultAddr.full_name,
              email: userEmail,
              phone: defaultAddr.phone,
              secondaryPhone,
              line1: defaultAddr.line1,
              line2: cleanLine2,
              city: defaultAddr.city,
              state: defaultAddr.state,
              pincode: defaultAddr.pincode,
              addressId: defaultAddr.id,
              saveAddress: false,
            });
          } else {
            // No saved addresses yet, prefill user's email
            setForm((prev) => ({
              ...prev,
              email: userEmail,
              addressId: null,
              saveAddress: true,
            }));
            setSelectedAddressId("new");
          }
        } else {
          setIsLoggedIn(false);
          setSelectedAddressId("new");
        }
      } catch (err) {
        console.error("Error loading user addresses:", err);
      } finally {
        setLoadingAddresses(false);
      }
    }

    initUserAndAddresses();
  }, [supabase]);

  // Redirect if cart empty (in useEffect so it only runs on the client)
  useEffect(() => {
    if (items.length === 0) {
      router.replace("/cart");
    }
  }, [items.length, router]);

  if (items.length === 0) {
    return null;
  }

  function handleSelectSavedAddress(addr: Address) {
    const { secondaryPhone, cleanLine2 } = parseAddressMeta(addr.line2);
    setSelectedAddressId(addr.id);
    setIsCustomCity(false);
    setForm((prev) => ({
      ...prev,
      fullName: addr.full_name,
      phone: addr.phone,
      secondaryPhone,
      line1: addr.line1,
      line2: cleanLine2,
      city: addr.city,
      state: addr.state,
      pincode: addr.pincode,
      addressId: addr.id,
      saveAddress: false,
    }));
  }

  function handleAddNewAddressClick() {
    setSelectedAddressId("new");
    setIsCustomCity(false);
    setForm((prev) => ({
      ...prev,
      fullName: "",
      phone: "",
      secondaryPhone: "",
      line1: "",
      line2: "",
      city: "",
      state: "",
      pincode: "",
      addressId: null,
      saveAddress: true,
    }));
  }

  function handleChange(
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));

    if (name === "email") {
      setEmailError(null);
      const suggestion = suggestEmailCorrection(value);
      setEmailSuggestion(suggestion);
      const quality = value.trim() ? checkEmailQuality(value) : { ok: true };
      if (!quality.ok && quality.isDisposable) {
        setEmailError(quality.reason || "Disposable email addresses are not allowed.");
      }
    }
  }

  // Countdown timer for Resend OTP button
  useEffect(() => {
    if (otpResendSeconds <= 0) return;
    const t = setInterval(() => {
      setOtpResendSeconds((s) => (s > 1 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [otpResendSeconds]);

  async function refreshEmailVerificationStatus(targetEmail: string) {
    const clean = targetEmail.trim().toLowerCase();
    if (!clean) return;
    if (loggedInUserEmail && loggedInUserEmail === clean) return;
    if (verifiedEmailsMap[clean]) return;

    setCheckingOtpStatus(true);
    try {
      const res = await fetch(
        `/api/checkout/email-otp/status?email=${encodeURIComponent(clean)}`
      );
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.verified) {
        setVerifiedEmailsMap((prev) => ({ ...prev, [clean]: "cookie-verified" }));
      }
    } catch {
      // Ignore transient check errors
    } finally {
      setCheckingOtpStatus(false);
    }
  }

  async function handleEmailBlur() {
    const email = form.email.trim();
    if (!email) {
      setEmailError(null);
      setEmailSuggestion(null);
      return;
    }

    // 1. Instant client-side syntax check
    if (!isValidEmailFormat(email)) {
      setEmailError("Please enter a valid email address (e.g. name@gmail.com)");
      return;
    }

    // 2. Client-side typo suggestion
    const suggestion = suggestEmailCorrection(email);
    if (suggestion) {
      setEmailSuggestion(suggestion);
    }

    // 3. Background server-side validation (MX lookup for unknown / custom domains)
    try {
      const res = await fetch("/api/checkout/validate-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data) {
        if (!data.valid && data.reason) {
          setEmailError(data.reason);
        } else {
          setEmailError(null);
        }
        if (data.suggestion) {
          setEmailSuggestion(data.suggestion);
        }
      }
    } catch (err) {
      console.warn("Background email validation skipped:", err);
    }
  }

  function applyEmailSuggestion(corrected: string) {
    setForm((prev) => ({ ...prev, email: corrected }));
    setEmailSuggestion(null);
    setEmailError(null);
  }

  function handleStateChange(selectedState: string) {
    setForm((prev) => ({
      ...prev,
      state: selectedState,
      city: "",
    }));
    setIsCustomCity(false);
  }

  function handleCitySelectChange(val: string) {
    if (val === "__other__") {
      setIsCustomCity(true);
      setForm((prev) => ({ ...prev, city: "" }));
    } else {
      setIsCustomCity(false);
      setForm((prev) => ({ ...prev, city: val }));
    }
  }

  function handleInitiatePayment(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    try {
      // Basic client-side validation
      const emailTrimmed = form.email.trim();
      if (!emailTrimmed || !isValidEmailFormat(emailTrimmed)) {
        const emailInput = document.querySelector('input[name="email"]') as HTMLInputElement;
        emailInput?.focus();
        emailInput?.scrollIntoView({ behavior: "smooth", block: "center" });
        throw new Error("Please enter a valid email address (e.g. name@gmail.com).");
      }

      if (emailSuggestion) {
        const emailInput = document.querySelector('input[name="email"]') as HTMLInputElement;
        emailInput?.focus();
        emailInput?.scrollIntoView({ behavior: "smooth", block: "center" });
        throw new Error(`Did you mean "${emailSuggestion}"? Please tap "Fix Email" above or correct your spelling.`);
      }

      const quality = checkEmailQuality(emailTrimmed);
      if (!quality.ok) {
        const emailInput = document.querySelector('input[name="email"]') as HTMLInputElement;
        emailInput?.focus();
        emailInput?.scrollIntoView({ behavior: "smooth", block: "center" });
        throw new Error(quality.reason || "Please enter your real email address.");
      }

      if (emailError) {
        const emailInput = document.querySelector('input[name="email"]') as HTMLInputElement;
        emailInput?.focus();
        emailInput?.scrollIntoView({ behavior: "smooth", block: "center" });
        throw new Error(emailError);
      }
      if (!form.fullName.trim()) {
        throw new Error("Please enter your full name.");
      }
      const phoneErr = validatePhonePair(form.phone, form.secondaryPhone);
      if (phoneErr) {
        throw new Error(phoneErr);
      }
      if (!form.line1.trim()) {
        throw new Error("Please enter address line 1.");
      }
      if (!form.state) {
        throw new Error("Please select a state.");
      }
      if (!form.city) {
        throw new Error("Please select or enter your city.");
      }
      if (!form.pincode || form.pincode.length !== 6) {
        throw new Error("Please enter a valid 6-digit PIN code.");
      }

      // Open email confirmation / verification popup before payment
      setModalEmail(emailTrimmed);
      setIsEditingModalEmail(false);
      setModalEmailError(null);
      setModalEmailSuggestion(suggestEmailCorrection(emailTrimmed));
      setOtpStep("confirm");
      setOtpInput("");
      setOtpInfoMsg(null);
      setIsEmailModalOpen(true);
      void refreshEmailVerificationStatus(emailTrimmed);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Please complete all required fields.");
    }
  }

  function handleModalEmailChange(val: string) {
    setModalEmail(val);
    setModalEmailError(null);
    const suggestion = suggestEmailCorrection(val);
    setModalEmailSuggestion(suggestion);
  }

  function applyModalEmailSuggestion(suggestion: string) {
    setModalEmail(suggestion);
    setModalEmailSuggestion(null);
    setModalEmailError(null);
    setOtpStep("confirm");
    setOtpChallengeToken(null);
    setOtpInput("");
    setOtpResendSeconds(0);
    setOtpInfoMsg(null);
    setForm((prev) => ({ ...prev, email: suggestion }));
    void refreshEmailVerificationStatus(suggestion);
  }

  function handleSaveModalEmail() {
    const trimmed = modalEmail.trim();
    if (!trimmed || !isValidEmailFormat(trimmed)) {
      setModalEmailError("Please enter a valid email address (e.g. name@gmail.com).");
      return;
    }
    const quality = checkEmailQuality(trimmed);
    if (!quality.ok) {
      setModalEmailError(quality.reason || "Please enter your real email address.");
      return;
    }
    setForm((prev) => ({ ...prev, email: trimmed }));
    setIsEditingModalEmail(false);
    setModalEmailError(null);
    setOtpStep("confirm");
    setOtpChallengeToken(null);
    setOtpInput("");
    setOtpResendSeconds(0);
    setOtpInfoMsg(null);
    void refreshEmailVerificationStatus(trimmed);
  }

  const normalizedModalEmail = modalEmail.trim().toLowerCase();
  const isModalEmailVerified =
    (Boolean(loggedInUserEmail) && loggedInUserEmail === normalizedModalEmail) ||
    Boolean(verifiedEmailsMap[normalizedModalEmail]);

  async function handleSendOtpCode() {
    const finalEmail = modalEmail.trim();
    if (!finalEmail || !isValidEmailFormat(finalEmail)) {
      setModalEmailError("Please enter a valid email address.");
      return;
    }
    const quality = checkEmailQuality(finalEmail);
    if (!quality.ok) {
      setModalEmailError(quality.reason || "Please enter your real email address.");
      return;
    }
    if (modalEmailSuggestion) {
      setModalEmailError(`Did you mean "${modalEmailSuggestion}"? Please tap "Fix Email" or correct.`);
      return;
    }

    setIsEditingModalEmail(false);
    setModalEmailError(null);
    setOtpInfoMsg(null);
    setOtpSending(true);

    try {
      const res = await fetch("/api/checkout/email-otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: finalEmail,
          previousChallengeToken: otpChallengeToken,
        }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        if (typeof data.retryAfterSeconds === "number" && data.retryAfterSeconds > 0) {
          setOtpResendSeconds(data.retryAfterSeconds);
          setOtpStep("otp");
        }
        setModalEmailError(data.error || "Could not send verification code.");
        return;
      }

      if (data.alreadyVerified || data.bypassed) {
        const token = data.verificationToken || "cookie-verified";
        setVerifiedEmailsMap((prev) => ({
          ...prev,
          [finalEmail.toLowerCase()]: token,
        }));
        setIsEmailModalOpen(false);
        await executePayment(finalEmail, token);
        return;
      }

      setOtpChallengeToken(data.challengeToken || null);
      setOtpStep("otp");
      setOtpInput("");
      setOtpResendSeconds(45);
      setOtpInfoMsg(`6-digit code sent to ${finalEmail}. Check Inbox, Updates, or Spam.`);
    } catch {
      setModalEmailError("Network error while sending verification code. Please try again.");
    } finally {
      setOtpSending(false);
    }
  }

  async function handleVerifyOtpAndPay() {
    const finalEmail = modalEmail.trim();
    const cleanOtp = otpInput.trim().replace(/\s+/g, "");
    if (!/^\d{6}$/.test(cleanOtp)) {
      setModalEmailError("Please enter the 6-digit verification code.");
      return;
    }
    if (!otpChallengeToken) {
      setModalEmailError("Please request a verification code first.");
      return;
    }

    setModalEmailError(null);
    setOtpVerifying(true);
    try {
      const res = await fetch("/api/checkout/email-otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: finalEmail,
          otp: cleanOtp,
          challengeToken: otpChallengeToken,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.verified) {
        setModalEmailError(data.error || "Incorrect verification code.");
        return;
      }

      const token = data.verificationToken || "cookie-verified";
      setVerifiedEmailsMap((prev) => ({
        ...prev,
        [finalEmail.toLowerCase()]: token,
      }));
      setForm((prev) => ({ ...prev, email: finalEmail }));
      setIsEmailModalOpen(false);
      await executePayment(finalEmail, token);
    } catch {
      setModalEmailError("Network error verifying code. Please try again.");
    } finally {
      setOtpVerifying(false);
    }
  }

  async function handleConfirmAndPay() {
    const finalEmail = modalEmail.trim();
    if (!finalEmail || !isValidEmailFormat(finalEmail)) {
      setModalEmailError("Please enter a valid email address.");
      return;
    }
    const quality = checkEmailQuality(finalEmail);
    if (!quality.ok) {
      setModalEmailError(quality.reason || "Please enter your real email address.");
      return;
    }
    if (modalEmailSuggestion) {
      setModalEmailError(`Did you mean "${modalEmailSuggestion}"? Please tap "Fix" or correct.`);
      return;
    }

    setIsEditingModalEmail(false);
    if (!isModalEmailVerified) {
      if (otpStep === "otp") {
        await handleVerifyOtpAndPay();
      } else {
        await handleSendOtpCode();
      }
      return;
    }

    setForm((prev) => ({ ...prev, email: finalEmail }));
    setIsEmailModalOpen(false);
    await executePayment(finalEmail, verifiedEmailsMap[finalEmail.toLowerCase()]);
  }

  async function executePayment(
    confirmedEmail: string,
    verifiedTokenOverride?: string
  ) {
    setError(null);
    setLoading(true);

    try {
      // If user is logged in and entered a new address with save option enabled:
      let linkedAddressId = form.addressId;
      if (isLoggedIn && selectedAddressId === "new" && saveAddressToAccount) {
        try {
          const {
            data: { user },
          } = await supabase.auth.getUser();

          if (user) {
            const { data: newAddr } = await supabase
              .from("addresses")
              .insert({
                user_id: user.id,
                full_name: form.fullName.trim(),
                phone: normalizePhoneDigits(form.phone),
                line1: form.line1.trim(),
                line2: encodeAddressMeta("Home", form.line2, form.secondaryPhone),
                city: form.city.trim(),
                state: form.state.trim(),
                pincode: form.pincode.trim(),
                is_default: savedAddresses.length === 0,
              } as any)
              .select("id")
              .maybeSingle();

            if (newAddr && (newAddr as any).id) {
              linkedAddressId = (newAddr as any).id;
            }
          }
        } catch (saveErr) {
          console.warn("Could not save address to account:", saveErr);
        }
      }

      const orderAddressPayload = {
        fullName: form.fullName.trim(),
        full_name: form.fullName.trim(),
        email: confirmedEmail.trim(),
        phone: normalizePhoneDigits(form.phone),
        secondaryPhone: normalizePhoneDigits(form.secondaryPhone) || null,
        line1: form.line1.trim(),
        line2: form.line2.trim() || null,
        city: form.city.trim(),
        state: form.state.trim(),
        pincode: form.pincode.trim(),
        addressId: linkedAddressId || null,
        saveAddress: saveAddressToAccount,
      };

      // 1. Create Razorpay order on server
      const res = await fetch("/api/checkout/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: items.map((i) => ({
            variantId: i.variantId,
            productId: i.productId,
            name: i.name,
            size: i.size,
            color: i.color,
            price: i.price,
            quantity: i.quantity,
          })),
          subtotal,
          shippingFee,
          total,
          address: orderAddressPayload,
          emailVerificationToken:
            verifiedTokenOverride ||
            verifiedEmailsMap[confirmedEmail.trim().toLowerCase()] ||
            undefined,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to create order");
      }

      const orderData = await res.json();
      const activeOrderId = orderData.order_id || orderData.orderId;
      const activeKeyId =
        orderData.key_id ||
        orderData.keyId ||
        process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;

      // 2. Load Razorpay script and open checkout modal
      if (!(window as Window & { Razorpay?: unknown }).Razorpay) {
        await loadRazorpayScript();
      }

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const rzp = new (window as any).Razorpay({
        key: activeKeyId,
        amount: orderData.amount,
        currency: orderData.currency || "INR",
        order_id: activeOrderId,
        name: "6XTN",
        description: `Order — ${items.length} item${items.length > 1 ? "s" : ""}`,
        prefill: {
          name: form.fullName,
          email: confirmedEmail,
          contact: form.phone,
        },
        theme: { color: "#000000", backdrop_color: "#000000" },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          // Retry verify-payment up to 3 times — mobile Safari drops fetch on UPI app return
          const verifyPayload = JSON.stringify({
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature,
            items: items.map((i) => ({
              variantId: i.variantId,
              name: i.name,
              size: i.size,
              color: i.color,
              price: i.price,
              quantity: i.quantity,
            })),
            address: orderAddressPayload,
          });

          let verifyRes: Response | null = null;
          for (let attempt = 1; attempt <= 3; attempt++) {
            try {
              verifyRes = await fetch("/api/verify-payment", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: verifyPayload,
              });
              break; // success — stop retrying
            } catch (fetchErr) {
              console.warn(`[verify-payment] Attempt ${attempt}/3 failed:`, fetchErr);
              if (attempt < 3) await new Promise((r) => setTimeout(r, 1200 * attempt));
            }
          }

          if (!verifyRes) {
            // All 3 attempts failed — payment is captured by Razorpay; webhook will recover the order
            setError(
              "Your payment was received but we could not confirm it due to a network issue. " +
              "Your order will appear in a few minutes. If not, contact support with payment ID: " +
              response.razorpay_payment_id
            );
            setLoading(false);
            return;
          }

          const verifyData = await verifyRes.json().catch(() => ({}));

          if (verifyRes.ok && verifyData.success) {
            trackMetaPurchase({
              orderId:
                verifyData.orderId ||
                response.razorpay_order_id ||
                response.razorpay_payment_id,
              contentIds: items.map((i) => i.productId),
              value: total,
              numItems: items.reduce((sum, i) => sum + i.quantity, 0),
              currency: "INR",
            });
            clearCart();
            router.push("/order-success");
          } else {
            setError(
              verifyData.error ||
                "Payment signature verification failed. Please contact support."
            );
            setLoading(false);
          }
        },
        modal: {
          ondismiss: () => {
            setLoading(false);
          },
        },
      });

      // Handle payment failure event
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      rzp.on("payment.failed", (failedRes: any) => {
        console.warn("Razorpay payment failed / cancelled:", failedRes);
        setError(
          failedRes?.error?.description ||
            "Payment was cancelled or failed. Please try again or use another payment method."
        );
        setLoading(false);
      });

      rzp.open();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setLoading(false);
    }
  }

  const inputClass =
    "w-full bg-white/5 border border-white/10 px-4 py-3 text-white text-sm placeholder-white/20 focus:outline-none focus:border-white/40 transition-colors";
  const selectClass =
    "w-full bg-[#121212] border border-white/10 px-4 py-3 text-white text-sm focus:outline-none focus:border-white/40 transition-colors appearance-none cursor-pointer";
  const labelClass = "block text-xs uppercase tracking-widest text-white/40 mb-2";

  return (
    <>
      {/* Razorpay standard checkout script */}
      <Script
        src="https://checkout.razorpay.com/v1/checkout.js"
        strategy="lazyOnload"
      />

      <div className="min-h-screen pt-28 pb-32 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto">
        <div className="flex items-end justify-between mb-8 pb-4 border-b border-white/10">
          <div>
            <span className="text-[11px] uppercase tracking-widest text-white/40">
              6XTN Official Store
            </span>
            <h1 className="font-display text-4xl sm:text-5xl uppercase tracking-widest text-white mt-1">
              Checkout
            </h1>
          </div>
          <div className="hidden sm:flex items-center gap-2 text-xs uppercase tracking-widest text-white/40">
            <ShieldCheck className="w-4 h-4 text-white" />
            <span>SSL Encrypted Checkout</span>
          </div>
        </div>

        {/* Guest vs Logged in Status Banner */}
        {!isLoggedIn && (
          <div className="mb-8 p-4 bg-white/[0.03] border border-white/10 flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-3">
              <Mail className="w-4 h-4 text-white/60" />
              <p className="text-xs text-white/70">
                Checking out as Guest. Have an account?
              </p>
            </div>
            <Link
              href="/login?redirect=/checkout"
              className="text-xs uppercase tracking-widest text-white font-bold underline hover:text-white/80 transition-colors flex items-center gap-1"
            >
              Sign In to use saved addresses <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        )}

        <form onSubmit={handleInitiatePayment}>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
            {/* ── Delivery Address Section ─────────────────────────── */}
            <div className="lg:col-span-2 space-y-8">
              {/* Saved Addresses Selector (for logged-in users with saved addresses) */}
              {isLoggedIn && savedAddresses.length > 0 && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-lg uppercase tracking-widest text-white flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-white/60" />
                      Saved Delivery Addresses
                    </h2>
                    <button
                      type="button"
                      onClick={handleAddNewAddressClick}
                      className={`text-xs uppercase tracking-widest px-3 py-1.5 border transition-all flex items-center gap-1.5 ${
                        selectedAddressId === "new"
                          ? "border-white bg-white text-black font-bold"
                          : "border-white/20 text-white/60 hover:border-white/40 hover:text-white"
                      }`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add New Address
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {savedAddresses.map((addr) => {
                      const isSelected = selectedAddressId === addr.id;
                      const { tag: addrTag, secondaryPhone, cleanLine2 } = parseAddressMeta(addr.line2);

                      return (
                        <div
                          key={addr.id}
                          onClick={() => handleSelectSavedAddress(addr)}
                          className={`p-4 border cursor-pointer relative transition-all ${
                            isSelected
                              ? "border-white bg-white/[0.06] shadow-sm"
                              : "border-white/10 hover:border-white/30 bg-white/[0.01]"
                          }`}
                        >
                          <div className="flex items-start justify-between mb-2">
                            <span className="text-sm font-bold text-white uppercase tracking-wider">
                              {addr.full_name}
                            </span>
                            <div className="flex items-center gap-1.5">
                              {addrTag && (
                                <span className="text-[9px] uppercase tracking-widest font-bold text-white/80 border border-white/20 bg-white/5 px-1.5 py-0.5">
                                  {addrTag}
                                </span>
                              )}
                              {addr.is_default && (
                                <span className="text-[9px] uppercase tracking-widest font-bold text-black bg-white px-1.5 py-0.5">
                                  Default
                                </span>
                              )}
                            </div>
                          </div>
                          <p className="text-white/60 text-xs leading-relaxed">
                            {addr.line1}
                            {cleanLine2 ? `, ${cleanLine2}` : ""}
                            <br />
                            {addr.city}, {addr.state} — {addr.pincode}
                          </p>
                          <div className="text-white/40 text-[11px] mt-2 font-mono space-y-0.5">
                            <p>Primary: {addr.phone}</p>
                            {secondaryPhone && <p>Secondary: {secondaryPhone}</p>}
                          </div>

                          {isSelected && (
                            <div className="mt-3 pt-2 border-t border-white/10 flex items-center gap-1.5 text-[11px] uppercase tracking-widest text-white font-bold">
                              <CheckCircle2 className="w-3.5 h-3.5 text-white" />
                              Delivering to this address
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Delivery Details Form */}
              <div className="space-y-5 pt-2">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-xl uppercase tracking-widest text-white/90">
                    {selectedAddressId === "new"
                      ? "Delivery Details"
                      : "Recipient & Contact Details"}
                  </h2>
                  {selectedAddressId !== "new" && (
                    <span className="text-xs text-white/40">
                      Using selected address above
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Email Section (Mail) */}
                  <div className="sm:col-span-2">
                    <label className={labelClass}>
                      Email Address *{" "}
                      <span className="text-white/20 normal-case">
                        (Order confirmation & tracking updates will be sent here)
                      </span>
                    </label>
                    <div className="relative">
                      <input
                        type="email"
                        name="email"
                        required
                        value={form.email}
                        onChange={handleChange}
                        onBlur={handleEmailBlur}
                        className={cn(
                          inputClass,
                          (emailError || emailSuggestion) && "border-amber-500/60 focus:border-amber-400"
                        )}
                        placeholder="your.email@example.com"
                      />
                      <Mail className="w-4 h-4 text-white/30 absolute right-3 top-3.5 pointer-events-none" />
                    </div>

                    {/* Instant Typo Suggestion Chip */}
                    {emailSuggestion && (
                      <div className="mt-2.5 p-2.5 bg-amber-500/10 border border-amber-500/30 rounded flex items-center justify-between gap-2 text-xs text-amber-200">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                          <span className="truncate">
                            Did you mean <strong className="text-white underline">{emailSuggestion}</strong>?
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => applyEmailSuggestion(emailSuggestion)}
                          className="px-2.5 py-1 bg-amber-400 hover:bg-amber-300 text-black font-bold uppercase tracking-wider text-[10px] rounded transition-colors shrink-0 cursor-pointer"
                        >
                          Fix Email
                        </button>
                      </div>
                    )}

                    {/* Invalid Format / MX Record Error */}
                    {emailError && !emailSuggestion && (
                      <p className="mt-2 text-xs text-red-400 flex items-center gap-1.5 leading-snug">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0 text-red-400" />
                        <span>{emailError}</span>
                      </p>
                    )}
                  </div>

                  {/* Full Name */}
                  <div className="sm:col-span-2">
                    <label className={labelClass}>Full Name *</label>
                    <input
                      name="fullName"
                      required
                      value={form.fullName}
                      onChange={handleChange}
                      className={inputClass}
                      placeholder="Recipient full name"
                    />
                  </div>

                  {/* Primary Phone */}
                  <div className="sm:col-span-1">
                    <label className={labelClass}>Primary Phone Number *</label>
                    <input
                      name="phone"
                      type="tel"
                      required
                      pattern="[0-9]{10}"
                      maxLength={10}
                      value={form.phone}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          phone: e.target.value.replace(/\D/g, "").slice(0, 10),
                        }))
                      }
                      className={inputClass}
                      placeholder="10-digit primary mobile"
                    />
                  </div>

                  {/* Secondary Phone */}
                  <div className="sm:col-span-1">
                    <label className={labelClass}>Secondary / Alternative Phone *</label>
                    <input
                      name="secondaryPhone"
                      type="tel"
                      required
                      pattern="[0-9]{10}"
                      maxLength={10}
                      value={form.secondaryPhone}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          secondaryPhone: e.target.value.replace(/\D/g, "").slice(0, 10),
                        }))
                      }
                      className={inputClass}
                      placeholder="10-digit alternate mobile"
                    />
                    {form.phone &&
                      form.secondaryPhone &&
                      normalizePhoneDigits(form.phone) === normalizePhoneDigits(form.secondaryPhone) && (
                        <p className="mt-1.5 text-xs text-red-400">
                          Primary and secondary phone numbers cannot be the same.
                        </p>
                      )}
                  </div>

                  {/* Address Line 1 */}
                  <div className="sm:col-span-2">
                    <label className={labelClass}>
                      Address Line 1 *{" "}
                      <span className="text-white/20 normal-case">
                        (Flat, House No., Building, Street)
                      </span>
                    </label>
                    <input
                      name="line1"
                      required
                      value={form.line1}
                      onChange={handleChange}
                      className={inputClass}
                      placeholder="e.g. Flat 402, Lotus Residency, 12th Cross Road"
                    />
                  </div>

                  {/* Address Line 2 */}
                  <div className="sm:col-span-2">
                    <label className={labelClass}>
                      Address Line 2{" "}
                      <span className="text-white/20 normal-case">
                        (Area, Colony, Landmark — Optional)
                      </span>
                    </label>
                    <input
                      name="line2"
                      value={form.line2}
                      onChange={handleChange}
                      className={inputClass}
                      placeholder="e.g. Near HDFC Bank, Koramangala"
                    />
                  </div>

                  {/* State Dropdown */}
                  <div>
                    <label className={labelClass}>State / UT *</label>
                    <select
                      name="state"
                      required
                      value={form.state}
                      onChange={(e) => handleStateChange(e.target.value)}
                      className={selectClass}
                    >
                      <option value="">Select State</option>
                      {INDIAN_STATES.map((state) => (
                        <option key={state} value={state}>
                          {state}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* City Dropdown */}
                  <div>
                    <label className={labelClass}>City *</label>
                    {!isCustomCity ? (
                      <select
                        name="city"
                        required
                        disabled={!form.state}
                        value={form.city}
                        onChange={(e) => handleCitySelectChange(e.target.value)}
                        className={`${selectClass} ${
                          !form.state ? "opacity-40 cursor-not-allowed" : ""
                        }`}
                      >
                        <option value="">
                          {!form.state ? "Select State First" : "Select City"}
                        </option>
                        {availableCities.map((city) => (
                          <option key={city} value={city}>
                            {city}
                          </option>
                        ))}
                        {form.state && (
                          <option value="__other__">+ Other (Enter Manually)</option>
                        )}
                      </select>
                    ) : (
                      <div className="space-y-2">
                        <input
                          name="city"
                          required
                          autoFocus
                          value={form.city}
                          onChange={handleChange}
                          className={inputClass}
                          placeholder="Enter your city name"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setIsCustomCity(false);
                            setForm((prev) => ({ ...prev, city: "" }));
                          }}
                          className="text-[10px] uppercase tracking-widest text-white/40 hover:text-white underline"
                        >
                          ← Back to city dropdown
                        </button>
                      </div>
                    )}
                  </div>

                  {/* PIN Code */}
                  <div className="sm:col-span-2 sm:max-w-[50%]">
                    <label className={labelClass}>PIN Code *</label>
                    <input
                      name="pincode"
                      required
                      pattern="[0-9]{6}"
                      maxLength={6}
                      value={form.pincode}
                      onChange={handleChange}
                      className={inputClass}
                      placeholder="6-digit postal code (e.g. 560034)"
                    />
                  </div>

                  {/* Save to account checkbox (for logged-in users adding new address) */}
                  {isLoggedIn && selectedAddressId === "new" && (
                    <div className="sm:col-span-2 pt-2">
                      <label className="flex items-center gap-3 cursor-pointer group">
                        <input
                          type="checkbox"
                          checked={saveAddressToAccount}
                          onChange={(e) => setSaveAddressToAccount(e.target.checked)}
                          className="w-4 h-4 rounded border-white/20 bg-white/5 accent-white cursor-pointer"
                        />
                        <span className="text-xs text-white/70 group-hover:text-white transition-colors">
                          Save this address to my 6XTN account for future orders
                        </span>
                      </label>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* ── Order Summary ────────────────────────────── */}
            <div className="lg:col-span-1">
              <div className="border border-white/10 p-6 sticky top-28 bg-white/[0.02]">
                <h2 className="font-display text-xl uppercase tracking-widest mb-6 text-white">
                  Order Summary
                </h2>

                {/* Items */}
                <div className="space-y-3 mb-6 max-h-60 overflow-y-auto pr-1">
                  {items.map((item) => (
                    <div
                      key={item.variantId}
                      className="flex justify-between text-sm text-white/70"
                    >
                      <span className="flex-1 mr-2 flex items-center min-w-0">
                        <span className="truncate">{item.name} × {item.quantity}</span>
                        <span className="ml-1.5 text-white/50 text-xs shrink-0 font-medium">
                          ({item.size})
                        </span>
                      </span>
                      <span className="font-medium text-white shrink-0">
                        INR {(item.price * item.quantity).toLocaleString("en-IN")}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Free Delivery incentive banner */}
                {isFreeShipping ? (
                  <div className="mb-4 p-2.5 bg-green-950/40 border border-green-500/30 text-green-400 text-xs flex items-center justify-between">
                    <span>✓ FREE Delivery Unlocked!</span>
                    <span className="font-mono font-bold">SAVE ₹99</span>
                  </div>
                ) : (
                  <div className="mb-4 p-2.5 bg-white/5 border border-white/10 text-white/70 text-xs flex items-center justify-between">
                    <span>
                      Add <strong className="text-white">INR {amountNeededForFreeShipping.toLocaleString("en-IN")}</strong> more for <strong className="text-white">FREE Delivery</strong>
                    </span>
                    <span className="text-[10px] text-white/40 uppercase tracking-widest">(Above ₹2,000)</span>
                  </div>
                )}

                <div className="space-y-2 text-sm border-t border-white/10 pt-4 mb-6">
                  <div className="flex justify-between text-white/60">
                    <span>Subtotal</span>
                    <span>INR {subtotal.toLocaleString("en-IN")}</span>
                  </div>
                  <div className="flex justify-between text-white/60">
                    <span>Delivery</span>
                    <span className={cn("font-display font-medium", isFreeShipping ? "text-green-400 font-bold" : "text-white")}>
                      {isFreeShipping ? "FREE" : `INR ${shippingFee}`}
                    </span>
                  </div>
                  <div className="flex justify-between font-bold text-base pt-3 border-t border-white/10 text-white">
                    <span>Total Due</span>
                    <span>INR {total.toLocaleString("en-IN")}</span>
                  </div>
                </div>

                {/* ── Smart Pre-Payment Email Review Banner ── */}
                <div className="mb-4 p-3 bg-white/[0.03] border border-white/10 rounded">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Mail className="w-4 h-4 text-white/50 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-[10px] uppercase tracking-wider text-white/40">
                          Updates & receipt will be sent to
                        </p>
                        <p className="text-xs font-semibold text-white truncate">
                          {form.email.trim() ? (
                            form.email.trim()
                          ) : (
                            <span className="text-white/30 italic">No email entered yet</span>
                          )}
                        </p>
                      </div>
                    </div>
                    {form.email.trim() && (
                      <button
                        type="button"
                        onClick={() => {
                          const emailInput = document.querySelector('input[name="email"]') as HTMLInputElement;
                          if (emailInput) {
                            emailInput.focus();
                            emailInput.scrollIntoView({ behavior: "smooth", block: "center" });
                          }
                        }}
                        className="text-[11px] font-medium text-white/60 hover:text-white underline underline-offset-2 shrink-0 cursor-pointer uppercase tracking-wider"
                      >
                        Edit
                      </button>
                    )}
                  </div>
                </div>

                {error && (
                  <p className="text-red-400 text-xs text-center py-2.5 px-3 mb-4 bg-red-400/10 border border-red-400/20 leading-relaxed">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="flex items-center justify-center gap-2 w-full bg-white text-black h-14 font-display text-sm uppercase tracking-widest hover:bg-white/90 disabled:opacity-50 disabled:cursor-not-allowed transition-all font-bold"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-5 w-5 animate-spin" />
                      <span>Processing…</span>
                    </>
                  ) : (
                    `Pay INR ${total.toLocaleString("en-IN")}`
                  )}
                </button>

                <div className="mt-4 pt-4 border-t border-white/10 space-y-1.5 text-center">
                  <p className="text-[11px] uppercase tracking-widest text-white/40 flex items-center justify-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-white/50" />
                    Secured by Razorpay
                  </p>
                  <p className="text-[10px] text-white/30">
                    Supports UPI, Credit/Debit Cards, NetBanking, Wallets
                  </p>
                </div>
              </div>
            </div>
          </div>
        </form>
      </div>

      {/* ── Pre-Payment Email Confirmation Modal ── */}
      {isEmailModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget && !loading) {
              setIsEmailModalOpen(false);
            }
          }}
        >
          <div className="relative w-full max-w-md bg-[#0e0e0e] border border-white/20 p-6 sm:p-7 shadow-2xl">
            {/* Close Button */}
            <button
              type="button"
              disabled={loading}
              onClick={() => setIsEmailModalOpen(false)}
              className="absolute top-4 right-4 p-1.5 text-white/50 hover:text-white disabled:opacity-30 transition-colors cursor-pointer"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Header */}
            <div className="flex items-center gap-3 mb-4">
              <div className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center shrink-0">
                <Mail className="w-4 h-4 text-white" />
              </div>
              <div>
                <h3 className="font-display text-sm uppercase tracking-widest text-white font-bold">
                  Confirm Your Email
                </h3>
                <p className="text-[11px] text-white/40 tracking-wider">
                  Important for your order & tracking
                </p>
              </div>
            </div>

            <p className="text-xs text-white/70 leading-relaxed mb-4">
              Your order confirmation receipt, payment receipt, and live tracking updates will be delivered to:
            </p>

            {/* Email Display / Inline Edit Box */}
            <div className="mb-5 p-4 bg-white/[0.04] border border-white/15 rounded">
              {isEditingModalEmail ? (
                <div className="space-y-2.5">
                  <label className="text-[10px] uppercase tracking-wider text-white/50 font-bold block">
                    Correct Your Email Address:
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="email"
                      value={modalEmail}
                      onChange={(e) => handleModalEmailChange(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleSaveModalEmail();
                        }
                      }}
                      autoFocus
                      className="flex-1 bg-black border border-white/40 text-white text-xs px-3 py-2.5 rounded focus:border-white focus:outline-none"
                      placeholder="e.g. name@gmail.com"
                    />
                    <button
                      type="button"
                      onClick={handleSaveModalEmail}
                      className="px-3.5 py-2.5 bg-white text-black text-xs font-bold uppercase tracking-wider rounded hover:bg-white/90 shrink-0 cursor-pointer"
                    >
                      Save
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="text-[10px] uppercase tracking-widest text-white/40">
                        Recipient Email
                      </span>
                      {isModalEmailVerified && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-[9px] font-bold uppercase tracking-wider text-emerald-300">
                          <CheckCircle2 className="w-2.5 h-2.5" />
                          Verified
                        </span>
                      )}
                    </div>
                    <span className="font-mono text-sm font-bold text-white break-all">
                      {modalEmail}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsEditingModalEmail(true)}
                    className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-white/60 hover:text-white underline underline-offset-2 shrink-0 cursor-pointer py-1 px-2"
                  >
                    <Pencil className="w-3 h-3" />
                    Edit
                  </button>
                </div>
              )}

              {/* OTP Input Step for Unverified Guest Emails */}
              {!isModalEmailVerified && otpStep === "otp" && !isEditingModalEmail && (
                <div className="mt-4 pt-3.5 border-t border-white/10 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="checkout-email-otp"
                      className="text-[10px] uppercase tracking-widest text-white/60 font-bold"
                    >
                      Enter 6-Digit Code
                    </label>
                    <button
                      type="button"
                      disabled={otpSending || otpResendSeconds > 0}
                      onClick={handleSendOtpCode}
                      className="text-[11px] font-mono uppercase tracking-wider text-white/60 hover:text-white disabled:text-white/30 underline underline-offset-2 cursor-pointer disabled:cursor-not-allowed"
                    >
                      {otpSending
                        ? "Sending..."
                        : otpResendSeconds > 0
                        ? `Resend in ${otpResendSeconds}s`
                        : "Resend Code"}
                    </button>
                  </div>
                  <input
                    id="checkout-email-otp"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    value={otpInput}
                    onChange={(e) => {
                      setOtpInput(e.target.value.replace(/\D/g, "").slice(0, 6));
                      setModalEmailError(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void handleVerifyOtpAndPay();
                      }
                    }}
                    placeholder="••••••"
                    autoFocus
                    className="w-full h-11 bg-black border border-white/35 focus:border-white text-center font-mono text-lg tracking-[0.45em] font-bold text-white rounded focus:outline-none"
                  />
                  {otpInfoMsg && (
                    <p className="text-[11px] text-white/55 leading-relaxed">
                      {otpInfoMsg}
                    </p>
                  )}
                </div>
              )}

              {/* Typo Suggestion inside modal */}
              {modalEmailSuggestion && (
                <div className="mt-3 p-2.5 bg-amber-500/10 border border-amber-500/30 rounded flex items-center justify-between gap-2 text-xs text-amber-200">
                  <span className="truncate text-[11px]">
                    Did you mean <strong className="text-white underline">{modalEmailSuggestion}</strong>?
                  </span>
                  <button
                    type="button"
                    onClick={() => applyModalEmailSuggestion(modalEmailSuggestion)}
                    className="px-2.5 py-1 bg-amber-400 hover:bg-amber-300 text-black font-bold uppercase text-[9px] rounded shrink-0 cursor-pointer"
                  >
                    Fix Email
                  </button>
                </div>
              )}

              {/* Modal Email Error */}
              {modalEmailError && (
                <p className="mt-2 text-xs text-red-400 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 text-red-400" />
                  <span>{modalEmailError}</span>
                </p>
              )}
            </div>

            {/* Actions */}
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handleConfirmAndPay}
                disabled={loading || otpSending || otpVerifying || checkingOtpStatus}
                className="w-full bg-white text-black h-12 font-display text-xs uppercase tracking-widest font-bold hover:bg-white/90 disabled:opacity-50 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading || otpSending || otpVerifying || checkingOtpStatus ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>
                      {otpSending
                        ? "Sending Code…"
                        : otpVerifying
                        ? "Verifying…"
                        : checkingOtpStatus
                        ? "Checking Email…"
                        : "Opening Payment…"}
                    </span>
                  </>
                ) : isModalEmailVerified ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Confirm & Pay INR {total.toLocaleString("en-IN")}</span>
                  </>
                ) : otpStep === "otp" ? (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>Verify & Pay INR {total.toLocaleString("en-IN")}</span>
                  </>
                ) : (
                  <>
                    <Mail className="w-4 h-4" />
                    <span>Verify Email & Continue</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={() => setIsEmailModalOpen(false)}
                className="w-full text-center text-xs uppercase tracking-wider text-white/40 hover:text-white py-2 transition-colors disabled:opacity-30 cursor-pointer"
              >
                Back to Details
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function loadRazorpayScript(): Promise<void> {
  return new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve();
    document.body.appendChild(script);
  });
}
