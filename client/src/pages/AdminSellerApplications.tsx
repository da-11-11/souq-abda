import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import { categories } from "@/data";
import { trpc } from "@/lib/trpc";
import { formatJordanWhatsappNumber } from "@shared/phone";
import { BarChart3, CheckCircle2, Clock, Copy, ExternalLink, Gift, Lock, Megaphone, Package, Pause, Play, Store, Star, Trash2, Users, Wallet, XCircle } from "lucide-react";

type Tab = "requests" | "sellers" | "products" | "settings";
const ADMIN_EMAIL = "dawoodrababh2008@gmail.com";

export default function AdminSellerApplications() {
  const { user, loading } = useAuth();
  const [, navigate] = useLocation();
  const isAdmin = user?.email?.toLowerCase() === ADMIN_EMAIL;
  const [tab, setTab] = useState<Tab>("requests");
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState<string | null>(null);
  const [announcementText, setAnnouncementText] = useState("");
  const [grantEmail, setGrantEmail] = useState("");
  const [grantName, setGrantName] = useState("");
  const [grantWhatsapp, setGrantWhatsapp] = useState("");
  const [maxSeats, setMaxSeats] = useState(30);
  const applications = trpc.admin.applications.useQuery({}, { enabled: isAdmin, retry: false });
  const slots = trpc.admin.slotUpgradeRequests.useQuery({}, { enabled: isAdmin, retry: false });
  const overview = trpc.admin.overview.useQuery({}, { enabled: isAdmin, retry: false });
  const adminProducts = trpc.admin.products.useQuery({}, { enabled: isAdmin, retry: false });
  const settings = trpc.admin.trialSettings.useQuery({}, { enabled: isAdmin, retry: false });
  const decide = trpc.admin.decideApplication.useMutation();
  const decideSlot = trpc.admin.decideSlotUpgrade.useMutation();
  const featured = trpc.admin.setFeatured.useMutation();
  const deleteProduct = trpc.admin.deleteProduct.useMutation();
  const renew = trpc.admin.renewSeller.useMutation();
  const suspend = trpc.admin.suspendSeller.useMutation();
  const updateSettings = trpc.admin.updateTrialSettings.useMutation();
  const grant = trpc.admin.grantFreeTrial.useMutation();
  useEffect(() => {
    if (settings.data?.announcementText !== undefined) setAnnouncementText(settings.data.announcementText || "");
    if (settings.data?.maxFreeTrials !== undefined) setMaxSeats(settings.data.maxFreeTrials);
  }, [settings.data?.announcementText, settings.data?.maxFreeTrials]);
  useEffect(() => {
    if (!loading && !isAdmin) navigate("/");
  }, [loading, isAdmin, navigate]);
  if (loading || !isAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-orange-50 text-primary" dir="rtl">
        جارٍ التحقق من صلاحية المدير...
      </div>
    );
  }
  const refresh = () => {
    void applications.refetch();
    void slots.refetch();
    void overview.refetch();
    void adminProducts.refetch();
    void settings.refetch();
  };
  const run = async (action: () => Promise<unknown>) => {
    try {
      await action();
      setError("");
      refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر تنفيذ العملية");
    }
  };
  const saveAnnouncement = () =>
    void run(() =>
      updateSettings.mutateAsync({
        announcementText: announcementText || null,
        isAnnouncementActive: Boolean(announcementText),
      })
    );
  const grantTrial = (event: React.FormEvent) => {
    event.preventDefault();
    void run(async () => {
      const result = await grant.mutateAsync({
        projectName: grantName,
        whatsapp: grantWhatsapp,
        userEmail: grantEmail || undefined,
      });
      setError(result.accessToken ? `تم منح التجربة. الرمز السري: ${result.accessToken}` : "تم منح التجربة بنجاح");
    });
  };
  const currentSettings = settings.data;
  const pendingSlots = (slots.data ?? []).filter((request) => request.status === "pending");

  return (
    <div className="min-h-screen bg-gray-50 py-8" dir="rtl">
      <div className="container mx-auto max-w-[1500px] px-4">
        <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Store className="h-8 w-8 text-primary" />
            <div>
              <h1 className="text-2xl font-black">لوحة الإدارة الشاملة</h1>
              <p className="text-sm text-gray-500">إدارة سوق أبدع والمتاجر والمنتجات.</p>
            </div>
          </div>
          <button onClick={() => navigate("/")} className="text-sm text-gray-500">
            تسجيل الخروج
          </button>
        </header>

        <section className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Metric icon={<Users />} label="المتاجر النشطة" value={`${overview.data?.activeSellers ?? 0} / 30`} />
          <Metric icon={<Package />} label="إجمالي المنتجات" value={`${overview.data?.productCount ?? 0} / 150`} />
          <Metric icon={<BarChart3 />} label="واتساب + إعجابات" value={`${(overview.data?.whatsappClicks ?? 0) + (overview.data?.likesCount ?? 0)}`} />
          <Metric icon={<Wallet />} label="الإيرادات المؤكدة" value={`${overview.data?.revenue ?? 0} د.أ`} />
        </section>

        <nav className="mb-6 flex gap-2 overflow-x-auto rounded-2xl bg-white p-2 shadow-sm">
          {(
            [
              ["requests", "قائمة الطلبات"],
              ["sellers", "البائعون والمتاجر"],
              ["products", "المنتجات المميزة"],
              ["settings", "الإعدادات والإعلانات"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`whitespace-nowrap rounded-xl px-4 py-3 text-sm font-black ${
                tab === key ? "bg-primary text-white" : "text-gray-500 hover:bg-orange-50"
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        {error && <p className="mb-4 rounded-xl bg-blue-50 px-4 py-3 text-center text-sm text-blue-700">{error}</p>}

        {tab === "requests" && (
          <Requests
            applications={applications.data ?? []}
            slots={slots.data ?? []}
            receipt={setReceipt}
            decide={decide.isPending}
            decideSlot={decideSlot.isPending}
            approveApplication={(id) => run(() => decide.mutateAsync({ id, status: "approved" }))}
            rejectApplication={(id) => run(() => decide.mutateAsync({ id, status: "rejected" }))}
            approveSlot={(id) => run(() => decideSlot.mutateAsync({ id, status: "approved" }))}
          />
        )}

        {tab === "sellers" && (
          <Sellers
            applications={applications.data ?? []}
            renewSeller={(id, days) => run(() => renew.mutateAsync({ id, days }))}
            suspendSeller={(id, suspended) => run(() => suspend.mutateAsync({ id, suspended }))}
            renew={renew.isPending}
            suspend={suspend.isPending}
          />
        )}

        {tab === "products" && (
          <Products
            products={adminProducts.data ?? []}
            toggleFeatured={(id, isFeatured) => run(() => featured.mutateAsync({ id, isFeatured }))}
            removeProduct={(id) => run(() => deleteProduct.mutateAsync({ id }))}
            featured={featured.isPending}
            deleting={deleteProduct.isPending}
          />
        )}

        {tab === "settings" && (
          <Settings
            settings={currentSettings}
            announcementText={announcementText}
            setAnnouncementText={setAnnouncementText}
            saveAnnouncement={saveAnnouncement}
            maxSeats={maxSeats}
            setMaxSeats={setMaxSeats}
            saveSeats={() => run(() => updateSettings.mutateAsync({ maxFreeTrials: maxSeats }))}
            toggleTrial={() => run(() => updateSettings.mutateAsync({ isFreeTrialOpen: !currentSettings?.isFreeTrialOpen }))}
            grantTrial={grantTrial}
            grantEmail={grantEmail}
            setGrantEmail={setGrantEmail}
            grantName={grantName}
            setGrantName={setGrantName}
            grantWhatsapp={grantWhatsapp}
            setGrantWhatsapp={setGrantWhatsapp}
          />
        )}
      </div>

      {receipt && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4" onClick={() => setReceipt(null)}>
          <div className="rounded-2xl bg-white p-3" onClick={(event) => event.stopPropagation()}>
            <img src={receipt} alt="معاينة الإيصال" className="max-h-[85vh] max-w-full rounded-xl object-contain" />
          </div>
        </div>
      )}
    </div>
  );
}

function Metric({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white p-4 shadow-sm">
      <div className="mb-2 flex items-center gap-2 text-primary">
        {icon}
        <span className="text-xs font-bold text-gray-500">{label}</span>
      </div>
      <b className="text-xl font-black text-gray-950">{value}</b>
    </div>
  );
}

function Requests({
  applications,
  slots,
  receipt,
  approveApplication,
  rejectApplication,
  approveSlot,
  decide,
  decideSlot,
}: {
  applications: any[];
  slots: any[];
  receipt: (url: string) => void;
  approveApplication: (id: number) => void;
  rejectApplication: (id: number) => void;
  approveSlot: (id: number) => void;
  decide: boolean;
  decideSlot: boolean;
}) {
  return (
    <div className="space-y-6">
      <section className="rounded-3xl bg-white p-5 shadow-sm">
        <h2 className="mb-4 text-xl font-black">طلبات الانضمام</h2>
        <div className="space-y-3">
          {applications
            .filter((item) => item.status === "pending")
            .map((item) => (
              <div key={item.id} className="grid gap-3 rounded-2xl border border-gray-100 p-4 lg:grid-cols-[1fr_auto_auto] lg:items-center">
                <div>
                  <b>{item.projectName}</b>
                  <p className="text-sm text-gray-500">{item.userEmail || "بدون إيميل"}</p>
                  <p className="text-xs text-gray-600">واتساب: {item.whatsapp || "غير مرفق"}</p>
                  <p className="break-all text-xs text-gray-600">إنستغرام / فيسبوك: {item.socialUrl || "غير مرفق"}</p>
                  <span className="text-xs text-primary">
                    {item.planType === "free_trial" ? "تجربة مجانية 30 يوماً" : item.planType === "monthly" ? "10 دنانير شهري" : "100 دينار سنوي"}
                  </span>
                </div>
                {item.receiptUrl ? (
                  <button onClick={() => receipt(item.receiptUrl)} className="rounded-xl bg-orange-50 px-3 py-2 text-xs font-bold text-primary">
                    معاينة الإيصال
                  </button>
                ) : (
                  <span className="text-xs text-gray-400">لا يتطلب إيصالاً</span>
                )}
                <div className="flex gap-2">
                  <button
                    disabled={decide}
                    onClick={() => approveApplication(item.id)}
                    className="rounded-xl bg-green-600 px-3 py-2 text-xs font-bold text-white"
                    data-action="approve-request"
                  >
                    قبول وتفعيل
                  </button>
                  <button
                    disabled={decide}
                    onClick={() => rejectApplication(item.id)}
                    className="rounded-xl bg-red-50 px-3 py-2 text-xs font-bold text-red-600"
                  >
                    رفض
                  </button>
                </div>
              </div>
            ))}
        </div>
        {applications.filter((item) => item.status === "pending").length === 0 && (
          <p className="py-8 text-center text-gray-400">لا توجد طلبات انضمام معلقة.</p>
        )}
      </section>

      <section className="rounded-3xl bg-white p-5 shadow-sm">
        <h2 className="mb-4 text-xl font-black">طلبات زيادة السعة</h2>
        {slots.length === 0 ? (
          <p className="py-6 text-center text-gray-400">لا توجد طلبات زيادة سعة.</p>
        ) : (
          <div className="space-y-3">
            {slots.map((item) => (
              <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-100 p-4">
                <div>
                  <b>المتجر #{item.sellerApplicationId}</b>
                  <p className="text-sm text-gray-500">
                    {item.planType === "single" ? "+1 منتج" : "+5 منتجات"} · {item.amount} دينار · {item.senderAccountName}
                  </p>
                </div>
                <a
                  href={item.receiptUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-xl bg-orange-50 px-3 py-2 text-xs font-bold text-primary"
                >
                  <ExternalLink className="h-3 w-3" />
                  الإيصال
                </a>
                {item.status === "pending" ? (
                  <button
                    disabled={decideSlot}
                    onClick={() => approveSlot(item.id)}
                    className="rounded-xl bg-green-600 px-3 py-2 text-xs font-bold text-white"
                  >
                    تأكيد الدفع وإضافة السعة
                  </button>
                ) : (
                  <span className="text-xs text-gray-400">{item.status === "approved" ? "تمت الإضافة" : "مرفوض"}</span>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function Sellers({
  applications,
  renewSeller,
  suspendSeller,
  renew,
  suspend,
}: {
  applications: any[];
  renewSeller: (id: number, days: number) => void;
  suspendSeller: (id: number, suspended: boolean) => void;
  renew: boolean;
  suspend: boolean;
}) {
  return (
    <section className="overflow-x-auto rounded-3xl bg-white p-5 shadow-sm">
      <h2 className="mb-4 text-xl font-black">قائمة البائعين والمتاجر</h2>
      <table className="w-full min-w-[1000px] text-right text-sm">
        <thead>
          <tr className="border-b text-gray-500">
            <th className="p-3">المتجر</th>
            <th className="p-3">الباقة</th>
            <th className="p-3">الانتهاء</th>
            <th className="p-3">السعة</th>
            <th className="p-3">الحالة</th>
            <th className="p-3">إجراءات</th>
          </tr>
        </thead>
        <tbody>
          {applications
            .filter((item) => item.status === "approved" || item.status === "suspended" || item.status === "expired")
            .map((item) => {
              const days = item.expiresAt ? Math.ceil((new Date(item.expiresAt).getTime() - Date.now()) / 86400000) : 0;
              const whatsapp = formatJordanWhatsappNumber(item.whatsapp);
              return (
                <tr key={item.id} className="border-b">
                  <td className="p-3">
                    <b>{item.projectName}</b>
                    <p className="text-xs text-gray-400">{item.userEmail || "بدون إيميل"}</p>
                    <p className="text-xs text-gray-500">
                      واتساب: {item.whatsapp || "غير مرفق"} · التواصل: {item.socialUrl || "غير مرفق"}
                    </p>
                  </td>
                  <td className="p-3">{item.planType}</td>
                  <td className={`p-3 font-bold ${days <= 3 ? "text-red-600" : "text-gray-600"}`}>
                    {item.expiresAt ? `${Math.max(days, 0)} يوماً` : "غير محدد"}
                  </td>
                  <td className="p-3">{item.maxProducts}</td>
                  <td className="p-3">{item.status === "suspended" ? "موقوف" : item.status === "expired" ? "منتهي" : "مفعّل"}</td>
                  <td className="flex flex-wrap gap-2 p-3">
                    <button
                      disabled={renew}
                      onClick={() => renewSeller(item.id, 5)}
                      className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
                    >
                      +5 أيام
                    </button>
                    <button
                      disabled={renew}
                      onClick={() => renewSeller(item.id, 30)}
                      className="rounded-lg bg-orange-50 px-2.5 py-1 text-xs font-bold text-primary hover:bg-orange-100"
                    >
                      +30 يوم
                    </button>
                    <button
                      disabled={suspend}
                      onClick={() => suspendSeller(item.id, item.status !== "suspended")}
                      className="rounded-lg bg-gray-100 px-2 py-1 text-xs font-bold"
                    >
                      {item.status === "suspended" ? "تفعيل" : "إيقاف"}
                    </button>
                    {whatsapp && (
                      <a
                        href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(
                          `مرحباً ${item.projectName}، حقق متجرك تفاعلاً جيداً. نذكرك بتجديد الاشتراك قريباً.`
                        )}`}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-lg bg-green-50 px-2 py-1 text-xs font-bold text-green-700"
                      >
                        تذكير واتساب
                      </a>
                    )}
                  </td>
                </tr>
              );
            })}
        </tbody>
      </table>
    </section>
  );
}

