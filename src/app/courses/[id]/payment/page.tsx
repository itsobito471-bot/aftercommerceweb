'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import Navbar from '@/components/landing/Navbar';
import MascotLoader from '@/components/common/MascotLoader';
import { 
  getPublicCoursePreview, 
  getUserToken, 
  getUserProfile, 
  enrollInCourse,
  validateReferralCode
} from '@/services/userApi';

type PaymentMethod = 'upi' | 'card' | 'netbanking' | 'sandbox';
type PaymentStep = 'checkout' | 'processing' | 'success' | 'error';

function CoursePaymentContent() {
  const params = useParams();
  const router = useRouter();
  const courseId = (params?.id as string) || '';

  const [loading, setLoading] = useState(true);
  const [courseData, setCourseData] = useState<any>(null);
  const [userProfile, setUserProfile] = useState<any>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [paymentStep, setPaymentStep] = useState<PaymentStep>('checkout');
  const [isAlreadyEnrolled, setIsAlreadyEnrolled] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [orderReceipt, setOrderReceipt] = useState<any>(null);

  // Form Fields for Payment
  const [upiId, setUpiId] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [cardName, setCardName] = useState('');
  const [selectedBank, setSelectedBank] = useState('HDFC');
  const [copiedOrderId, setCopiedOrderId] = useState(false);

  // Referral & Coupon Code States
  const searchParams = useSearchParams();
  const [referralCodeInput, setReferralCodeInput] = useState('');
  const [isValidatingCode, setIsValidatingCode] = useState(false);
  const [referralError, setReferralError] = useState<string | null>(null);
  const [appliedReferral, setAppliedReferral] = useState<{
    code: string;
    discount_percentage: number;
    referrer_name: string;
  } | null>(null);

  // Check URL query for referral ref
  useEffect(() => {
    const urlRef = searchParams?.get('ref') || searchParams?.get('referral');
    if (urlRef && !appliedReferral) {
      setReferralCodeInput(urlRef.toUpperCase());
      validateReferralCode(urlRef.toUpperCase())
        .then((res) => {
          if (res?.success && res.data?.valid) {
            setAppliedReferral({
              code: res.data.code,
              discount_percentage: res.data.discount_percentage,
              referrer_name: res.data.referrer_name
            });
          }
        })
        .catch(() => {});
    }
  }, [searchParams]);

  // Apply Referral Code Handler
  const handleApplyReferral = async () => {
    if (!referralCodeInput.trim()) return;
    try {
      setIsValidatingCode(true);
      setReferralError(null);
      const res = await validateReferralCode(referralCodeInput.trim());
      if (res?.success && res.data?.valid) {
        setAppliedReferral({
          code: res.data.code,
          discount_percentage: res.data.discount_percentage,
          referrer_name: res.data.referrer_name
        });
      } else {
        setReferralError('Invalid or expired referral code.');
      }
    } catch (err: any) {
      setReferralError(err.response?.data?.message || 'Invalid or expired referral code.');
    } finally {
      setIsValidatingCode(false);
    }
  };

  const handleRemoveReferral = () => {
    setAppliedReferral(null);
    setReferralCodeInput('');
    setReferralError(null);
  };

  // Verification & Auth check on mount
  useEffect(() => {
    if (!courseId) return;

    let isMounted = true;
    const token = getUserToken();

    // If user is not logged in, redirect them to onboarding/login with courseId saved
    if (!token) {
      router.replace(`/onboarding?courseId=${courseId}&redirect=payment`);
      return;
    }

    async function loadData() {
      try {
        setLoading(true);
        const [courseRes, userRes] = await Promise.all([
          getPublicCoursePreview(courseId).catch(() => null),
          getUserProfile().catch(() => null)
        ]);

        if (!isMounted) return;

        if (userRes && userRes.success && userRes.user) {
          setUserProfile(userRes.user);
          setCardName(userRes.user.name || '');
        } else {
          // Token is stale or invalid
          router.replace(`/onboarding?courseId=${courseId}&redirect=payment`);
          return;
        }

        if (courseRes && courseRes.success && courseRes.data) {
          setCourseData(courseRes.data);
          // If already actively enrolled, immediately redirect directly to the course curriculum!
          if (courseRes.is_enrolled) {
            router.replace(`/learn/${courseId}?alreadyEnrolled=true`);
            return;
          }
        } else {
          setErrorMessage(courseRes?.message || 'Unable to retrieve course details for checkout.');
          setPaymentStep('error');
        }
      } catch (err: any) {
        if (isMounted) {
          setErrorMessage(err.message || 'Payment pipeline initialization error.');
          setPaymentStep('error');
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadData();

    return () => {
      isMounted = false;
    };
  }, [courseId, router]);

  // Pricing calculations
  const regularPrice = courseData?.pricing?.regular_price ?? courseData?.price ?? 0;
  const discountedPrice = courseData?.pricing?.discounted_price ?? null;
  const basePrice = discountedPrice !== null && discountedPrice > 0 ? discountedPrice : regularPrice;
  const hasCourseDiscount = discountedPrice !== null && regularPrice > discountedPrice;

  // Referral Discount calculation
  const referralDiscountAmount = appliedReferral
    ? Math.round(basePrice * (appliedReferral.discount_percentage / 100))
    : 0;
  const finalPrice = Math.max(0, basePrice - referralDiscountAmount);
  const hasDiscount = hasCourseDiscount || referralDiscountAmount > 0;

  // Process Payment Execution
  const handleProcessPayment = async () => {
    setPaymentStep('processing');
    setErrorMessage(null);

    try {
      // Simulate realistic payment gateway handshake (1.2s)
      await new Promise(resolve => setTimeout(resolve, 1200));

      const mockOrderId = `ORD_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`;
      const mockPaymentId = `PAY_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`;

      const res = await enrollInCourse(courseId, {
        order_id: mockOrderId,
        payment_id: mockPaymentId,
        payment_method: paymentMethod,
        amount: finalPrice,
        referral_code: appliedReferral ? appliedReferral.code : undefined
      });

      if (res && res.success) {
        setOrderReceipt(res.order || {
          gateway_order_id: mockOrderId,
          gateway_payment_id: mockPaymentId,
          amount: finalPrice
        });
        setPaymentStep('success');
      } else {
        setErrorMessage(res?.message || 'Payment confirmation failed. Your card or wallet was not charged.');
        setPaymentStep('error');
      }
    } catch (err: any) {
      console.error('Payment error:', err);
      const serverMsg = err.response?.data?.message || err.message || 'Payment gateway connection interrupted.';
      setErrorMessage(serverMsg);
      setPaymentStep('error');
    }
  };

  // Backup status checker (in case user paid or had network timeout)
  const handleVerifyExistingPayment = async () => {
    setLoading(true);
    try {
      const res = await getPublicCoursePreview(courseId);
      if (res && res.success && res.is_enrolled) {
        setPaymentStep('success');
        setOrderReceipt({
          gateway_order_id: 'VERIFIED_ON_LEDGER',
          gateway_payment_id: 'CONFIRMED_ACTIVE',
          amount: finalPrice
        });
      } else {
        alert('No confirmed payment ledger found for this course yet. Please retry the checkout.');
        setPaymentStep('checkout');
      }
    } catch {
      alert('Could not contact verification service. Please retry checkout.');
    } finally {
      setLoading(false);
    }
  };

  const copyOrderIdToClipboard = () => {
    const id = orderReceipt?.gateway_order_id || courseId;
    navigator.clipboard?.writeText(id);
    setCopiedOrderId(true);
    setTimeout(() => setCopiedOrderId(false), 2000);
  };

  return (
    <div className="min-h-screen bg-[#F8F9FC] text-slate-800 font-['Poppins',sans-serif] selection:bg-blue-600 selection:text-white pb-24 relative">
      {/* ── SIGNATURE DOTTED MATRIX BACKGROUND (MATCHING LANDING PAGE) ── */}
      <div 
        className="fixed inset-0 pointer-events-none z-0"
        style={{
          backgroundImage: 'radial-gradient(rgba(30, 41, 59, 0.22) 1.2px, transparent 1.2px)',
          backgroundSize: '28px 28px',
          backgroundColor: '#F8F9FC'
        }}
      />

      <Navbar />

      <main className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 sm:pt-28 lg:pt-32 pb-16 sm:pb-24">
        {/* Breadcrumb Navigation */}
        <div className="flex items-center gap-2 mb-6 text-xs sm:text-sm font-medium text-slate-500">
          <Link href="/courses" className="hover:text-[#2B4788] transition-colors">
            Courses
          </Link>
          <span>/</span>
          <Link href={`/courses/${courseId}/preview`} className="hover:text-[#2B4788] transition-colors truncate max-w-[200px]">
            {courseData?.title || 'Preview'}
          </Link>
          <span>/</span>
          <span className="text-slate-900 font-semibold">Secure Checkout</span>
        </div>

        {/* Loading Gateway State */}
        {loading && (
          <div className="py-20 flex flex-col items-center justify-center">
            <MascotLoader 
              variant="processing" 
              size="md" 
              title="Initializing Secure Payment Gateway" 
              subtitle="Establishing encrypted link to banking settlement node..."
            />
          </div>
        )}

        {/* ════════════════════════════════════════════════════════════════
            STEP 1: CHECKOUT & PAYMENT METHOD SELECTOR
           ════════════════════════════════════════════════════════════════ */}
        {!loading && paymentStep === 'checkout' && courseData && (
          <div className="space-y-8 animate-in fade-in duration-300">
            {/* Header Title */}
            <div className="text-center max-w-xl mx-auto">
              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-mono text-[11px] font-bold uppercase tracking-wider mb-2.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span>256-Bit SSL Encrypted Checkout</span>
              </div>
              <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-slate-900 tracking-tight">
                Complete Your Course Enrollment
              </h1>
              <p className="mt-1.5 text-xs sm:text-sm text-slate-600">
                Please complete your payment of <strong className="text-slate-900">{finalPrice > 0 ? `₹${finalPrice.toLocaleString()}` : '₹0'}</strong> to activate your student portal, curriculum notes, and learning units.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Left Column: Payment Methods (7 Cols) */}
              <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-slate-900">
                    Select Payment Method
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Choose your preferred secure payment instrument
                  </p>
                </div>

                {/* Method Tabs */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('upi')}
                    className={`p-3 rounded-2xl border text-center transition-all cursor-pointer ${
                      paymentMethod === 'upi'
                        ? 'border-[#2B4788] bg-blue-50/60 shadow-xs text-[#2B4788] font-bold ring-2 ring-[#2B4788]/10'
                        : 'border-slate-200 hover:border-slate-300 text-slate-700 bg-white'
                    }`}
                  >
                    <div className="text-xl mb-1">📱</div>
                    <span className="block text-xs">UPI / QR</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('card')}
                    className={`p-3 rounded-2xl border text-center transition-all cursor-pointer ${
                      paymentMethod === 'card'
                        ? 'border-[#2B4788] bg-blue-50/60 shadow-xs text-[#2B4788] font-bold ring-2 ring-[#2B4788]/10'
                        : 'border-slate-200 hover:border-slate-300 text-slate-700 bg-white'
                    }`}
                  >
                    <div className="text-xl mb-1">💳</div>
                    <span className="block text-xs">Card</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('netbanking')}
                    className={`p-3 rounded-2xl border text-center transition-all cursor-pointer ${
                      paymentMethod === 'netbanking'
                        ? 'border-[#2B4788] bg-blue-50/60 shadow-xs text-[#2B4788] font-bold ring-2 ring-[#2B4788]/10'
                        : 'border-slate-200 hover:border-slate-300 text-slate-700 bg-white'
                    }`}
                  >
                    <div className="text-xl mb-1">🏛️</div>
                    <span className="block text-xs">Net Banking</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('sandbox')}
                    className={`p-3 rounded-2xl border text-center transition-all cursor-pointer ${
                      paymentMethod === 'sandbox'
                        ? 'border-[#2B4788] bg-blue-50/60 shadow-xs text-[#2B4788] font-bold ring-2 ring-[#2B4788]/10'
                        : 'border-slate-200 hover:border-slate-300 text-slate-700 bg-white'
                    }`}
                  >
                    <div className="text-xl mb-1">⚡</div>
                    <span className="block text-xs">Test / Instant</span>
                  </button>
                </div>

                {/* METHOD 1: UPI / QR Code */}
                {paymentMethod === 'upi' && (
                  <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200/90 space-y-4 animate-in fade-in duration-200">
                    <div className="flex flex-col sm:flex-row items-center gap-5">
                      {/* Stylized QR Code Box */}
                      <div className="w-36 h-36 bg-white rounded-2xl border-2 border-slate-300 p-2.5 flex flex-col items-center justify-between shadow-xs shrink-0">
                        <div className="w-full h-full bg-slate-900 rounded-lg p-2 flex flex-col items-center justify-center text-white text-center">
                          <span className="text-[10px] font-mono text-emerald-400 font-bold uppercase tracking-wider">
                            SCAN TO PAY
                          </span>
                          <span className="text-2xl mt-1">📱</span>
                          <span className="text-[11px] font-bold font-mono text-amber-300 mt-1">
                            ₹{finalPrice.toLocaleString()}
                          </span>
                        </div>
                      </div>

                      <div className="text-center sm:text-left space-y-1.5 flex-1">
                        <div className="flex items-center justify-center sm:justify-start gap-2">
                          <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold uppercase">
                            Zero Fee
                          </span>
                          <span className="text-xs font-mono text-slate-400">
                            Instant Verification
                          </span>
                        </div>
                        <h3 className="text-sm font-bold text-slate-900">
                          Scan QR with any UPI App
                        </h3>
                        <p className="text-xs text-slate-500 leading-relaxed">
                          Open Google Pay, PhonePe, Paytm, or BHIM UPI on your phone to scan and complete payment immediately.
                        </p>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-200">
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        Or enter UPI ID / VPA
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={upiId}
                          onChange={(e) => setUpiId(e.target.value)}
                          placeholder="e.g. mobile@upi or username@okhdfcbank"
                          className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2B4788]/20 focus:border-[#2B4788]"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* METHOD 2: Credit / Debit Card */}
                {paymentMethod === 'card' && (
                  <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200/90 space-y-3.5 animate-in fade-in duration-200">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Card Number
                      </label>
                      <input
                        type="text"
                        maxLength={19}
                        value={cardNumber}
                        onChange={(e) => {
                          const v = e.target.value.replace(/\D/g, '').slice(0, 16);
                          const formatted = v.match(/.{1,4}/g)?.join(' ') || v;
                          setCardNumber(formatted);
                        }}
                        placeholder="4532 8923 1102 9942"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2B4788]/20 focus:border-[#2B4788]"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Expiry (MM/YY)
                        </label>
                        <input
                          type="text"
                          maxLength={5}
                          value={cardExpiry}
                          onChange={(e) => {
                            let v = e.target.value.replace(/\D/g, '').slice(0, 4);
                            if (v.length >= 3) v = `${v.slice(0, 2)}/${v.slice(2)}`;
                            setCardExpiry(v);
                          }}
                          placeholder="08/29"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2B4788]/20 focus:border-[#2B4788]"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          CVV / CVC
                        </label>
                        <input
                          type="password"
                          maxLength={4}
                          value={cardCvv}
                          onChange={(e) => setCardCvv(e.target.value.replace(/\D/g, '').slice(0, 4))}
                          placeholder="•••"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2B4788]/20 focus:border-[#2B4788]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Cardholder Name
                      </label>
                      <input
                        type="text"
                        value={cardName}
                        onChange={(e) => setCardName(e.target.value)}
                        placeholder="Name as printed on card"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2B4788]/20 focus:border-[#2B4788]"
                      />
                    </div>
                  </div>
                )}

                {/* METHOD 3: Net Banking */}
                {paymentMethod === 'netbanking' && (
                  <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200/90 space-y-4 animate-in fade-in duration-200">
                    <span className="block text-xs font-bold text-slate-700">
                      Popular Indian Banks
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {['HDFC', 'ICICI', 'SBI', 'Axis Bank', 'Kotak', 'Others'].map((b) => (
                        <button
                          key={b}
                          type="button"
                          onClick={() => setSelectedBank(b)}
                          className={`p-2.5 rounded-xl border text-xs font-bold transition-all text-center cursor-pointer ${
                            selectedBank === b
                              ? 'border-[#2B4788] bg-blue-50 text-[#2B4788]'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                          }`}
                        >
                          {b}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* METHOD 4: Test / Instant Sandbox */}
                {paymentMethod === 'sandbox' && (
                  <div className="p-5 rounded-2xl bg-blue-50/70 border border-blue-200 space-y-2 animate-in fade-in duration-200">
                    <div className="flex items-center gap-2 text-xs font-bold text-[#2B4788]">
                      <span>⚡</span>
                      <span>Instant Sandbox Verification Mode</span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      This environment enables immediate simulation of approved banking clearance. Clicking the payment button will instantly allocate your student seat and generate your enrollment credentials.
                    </p>
                  </div>
                )}

                {/* Action CTA */}
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={handleProcessPayment}
                    className="w-full py-4 px-6 rounded-2xl bg-gradient-to-r from-[#FF7D47] to-[#FF6B35] hover:from-[#ff8c5a] hover:to-[#ff7642] text-white font-extrabold text-sm sm:text-base shadow-lg hover:shadow-orange-500/25 transition-all transform active:scale-[0.99] cursor-pointer flex items-center justify-center gap-2"
                  >
                    <span>Authorize & Pay {finalPrice > 0 ? `₹${finalPrice.toLocaleString()}` : 'Free'}</span>
                    <span>→</span>
                  </button>

                  <p className="text-[11px] text-center text-slate-400 mt-3 font-mono">
                    🛡️ By confirming, you agree to course terms and immediate curriculum clearance.
                  </p>
                </div>
              </div>

              {/* Right Column: Order Summary Card (5 Cols) */}
              <div className="lg:col-span-5 sticky top-24 space-y-4">
                <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-7 shadow-sm space-y-5">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 font-bold">
                      ORDER SUMMARY
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-mono text-[10px] font-bold">
                      VERIFIED ENROLLMENT
                    </span>
                  </div>

                  {/* Course Details */}
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-bold text-[#2B4788] uppercase tracking-wider">
                      {courseData?.category_id?.name || 'COMMERCE CAREER TRACK'}
                    </span>
                    <h3 className="text-lg font-extrabold text-slate-900 leading-snug">
                      {courseData?.title}
                    </h3>
                    <p className="text-xs text-slate-500 line-clamp-2">
                      {courseData?.description?.replace(/<[^>]+>/g, '').trim()}
                    </p>
                  </div>

                  {/* Referral / Promo Code Input */}
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
                    <label className="block text-xs font-bold text-slate-700">
                      Have a Referral Code?
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={referralCodeInput}
                        onChange={(e) => setReferralCodeInput(e.target.value.toUpperCase())}
                        placeholder="e.g. AC-ADIL-7X9P"
                        disabled={appliedReferral !== null}
                        className="flex-1 px-3 py-2 rounded-xl border border-slate-300 font-mono text-xs uppercase focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                      {appliedReferral ? (
                        <button
                          type="button"
                          onClick={handleRemoveReferral}
                          className="px-3 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-xs cursor-pointer"
                        >
                          Remove
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={handleApplyReferral}
                          disabled={isValidatingCode || !referralCodeInput.trim()}
                          className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs disabled:opacity-50 cursor-pointer"
                        >
                          {isValidatingCode ? 'Checking...' : 'Apply'}
                        </button>
                      )}
                    </div>

                    {referralError && (
                      <p className="text-[11px] font-semibold text-red-500">
                        ⚠️ {referralError}
                      </p>
                    )}

                    {appliedReferral && (
                      <div className="p-2 rounded-lg bg-emerald-100/80 border border-emerald-300 text-[11px] font-semibold text-emerald-800 flex items-center justify-between">
                        <span>
                          🎉 <strong>{appliedReferral.discount_percentage}% Referral Discount</strong> from {appliedReferral.referrer_name}!
                        </span>
                        <span className="font-mono text-emerald-700">✓ Applied</span>
                      </div>
                    )}
                  </div>

                  {/* Pricing Breakdown */}
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-2 text-xs">
                    <div className="flex justify-between text-slate-600">
                      <span>Curriculum Base Fee</span>
                      <span>₹{regularPrice.toLocaleString()}</span>
                    </div>

                    {hasCourseDiscount && (
                      <div className="flex justify-between text-emerald-600 font-medium">
                        <span>Course Subsidy</span>
                        <span>- ₹{(regularPrice - basePrice).toLocaleString()}</span>
                      </div>
                    )}

                    {referralDiscountAmount > 0 && (
                      <div className="flex justify-between text-emerald-600 font-bold">
                        <span>Referral Partner Discount ({appliedReferral?.discount_percentage}%)</span>
                        <span>- ₹{referralDiscountAmount.toLocaleString()}</span>
                      </div>
                    )}

                    <div className="flex justify-between text-slate-600">
                      <span>GST (18% Included)</span>
                      <span>₹{Math.round(finalPrice * 0.18).toLocaleString()}</span>
                    </div>

                    <div className="pt-2 border-t border-slate-200 flex justify-between text-sm font-bold text-slate-900">
                      <span>Total Amount Payable</span>
                      <span className="text-base text-[#1A1A2E] font-mono">
                        {finalPrice > 0 ? `₹${finalPrice.toLocaleString()}` : 'Free'}
                      </span>
                    </div>
                  </div>

                  {/* Student Details */}
                  <div className="p-3.5 rounded-xl border border-blue-100 bg-blue-50/50 flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-[#2B4788] text-white text-xs font-bold flex items-center justify-center shrink-0">
                      {userProfile?.name ? userProfile.name.slice(0, 2).toUpperCase() : 'ST'}
                    </div>
                    <div className="min-w-0">
                      <span className="block text-xs font-bold text-slate-900 truncate">
                        {userProfile?.name || 'Student Candidate'}
                      </span>
                      <span className="block text-[11px] text-slate-500 font-mono truncate">
                        {userProfile?.email}
                      </span>
                    </div>
                  </div>

                  {/* Trust Badges */}
                  <div className="space-y-2 pt-2 text-[11px] text-slate-500">
                    <div className="flex items-center gap-2">
                      <span className="text-emerald-500 font-bold">✓</span>
                      <span>Instant LMS & sandbox credentials issued</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-emerald-500 font-bold">✓</span>
                      <span>Official Accredited Course Completion Certificate</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-emerald-500 font-bold">✓</span>
                      <span>7-Day satisfaction guarantee & support</span>
                    </div>
                  </div>
                </div>

                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => router.push(`/courses/${courseId}/preview`)}
                    className="text-xs font-bold text-slate-500 hover:text-slate-800 transition-colors"
                  >
                    ← Review Syllabus Details First
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ════════════════════════════════════════════════════════════════
            STEP 2: PROCESSING & RECEIVING PAYMENT
           ════════════════════════════════════════════════════════════════ */}
        {paymentStep === 'processing' && (
          <div className="py-16 text-center max-w-lg mx-auto bg-white rounded-3xl border border-slate-200 p-8 sm:p-10 shadow-xl animate-in zoom-in-95 duration-200">
            <MascotLoader 
              variant="receiving" 
              size="lg" 
              title="Receiving Payment & Allocating Seat" 
              subtitle="Please do not refresh or close this window while we verify your banking authorization and provision your active course portal..."
            />
            <div className="mt-4 p-3 bg-slate-50 rounded-xl font-mono text-[11px] text-slate-400">
              TLS 1.3 SECURE TRANSACTION PROTOCOL • ZERO TRANSACTION LOSS
            </div>
          </div>
        )}

        {/* ════════════════════════════════════════════════════════════════
            STEP 3: SUCCESS CELEBRATION & RECEIPT / ALREADY ENROLLED
           ════════════════════════════════════════════════════════════════ */}
        {paymentStep === 'success' && (
          <div className="py-10 sm:py-14 text-center max-w-2xl mx-auto bg-white rounded-3xl border border-slate-200 p-8 sm:p-12 shadow-xl space-y-6 animate-in zoom-in-95 duration-200">
            {isAlreadyEnrolled ? (
              <>
                <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  ACTIVE ENROLLMENT CONFIRMED
                </div>

                <MascotLoader 
                  variant="success" 
                  size="lg" 
                  title="You Have Already Enrolled!" 
                  subtitle={`Welcome back${userProfile?.name ? `, ${userProfile.name}` : ''}! You are already enrolled in this course. Please continue your learning journey right where you left off.`}
                  showBadge={false}
                />

                {/* Course Details Card */}
                <div className="p-6 rounded-2xl bg-gradient-to-br from-slate-50 to-blue-50/30 border border-slate-200 text-left space-y-3 max-w-lg mx-auto">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-blue-100 text-blue-800">
                      {courseData?.category_id?.name || courseData?.category || 'Professional Curriculum'}
                    </span>
                    <span className="text-xs font-bold text-emerald-600 flex items-center gap-1">
                      ✓ Active Access
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-slate-900 leading-snug">
                    {courseData?.title}
                  </h3>

                  <p className="text-xs text-slate-500">
                    Instructor: <span className="font-medium text-slate-700">{courseData?.instructor_name || 'Senior Mentor'}</span>
                  </p>

                  <div className="pt-2 border-t border-slate-200/80 space-y-1 text-xs text-slate-600">
                    <div className="flex items-center gap-2">
                      <span className="text-emerald-500 font-bold">✓</span>
                      <span>Full access to all video lectures, syllabus & practical labs</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-emerald-500 font-bold">✓</span>
                      <span>Your learning progress & certificates are safely saved</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => router.push(`/learn/${courseId}`)}
                    className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-gradient-to-r from-[#2B4788] to-[#1E3494] hover:opacity-95 text-white font-extrabold text-sm shadow-lg hover:shadow-xl transition-all cursor-pointer"
                  >
                    Continue Learning Course →
                  </button>

                  <button
                    type="button"
                    onClick={() => router.push('/dashboard')}
                    className="w-full sm:w-auto px-5 py-3 rounded-xl bg-white border border-slate-200 hover:border-slate-300 text-slate-700 text-xs font-bold transition-all cursor-pointer"
                  >
                    Go to Student Dashboard
                  </button>
                </div>

                <div>
                  <button
                    type="button"
                    onClick={() => router.push('/courses')}
                    className="text-xs text-slate-400 hover:text-slate-600 transition-colors"
                  >
                    ← Browse Other Available Courses
                  </button>
                </div>
              </>
            ) : (
              <>
                <MascotLoader 
                  variant="success" 
                  size="lg" 
                  title="Welcome to the Cohort!" 
                  subtitle={`Your payment was successfully approved. You are now actively enrolled in ${courseData?.title || 'your course'} with full curriculum and sandbox rights.`}
                  showBadge={true}
                />

                {/* Official Order Receipt */}
                <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 text-left font-mono text-xs space-y-2.5 max-w-lg mx-auto">
                  <div className="flex justify-between items-center text-slate-500">
                    <span>ORDER REFERENCE:</span>
                    <span className="font-bold text-slate-900">{orderReceipt?.gateway_order_id || `ORD_${Date.now()}`}</span>
                  </div>
                  <div className="flex justify-between items-center text-slate-500">
                    <span>PAYMENT ID:</span>
                    <span className="text-slate-800">{orderReceipt?.gateway_payment_id || `PAY_${Date.now()}`}</span>
                  </div>
                  <div className="flex justify-between items-center text-slate-500">
                    <span>ADMISSION STATUS:</span>
                    <span className="font-bold text-emerald-600">ACTIVE STUDENT</span>
                  </div>
                  <div className="flex justify-between items-center text-slate-500">
                    <span>VALIDITY:</span>
                    <span className="text-slate-800">
                      {courseData?.validity_days ? `${courseData.validity_days} Days Access` : '365 Days Access'}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => router.push(`/learn/${courseId}`)}
                    className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-gradient-to-r from-[#2B4788] to-[#1E3494] hover:opacity-95 text-white font-extrabold text-sm shadow-lg hover:shadow-xl transition-all cursor-pointer"
                  >
                    Launch Course Curriculum →
                  </button>

                  <button
                    type="button"
                    onClick={copyOrderIdToClipboard}
                    className="w-full sm:w-auto px-5 py-3 rounded-xl bg-white border border-slate-200 hover:border-slate-300 text-slate-700 text-xs font-bold transition-all cursor-pointer"
                  >
                    {copiedOrderId ? '✓ Copied Reference' : 'Copy Reference ID'}
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {/* ════════════════════════════════════════════════════════════════
            STEP 4: BACKUP & ERROR RECOVERY SCREEN
           ════════════════════════════════════════════════════════════════ */}
        {paymentStep === 'error' && (
          <div className="py-12 sm:py-16 text-center max-w-xl mx-auto bg-white rounded-3xl border border-red-200 p-8 sm:p-12 shadow-xl space-y-6 animate-in zoom-in-95 duration-200">
            <div className="w-16 h-16 mx-auto rounded-full bg-red-50 border-4 border-red-100 flex items-center justify-center text-3xl text-red-500">
              ⚠️
            </div>

            <div className="space-y-1.5">
              <span className="inline-block px-3.5 py-1 rounded-full bg-red-100 text-red-800 text-xs font-bold uppercase tracking-wider">
                Transaction Interrupted
              </span>
              <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
                Payment Was Not Completed
              </h2>
              <p className="text-xs sm:text-sm text-red-600 max-w-md mx-auto leading-relaxed">
                {errorMessage || 'Your payment attempt could not be verified by the banking network.'}
              </p>
            </div>

            {/* Error Diagnostics / Recovery Panel */}
            <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 text-left text-xs text-amber-900 space-y-1.5 leading-relaxed">
              <span className="font-bold block">Backup System Advisory:</span>
              <p>
                1. If your account was debited, click <strong>"Check Payment Status"</strong> below to sync your transaction ledger.
              </p>
              <p>
                2. If the request timed out, you may safely retry with the instant checkout mode.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setPaymentStep('checkout')}
                className="w-full sm:w-auto px-6 py-3 rounded-xl bg-[#2B4788] hover:bg-[#1E3494] text-white text-xs font-bold shadow-md transition-all cursor-pointer"
              >
                Retry Payment
              </button>

              <button
                type="button"
                onClick={handleVerifyExistingPayment}
                className="w-full sm:w-auto px-6 py-3 rounded-xl bg-white border border-slate-300 hover:border-slate-400 text-slate-700 text-xs font-bold shadow-xs transition-all cursor-pointer"
              >
                Check Payment Status
              </button>

              <button
                type="button"
                onClick={() => router.push(`/courses/${courseId}/preview`)}
                className="w-full sm:w-auto px-5 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-bold transition-all cursor-pointer"
              >
                Cancel & Exit
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default function CoursePaymentPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center p-6 text-slate-800">
          <MascotLoader
            variant="loading"
            size="md"
            title="Initializing Secure Checkout"
            subtitle="Connecting to encrypted payment gateway..."
            showBadge={true}
          />
        </div>
      }
    >
      <CoursePaymentContent />
    </Suspense>
  );
}
