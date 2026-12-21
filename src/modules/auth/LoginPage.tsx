import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Eye, EyeOff, Lock, Mail, ShieldCheck } from 'lucide-react';
import { cn } from '../../utils/cn';

type PortalRole = 'internal' | 'candidate' | 'client';
type AuthStep = 'signin' | 'otp';

const VALID_EMAIL = 'tarasankar.d@2com.com';
const VALID_PASSWORD = '12345678';
const VALID_OTP = '000000';

const PORTAL_TABS: ReadonlyArray<{ id: PortalRole; label: string; heading: string }> = [
  { id: 'internal', label: 'Internal login', heading: 'Sign In As Internal User' },
  { id: 'candidate', label: 'Candidate Login', heading: 'Sign In As Candidate' },
  { id: 'client', label: 'Client Login', heading: 'Sign In As Client' },
];

const maskEmail = (email: string) => {
  const [local = '', domain = ''] = email.trim().split('@');
  if (!domain) return email;
  const visible = local.slice(0, 1);
  return `${visible}*****@${domain}`;
};

interface LoginPageProps {
  onAuthenticated: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onAuthenticated }) => {
  const [portal, setPortal] = useState<PortalRole>('internal');
  const [step, setStep] = useState<AuthStep>('signin');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [signInError, setSignInError] = useState<string | null>(null);
  const [forgotNotice, setForgotNotice] = useState<string | null>(null);

  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [resendSeconds, setResendSeconds] = useState(30);
  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (step !== 'otp' || resendSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setResendSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [step, resendSeconds]);

  useEffect(() => {
    if (step === 'otp') {
      otpRefs.current[0]?.focus();
    }
  }, [step]);

  const activePortal = PORTAL_TABS.find((t) => t.id === portal) ?? PORTAL_TABS[0];

  const handleSignInSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setForgotNotice(null);
    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail || !password) {
      setSignInError('Please enter both your work email and password.');
      return;
    }
    if (normalizedEmail !== VALID_EMAIL || password !== VALID_PASSWORD) {
      setSignInError('Invalid email or password. Please check your credentials and try again.');
      return;
    }

    setSignInError(null);
    setOtpDigits(['', '', '', '', '', '']);
    setOtpError(null);
    setResendSeconds(30);
    setStep('otp');
  };

  const handleOtpChange = (index: number, rawValue: string) => {
    const cleaned = rawValue.replace(/\D/g, '');
    if (!cleaned) {
      setOtpDigits((prev) => {
        const next = [...prev];
        next[index] = '';
        return next;
      });
      return;
    }

    // Handle paste or multi-digit input
    if (cleaned.length > 1) {
      const chars = cleaned.slice(0, 6).split('');
      setOtpDigits((prev) => {
        const next = [...prev];
        chars.forEach((ch, offset) => {
          if (index + offset < 6) next[index + offset] = ch;
        });
        return next;
      });
      const focusIdx = Math.min(index + chars.length, 5);
      otpRefs.current[focusIdx]?.focus();
      setOtpError(null);
      return;
    }

    setOtpDigits((prev) => {
      const next = [...prev];
      next[index] = cleaned;
      return next;
    });
    setOtpError(null);
    if (index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const code = otpDigits.join('');
    if (code.length < 6) {
      setOtpError('Please enter all 6 digits of the verification code.');
      return;
    }
    if (code !== VALID_OTP) {
      setOtpError('Invalid OTP code. Please enter the 6-digit verification code.');
      return;
    }

    setOtpError(null);
    onAuthenticated();
  };

  const handleResendOtp = () => {
    if (resendSeconds > 0) return;
    setOtpDigits(['', '', '', '', '', '']);
    setOtpError(null);
    setResendSeconds(30);
    otpRefs.current[0]?.focus();
  };

  const portalSwitcher = (
    <div className="w-full grid grid-cols-3 p-1 rounded-xl bg-slate-100/80 border border-slate-200/80 shadow-2xs">
      {PORTAL_TABS.map((tab) => {
        const active = portal === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setPortal(tab.id);
              setSignInError(null);
            }}
            className={cn(
              'py-2 px-2 rounded-lg text-xs text-center transition-all duration-200 cursor-pointer whitespace-nowrap',
              active
                ? 'bg-white text-[#1642c7] font-semibold shadow-xs'
                : 'text-slate-600 hover:text-slate-900 font-medium'
            )}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="min-h-screen bg-white text-slate-900 flex flex-col lg:flex-row relative overflow-hidden">
      {/* Left Hero Panel — flush edge-to-edge on top, left, and bottom */}
      <section className="relative w-full lg:w-[48%] min-h-[26rem] lg:min-h-screen overflow-hidden bg-gradient-to-br from-[#f6f9ff] via-[#ecf3ff] to-[#dfecff] p-8 sm:p-12 flex flex-col justify-between shrink-0 border-b lg:border-b-0 lg:border-r border-blue-100/70">
        {/* Minimal rotating/drifting sphere graphics */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          {/* Large top-right icy sphere */}
          <div className="cc-sphere-orbit absolute -top-20 -right-12 w-[28rem] h-[28rem] rounded-full">
            <div className="w-full h-full rounded-full bg-gradient-to-br from-white/90 via-[#d8e8ff]/75 to-[#c1daff]/60 shadow-[inset_-12px_-16px_40px_rgba(37,99,235,0.08)]" />
          </div>

          {/* Mid-right vibrant royal-blue sphere */}
          <div className="cc-sphere-orbit-reverse absolute top-[34%] right-[14%] w-[12rem] h-[12rem] rounded-full">
            <div className="w-full h-full rounded-full bg-gradient-to-br from-[#7eaaff] via-[#4f86f7] to-[#2c62e8] opacity-80 blur-[1px]" />
          </div>

          {/* Bottom-right soft blue sphere */}
          <div className="cc-sphere-drift absolute -bottom-24 -right-10 w-[24rem] h-[24rem] rounded-full bg-gradient-to-tl from-[#bed7ff]/85 via-[#d8e8ff]/80 to-white/60" />

          {/* Left edge subtle blue accent orb */}
          <div className="cc-sphere-drift absolute top-[44%] -left-16 w-[8rem] h-[12rem] rounded-full bg-[#4f86f7]/45 blur-md" />
        </div>

        {/* Brand Logo */}
        <div className="relative z-10 flex items-center gap-3">
          <img
            src={`${import.meta.env.BASE_URL}assets/2coms.png`}
            alt="2COMS"
            className="h-12 w-auto object-contain select-none"
            draggable={false}
          />
          <span className="text-2xl font-extrabold tracking-tight text-slate-900">
            2COMS<sup className="text-[11px] font-bold ml-0.5">™</sup>
          </span>
        </div>

        {/* Hero Copy */}
        <div className="relative z-10 space-y-6 mt-12">
          <div className="space-y-3.5 max-w-md">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-700">
              Human Resource Management
            </p>
            <h1 className="text-4xl sm:text-[2.85rem] font-extrabold leading-[1.08] tracking-tight text-[#1a49db]">
              Your people.
              <br />
              One workspace.
            </h1>
            <p className="text-sm sm:text-[15px] text-slate-600 leading-relaxed max-w-sm">
              Manage candidates, onboard new hires, and take care of everyday HR in one place.
            </p>
          </div>

          <div className="pt-4 border-t border-slate-300/60 flex flex-wrap items-center gap-2.5 text-xs font-medium text-slate-600">
            <span>Recruitment</span>
            <span className="text-blue-400">•</span>
            <span>Onboarding</span>
            <span className="text-blue-400">•</span>
            <span>Employee management</span>
          </div>
        </div>
      </section>

      {/* Right Auth Panel */}
      <section className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 sm:px-12 py-10 overflow-hidden">
        {/* Subtle floating spheres on right side */}
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="cc-sphere-drift absolute -top-16 right-[10%] w-52 h-52 rounded-full bg-gradient-to-br from-[#e8f1ff]/70 to-[#dbeafe]/35 blur-xs" />
          <div className="cc-sphere-drift absolute bottom-8 left-[8%] w-40 h-40 rounded-full bg-gradient-to-tr from-[#eff6ff]/80 to-[#dbeafe]/40 blur-xs" />
          <div className="cc-sphere-orbit-reverse absolute bottom-[18%] right-[6%] w-24 h-24 rounded-full bg-gradient-to-br from-[#93c5fd]/25 to-[#3b82f6]/15 blur-[2px]" />
        </div>

        <div className="relative z-10 w-full max-w-[27.5rem] space-y-7">
          {step === 'signin' && portalSwitcher}

          {step === 'signin' ? (
            <form key="signin-form" onSubmit={handleSignInSubmit} className="cc-anim-fade-up space-y-5">
              <div className="space-y-3">
                <div className="w-11 h-11 rounded-xl bg-[#eef4ff] border border-blue-100 text-[#1642c7] flex items-center justify-center shadow-2xs">
                  <Lock className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-[1.7rem] font-bold tracking-tight text-slate-900">
                    {activePortal.heading}
                  </h2>
                  <p className="text-sm text-slate-500 mt-1">
                    Use your work email to access 2COMS Connect.
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                {/* Email */}
                <div>
                  <label htmlFor="login-email" className="block text-[13px] font-semibold text-slate-800 mb-1.5">
                    Email
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="login-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setSignInError(null);
                      }}
                      placeholder="Enter your work email"
                      className="w-full h-12 pl-10 pr-4 rounded-xl border border-slate-200 bg-white/95 text-[15px] text-slate-900 placeholder:text-slate-400 outline-none focus:border-[#1642c7] focus:ring-3 focus:ring-[#1642c7]/15 transition-all"
                    />
                  </div>
                </div>

                {/* Password */}
                <div>
                  <label htmlFor="login-password" className="block text-[13px] font-semibold text-slate-800 mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        setSignInError(null);
                      }}
                      placeholder="Enter your password"
                      className="w-full h-12 pl-10 pr-11 rounded-xl border border-slate-200 bg-white/95 text-[15px] text-slate-900 placeholder:text-slate-400 outline-none focus:border-[#1642c7] focus:ring-3 focus:ring-[#1642c7]/15 transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <div className="flex justify-end mt-2">
                    <button
                      type="button"
                      onClick={() =>
                        setForgotNotice('Please contact your 2COMS IT administrator to reset your password.')
                      }
                      className="text-xs font-semibold text-[#1642c7] hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>
                </div>
              </div>

              {forgotNotice && (
                <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5">
                  {forgotNotice}
                </p>
              )}

              {signInError && (
                <p role="alert" className="text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5">
                  {signInError}
                </p>
              )}

              <button
                type="submit"
                className="w-full h-12 rounded-xl bg-[#1642c7] hover:bg-[#1237a8] active:scale-[0.99] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm hover:shadow-md transition-all cursor-pointer"
              >
                <span>Sign In &amp; Send OTP</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          ) : (
            <form key="otp-form" onSubmit={handleOtpSubmit} className="cc-anim-fade-up space-y-5">
              <div className="space-y-3">
                <div className="w-11 h-11 rounded-xl bg-[#eef4ff] border border-blue-100 text-[#1642c7] flex items-center justify-center shadow-2xs">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-[1.7rem] font-bold tracking-tight text-slate-900">
                    Verify your identity
                  </h2>
                  <p className="text-sm text-slate-500 mt-1">
                    We&apos;ve sent a 6-digit verification code to your registered email.
                  </p>
                  <p className="text-sm font-bold text-slate-900 mt-1">
                    {maskEmail(email || VALID_EMAIL)}
                  </p>
                </div>
              </div>

              {/* 6-digit OTP boxes */}
              <div className="space-y-3">
                <div className="grid grid-cols-6 gap-3">
                  {otpDigits.map((digit, index) => (
                    <input
                      key={index}
                      ref={(el) => {
                        otpRefs.current[index] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      aria-label={`OTP digit ${index + 1}`}
                      value={digit}
                      placeholder="–"
                      onChange={(e) => handleOtpChange(index, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(index, e)}
                      className={cn(
                        'h-14 w-full rounded-xl border text-center text-lg font-semibold outline-none transition-all',
                        'placeholder:text-slate-400',
                        digit
                          ? 'border-[#1642c7] bg-blue-50/35 text-slate-900'
                          : 'border-slate-200 bg-white/95 text-slate-900',
                        'focus:border-[#1642c7] focus:ring-3 focus:ring-[#1642c7]/15'
                      )}
                    />
                  ))}
                </div>

                <div className="text-xs text-slate-500">
                  Didn&apos;t receive the code?{' '}
                  {resendSeconds > 0 ? (
                    <span className="font-semibold text-[#1642c7]">
                      Resend OTP in 00:{String(resendSeconds).padStart(2, '0')}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={handleResendOtp}
                      className="font-semibold text-[#1642c7] hover:underline cursor-pointer"
                    >
                      Resend OTP
                    </button>
                  )}
                </div>
              </div>

              {otpError && (
                <p role="alert" className="text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5">
                  {otpError}
                </p>
              )}

              <button
                type="submit"
                className="w-full h-12 rounded-xl bg-[#1642c7] hover:bg-[#1237a8] active:scale-[0.99] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm hover:shadow-md transition-all cursor-pointer"
              >
                <span>Verify &amp; Continue</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => {
                    setStep('signin');
                    setOtpError(null);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1642c7] hover:underline cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Sign In</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </section>
    </div>
  );
};