function Products({
  products,
  toggleFeatured,
  removeProduct,
  featured,
  deleting,
}: {
  products: any[];
  toggleFeatured: (id: number, isFeatured: boolean) => void;
  removeProduct: (id: number) => void;
  featured: boolean;
  deleting: boolean;
}) {
  return (
    <section className="rounded-3xl bg-white p-5 shadow-sm">
      <h2 className="mb-4 text-xl font-black">المنتجات والمنتجات المميزة</h2>
      <div className="space-y-3">
        {products.map((item) => (
          <div key={item.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-gray-100 p-3">
            <img src={item.imageUrl} alt={item.name} className="h-16 w-16 rounded-xl object-cover" />
            <div className="min-w-48 flex-1">
              <b>{item.name}</b>
              <p className="text-xs text-gray-500">
                {item.seller} · {item.price}
              </p>
              <p className="text-xs text-gray-400">
                واتساب: {item.whatsappClicks} · إعجابات: {item.likesCount}
              </p>
            </div>
            <button
              disabled={featured}
              onClick={() => toggleFeatured(item.id, !item.isFeatured)}
              className={`rounded-xl px-3 py-2 text-xs font-bold ${
                item.isFeatured ? "bg-amber-100 text-amber-800" : "bg-orange-50 text-primary"
              }`}
            >
              {item.isFeatured ? "إلغاء التمييز" : "تثبيت كمنتج مميز"}
            </button>
            <button disabled={deleting} onClick={() => removeProduct(item.id)} className="rounded-xl bg-red-50 p-2 text-red-600">
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}

function Settings({
  settings,
  announcementText,
  setAnnouncementText,
  saveAnnouncement,
  toggleTrial,
  maxSeats,
  setMaxSeats,
  saveSeats,
  grantTrial,
  grantEmail,
  setGrantEmail,
  grantName,
  setGrantName,
  grantWhatsapp,
  setGrantWhatsapp,
}: any) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="rounded-3xl bg-white p-6 shadow-sm">
        <h2 className="mb-4 flex items-center gap-2 text-xl font-black">
          <Gift className="text-primary" />
          التجربة المجانية
        </h2>
        <p className="mb-4 text-gray-600">
          المستخدم {settings?.used ?? 0} من أصل {settings?.maxFreeTrials ?? 30} مقعداً
        </p>
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-sm font-bold">
            الحد الأقصى
            <input type="number" min="0" value={maxSeats} onChange={(e: any) => setMaxSeats(Number(e.target.value))} className="input mt-1 w-28" />
          </label>
          <button onClick={saveSeats} className="rounded-xl bg-gray-900 px-4 py-3 font-bold text-white">
            حفظ العدد
          </button>
          <button onClick={toggleTrial} className="rounded-xl bg-primary px-4 py-3 font-bold text-white">
            {settings?.isFreeTrialOpen ? "إغلاق التسجيل" : "فتح التسجيل"}
          </button>
          <form onSubmit={grantTrial} className="mt-4 w-full space-y-3">
            <h3 className="font-black">منح تجربة مجانية مباشرة</h3>
            <input required value={grantName} onChange={(e: any) => setGrantName(e.target.value)} className="input" placeholder="اسم المتجر" />
            <input required value={grantWhatsapp} onChange={(e: any) => setGrantWhatsapp(e.target.value)} className="input" placeholder="رقم الواتساب" />
            <input type="email" value={grantEmail} onChange={(e: any) => setGrantEmail(e.target.value)} className="input" placeholder="الإيميل" />
            <button className="w-full rounded-xl bg-green-600 py-3 font-bold text-white">منح 30 يوماً</button>
          </form>
        </div>
      </section>
      <section className="rounded-3xl bg-white p-6 shadow-sm">
        <h2 className="mb-4 flex items-center gap-2 text-xl font-black">
          <Megaphone className="text-primary" />
          شريط الإعلان العلوي
        </h2>
        <textarea
          value={announcementText}
          onChange={(e) => setAnnouncementText(e.target.value)}
          className="input min-h-32"
          placeholder="اكتب الإعلان الذي سيظهر في الصفحة الرئيسية"
        />
        <button onClick={saveAnnouncement} className="mt-3 rounded-xl bg-primary px-5 py-3 font-bold text-white">
          حفظ وتفعيل الإعلان
        </button>
      </section>
    </div>
  );
}
