import { useState } from "react";
import { Link } from "wouter";
import { LogOut, Search, Menu, ShoppingBag, X, Phone, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/_core/hooks/useAuth";
import { startLogin } from "@/const";
import { trpc } from "@/lib/trpc";

export function Navbar() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authTab, setAuthTab] = useState<"phone" | "google">("phone");
  const [phoneMode, setPhoneMode] = useState<"login" | "register">("login");

  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [projectName, setProjectName] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const { user, isAuthenticated, logout } = useAuth();
  const isAdmin = user?.email?.toLowerCase() === "dawoodrababh2008@gmail.com";
  const accountQuery = trpc.seller.loginWithAccount.useQuery(undefined, { enabled: isAuthenticated, retry: false });
  const applicationQuery = trpc.seller.myApplication.useQuery(undefined, { enabled: isAuthenticated, retry: false });

  const phoneLoginMutation = trpc.seller.phoneLogin.useMutation({
    onSuccess: (data) => {
      if (data.accessToken) {
        sessionStorage.setItem("sellerToken", data.accessToken);
      }
      setIsAuthModalOpen(false);
      window.location.reload();
    },
    onError: (err) => {
      setErrorMsg(err.message || "تعذر تسجيل الدخول بالرقم");
    },
  });

  const phoneRegisterMutation = trpc.seller.phoneRegister.useMutation({
    onSuccess: () => {
      setSuccessMsg("تم إرسال طلب متجرك بنجاح! بعد موافقة الإدارة ستتمكن من الدخول بالرقم وكلمة السر.");
      setPhoneMode("login");
      setPassword("");
    },
    onError: (err) => {
      setErrorMsg(err.message || "تعذر إرسال الطلب، تأكد من البيانات");
    },
  });

  const openAuthModal = () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setAuthTab("phone");
    setIsAuthModalOpen(true);
  };

  const handleGoogleLogin = () => {
    setIsAuthModalOpen(false);
    startLogin();
  };

  const handlePhoneSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!phone.trim() || phone.trim().length < 8) {
      setErrorMsg("يرجى إدخال رقم هاتف صحيح (مثال: 07XXXXXXXX).");
      return;
    }
    if (!password || password.length < 4) {
      setErrorMsg("يرجى إدخال كلمة سر واضحة يسهل تذكرها.");
      return;
    }
    if (phoneMode === "register" && !projectName.trim()) {
      setErrorMsg("يرجى إدخال اسم المتجر.");
      return;
    }

    if (phoneMode === "login") {
      phoneLoginMutation.mutate({ phone: phone.trim(), password });
    } else {
      phoneRegisterMutation.mutate({
        phone: phone.trim(),
        password,
        projectName: projectName.trim(),
      });
    }
  };

  const handleLogout = async () => {
    setIsMenuOpen(false);
    sessionStorage.removeItem("sellerToken");
    await logout();
  };

  const isSubmitting = phoneLoginMutation.isPending || phoneRegisterMutation.isPending;

  return (
    <>
      <nav className="sticky top-0 z-50 w-full bg-white/80 backdrop-blur-md border-b border-gray-100 shadow-sm">
        <div className="container mx-auto flex h-14 items-center justify-between px-2.5 md:h-20 md:px-6">
          {/* Logo */}
          <Link href="/" className="group flex items-center gap-1.5 md:gap-2">
            <div className="rounded-lg bg-primary/10 p-1.5 transition-colors group-hover:bg-primary/20 md:rounded-xl md:p-2">
              <ShoppingBag className="h-5 w-5 text-primary md:h-6 md:w-6" />
            </div>
            <span className="text-xl font-bold text-primary md:bg-gradient-to-l md:from-primary md:to-secondary md:bg-clip-text md:text-2xl md:text-transparent">
              سوق أبدع
            </span>
          </Link>

          {/* Desktop Search */}
          <div className="hidden md:flex flex-1 max-w-md mx-8 relative">
            <div className="absolute inset-y-0 right-0 flex items-center pr-4 pointer-events-none">
              <Search className="w-5 h-5 text-gray-400" />
            </div>
            <input
              type="text"
              placeholder="ابحث عن منتج..."
              className="w-full bg-gray-50 border border-gray-200 rounded-full py-2.5 pr-12 pl-4 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all duration-300"
            />
          </div>

          {/* Desktop CTA */}
          <div className="hidden md:flex items-center gap-3">
            {!isAuthenticated ? (
              <Button
                onClick={openAuthModal}
                variant="outline"
                className="rounded-full border-primary/30 px-5 py-5 text-primary hover:bg-primary/5"
              >
                تسجيل الدخول
              </Button>
            ) : (
              <>
                <div className="hidden max-w-40 text-right lg:block">
                  <b className="block truncate text-sm text-gray-800">{user?.name || "حسابي"}</b>
                  <span className="block truncate text-xs text-gray-400" dir="ltr">
                    {user?.email || user?.phone || ""}
                  </span>
                </div>
                <Button
                  onClick={() => void handleLogout()}
                  variant="outline"
                  className="rounded-full border-red-200 px-4 py-5 text-red-600 hover:bg-red-50"
                >
                  <LogOut className="ml-1 h-4 w-4" />
                  تسجيل الخروج
                </Button>
              </>
            )}
            {accountQuery.data ? (
              <Button asChild variant="outline" className="rounded-full border-primary/30 px-5 py-5 text-primary hover:bg-primary/5">
                <Link href="/seller/dashboard">لوحة متجري</Link>
              </Button>
            ) : applicationQuery.data?.status === "pending" ? (
              <span className="rounded-full bg-amber-50 px-4 py-2 text-xs font-bold text-amber-700">
                طلب انضمامك قيد المراجعة
              </span>
            ) : (
              <Button asChild variant="outline" className="rounded-full border-primary/30 px-5 py-5 text-primary hover:bg-primary/5">
                <Link href="/register-seller">سجّل مشروعك</Link>
              </Button>
            )}
            {isAdmin && (
              <Button asChild variant="outline" className="rounded-full border-orange-300 px-5 py-5 text-primary hover:bg-orange-50">
                <Link href="/admin">لوحة الإدارة</Link>
              </Button>
            )}
            <Button
              asChild
              className="rounded-full bg-gradient-to-r from-secondary to-primary text-white font-medium px-6 py-5 shadow-lg shadow-primary/20 hover:shadow-primary/40 transition-all hover:-translate-y-0.5"
            >
              <Link href="/register-seller">سجّل مشروعك</Link>
            </Button>
          </div>

          {/* Mobile Menu Toggle */}
          <button
            className="rounded-full p-1.5 text-gray-600 hover:bg-gray-50 md:hidden"
            onClick={() => setIsMenuOpen(!isMenuOpen)}
          >
            {isMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Mobile Menu */}
        {isMenuOpen && (
          <div className="absolute inset-x-0 top-14 flex flex-col gap-3 border-b border-gray-100 bg-white px-3 py-4 shadow-xl animate-in slide-in-from-top-4 md:hidden">
            <div className="relative w-full">
              <div className="absolute inset-y-0 right-0 flex items-center pr-4 pointer-events-none">
                <Search className="w-5 h-5 text-gray-400" />
              </div>
              <input
                type="text"
                placeholder="ابحث عن منتج..."
                className="w-full rounded-full border border-gray-200 bg-gray-50 py-2 pr-10 pl-4 text-xs outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
            </div>
            {!isAuthenticated ? (
              <Button
                onClick={() => {
                  setIsMenuOpen(false);
                  openAuthModal();
                }}
                variant="outline"
                className="w-full rounded-full border-primary/30 py-4 text-sm text-primary"
              >
                تسجيل الدخول
              </Button>
            ) : (
              <div className="flex items-center justify-between rounded-full border border-gray-100 px-4 py-2">
                <span className="truncate text-center text-sm font-bold text-gray-700">
                  {user?.name || user?.email || user?.phone}
                </span>
                <button
                  onClick={() => void handleLogout()}
                  className="flex shrink-0 items-center gap-1 text-sm font-bold text-red-600"
                >
                  <LogOut className="h-4 w-4" />
                  خروج
                </button>
              </div>
            )}
            <Button asChild variant="outline" className="w-full rounded-full border-primary/30 py-4 text-sm text-primary">
              {accountQuery.data ? (
                <Link href="/seller/dashboard" onClick={() => setIsMenuOpen(false)}>
                  لوحة متجري
                </Link>
              ) : applicationQuery.data?.status === "pending" ? (
                <span>طلب انضمامك قيد المراجعة</span>
              ) : (
                <Link href="/register-seller" onClick={() => setIsMenuOpen(false)}>
                  سجّل مشروعك
                </Link>
              )}
            </Button>
            <Button
              asChild
              className="mt-1 w-full rounded-full bg-gradient-to-r from-secondary to-primary py-4 text-sm font-medium text-white"
            >
              <Link href="/register-seller" onClick={() => setIsMenuOpen(false)}>
                سجّل مشروعك
              </Link>
            </Button>
            {isAdmin && (
              <Button asChild variant="outline" className="w-full rounded-full border-orange-300 py-4 text-sm text-primary">
                <Link href="/admin" onClick={() => setIsMenuOpen(false)}>
                  لوحة الإدارة
                </Link>
              </Button>
            )}
          </div>
        )}
      </nav>

      {/* نافذة تسجيل الدخول بخيارين: عبر الرقم أو عبر Google */}
      {isAuthModalOpen && (
        <div
          dir="rtl"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
        >
          <div className="relative w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 text-right shadow-2xl">
            <button
              type="button"
              onClick={() => setIsAuthModalOpen(false)}
              className="absolute left-4 top-4 rounded-full p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
              aria-label="إغلاق"
            >
              <X className="h-5 w-5" />
            </button>

            <h2 className="text-lg font-bold text-gray-900">تسجيل الدخول إلى سوق أبدع</h2>
            <p className="mt-1 text-xs text-gray-500">
              اختر الطريقة الأسهل لك للدخول أو تسجيل متجرك بدون جيميل
            </p>

            {/* الخياران داخل نفس الصفحة */}
            <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-gray-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setAuthTab("phone");
                  setErrorMsg(null);
                  setSuccessMsg(null);
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2.5 text-xs font-bold transition ${
                  authTab === "phone"
                    ? "bg-primary text-white shadow-xs"
                    : "text-gray-700 hover:bg-white/60"
                }`}
              >
                <Phone className="h-3.5 w-3.5" />
                تسجيل دخول عبر الرقم
              </button>

              <button
                type="button"
                onClick={() => {
                  setAuthTab("google");
                  setErrorMsg(null);
                  setSuccessMsg(null);
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2.5 text-xs font-bold transition ${
                  authTab === "google"
                    ? "bg-primary text-white shadow-xs"
                    : "text-gray-700 hover:bg-white/60"
                }`}
              >
                <Mail className="h-3.5 w-3.5" />
                دخول عبر Google
              </button>
            </div>

            {authTab === "google" ? (
              <div className="mt-5 space-y-3">
                <p className="text-xs leading-relaxed text-gray-600">
                  الدخول باستخدام حساب جيميل. إذا كنت تفتح الرابط من داخل فيسبوك وواجهت مشكلة، يُفضّل فتحه في متصفح Chrome.
                </p>
                <Button
                  type="button"
                  onClick={handleGoogleLogin}
                  className="w-full rounded-xl bg-gray-900 py-5 text-sm font-bold text-white hover:bg-gray-800"
                >
                  المتابعة عبر Google
                </Button>
              </div>
            ) : (
              <form onSubmit={handlePhoneSubmit} className="mt-4 space-y-3.5">
                <div className="flex items-center gap-4 border-b border-gray-100 pb-2 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => {
                      setPhoneMode("login");
                      setErrorMsg(null);
                      setSuccessMsg(null);
                    }}
                    className={
                      phoneMode === "login"
                        ? "text-primary underline underline-offset-4"
                        : "text-gray-400 hover:text-gray-700"
                    }
                  >
                    لدي حساب سابق
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPhoneMode("register");
                      setErrorMsg(null);
                      setSuccessMsg(null);
                    }}
                    className={
                      phoneMode === "register"
                        ? "text-primary underline underline-offset-4"
                        : "text-gray-400 hover:text-gray-700"
                    }
                  >
                    متجر جديد بدون جيميل
                  </button>
                </div>

                {phoneMode === "register" && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-gray-700">
                      اسم المتجر
                    </label>
                    <input
                      type="text"
                      value={projectName}
                      onChange={(e) => setProjectName(e.target.value)}
                      placeholder="مثال: لمسة فن أو مطبخ بيتي"
                      className="w-full rounded-xl border border-gray-300 bg-gray-50 px-3.5 py-2.5 text-sm outline-none focus:border-primary focus:bg-white"
                    />
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-700">
                    رقم الهاتف (المعرّف الأساسي)
                  </label>
                  <input
                    type="tel"
                    dir="ltr"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="07XXXXXXXX"
                    className="w-full rounded-xl border border-gray-300 bg-gray-50 px-3.5 py-2.5 text-right text-sm outline-none focus:border-primary focus:bg-white"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-700">
                    كلمة السر
                  </label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="اختر كلمة سر سهلة تتذكرها"
                    className="w-full rounded-xl border border-gray-300 bg-gray-50 px-3.5 py-2.5 text-sm outline-none focus:border-primary focus:bg-white"
                  />
                </div>

                {errorMsg && (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                    {errorMsg}
                  </div>
                )}

                {successMsg && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">
                    {successMsg}
                  </div>
                )}

                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full rounded-xl bg-gradient-to-r from-secondary to-primary py-5 text-sm font-bold text-white shadow-md"
                >
                  {isSubmitting
                    ? "جاري المعالجة..."
                    : phoneMode === "login"
                    ? "دخول بالرقم"
                    : "إرسال طلب المتجر"}
                </Button>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
