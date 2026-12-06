import { randomBytes, randomUUID } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";
import { formatJordanWhatsappNumber } from "../shared/phone";
import { getSessionCookieOptions } from "./_core/cookies";
import { sdk } from "./_core/sdk";
import { systemRouter } from "./_core/systemRouter";
import { adminProcedure, protectedProcedure, publicProcedure, router } from "./_core/trpc";
import { storagePut, storagePutReceipt, validateReceiptUpload } from "./storage";
import {
  createMediaFile,
  createDirectFreeTrial,
  createProduct,
  createSellerByPhone,
  createSlotUpgradeRequest,
  createSellerApplication,
  decideSlotUpgradeRequest,
  decideSellerApplication,
  getActiveFreeTrialCount,
  getActiveSellerCount,
  getAdminOverview,
  getPlatformSettings,
  getSellerApplicationById,
  getSellerApplicationByAccount,
  ensureOwnerSellerApplication,
  getSellerApplicationByToken,
  getSellerProductStats,
  incrementProductMetric,
  listProducts,
  listAdminProducts,
  listSlotUpgradeRequests,
  listSellerApplications,
  recordWhatsappClick,
  updatePlatformSettings,
  updateSellerApplicationProfile,
  setProductFeatured,
  deleteProduct,
  updateSellerProduct,
  deleteSellerProduct,
  renewSeller,
  setSellerSuspended,
  verifySellerPhoneCredentials,
} from "./db";

const MAX_ACTIVE_SELLERS = 30;

const applicationInput = z.object({
  fullName: z.string().trim().min(2).max(160),
  projectName: z.string().trim().min(2).max(160),
  whatsapp: z.string().trim().max(32).optional(),
  socialUrl: z.string().trim().max(500).optional(),
  category: z.string().trim().min(1).max(64),
  description: z.string().trim().min(10).max(5000),
  planType: z.enum(["free_trial", "monthly", "yearly"]).default("monthly"),
  senderAccountName: z.preprocess((value) => typeof value === "string" && !value.trim() ? undefined : value, z.string().trim().min(2).max(160).optional()),
  referenceNumber: z.preprocess((value) => typeof value === "string" && !value.trim() ? undefined : value, z.string().trim().max(120).optional()),
  receiptData: z.string().min(20).max(15_000_000).optional(),
  receiptFileName: z.string().trim().max(255).optional(),
  receiptMimeType: z.enum(["image/jpeg", "image/png"]).optional(),
});

const profileInput = z.object({
  accessToken: z.string().trim().min(4).max(32),
  fullName: z.string().trim().min(2).max(160).optional(),
  projectName: z.string().trim().min(2).max(160),
  whatsapp: z.string().trim().max(32).optional(),
  socialUrl: z.string().trim().max(500).optional(),
  category: z.string().trim().min(1).max(64),
  description: z.string().trim().min(10).max(5000),
});

const whatsappClickInput = z.object({
  productId: z.number().int().positive(),
  visitorKey: z.string().trim().min(16).max(128).optional(),
});

const productInput = z.object({
  accessToken: z.string().trim().min(4).max(32),
  name: z.string().trim().min(2).max(180),
  shortDescription: z.string().trim().min(5).max(320),
  description: z.string().trim().min(10).max(8000),
  price: z.string().trim().min(1).max(64),
  category: z.string().trim().min(1).max(64),
  imageUrl: z.string().trim().max(2000).optional(),
  imageData: z.string().max(15_000_000).optional(),
  imageFileName: z.string().trim().max(255).optional(),
  imageMimeType: z.string().trim().max(120).optional(),
});

const slotUpgradeInput = z.object({
  accessToken: z.string().trim().min(4).max(32),
  planType: z.enum(["single", "bundle"]),
  receiptData: z.string().min(20).max(15_000_000),
  receiptFileName: z.string().trim().max(255).optional(),
  receiptMimeType: z.enum(["image/jpeg", "image/png"]),
  senderAccountName: z.string().trim().min(2).max(160),
  referenceNumber: z.string().trim().max(120).optional(),
});

function makeAccessToken() {
  return `AB${randomBytes(4).toString("hex").toUpperCase()}`;
}

function parseBase64Data(data: string) {
  const match = data.match(/^data:([^;]+);base64,(.*)$/);
  return { mimeType: match?.[1] ?? "", base64: match?.[2] ?? data };
}

function canManageSeller(user: { email?: string | null; id: number }, seller: { userId: number | null; userEmail: string | null }) {
  return user.email?.toLowerCase() === "dawoodrababh2008@gmail.com" || seller.userId === user.id || (!!user.email && seller.userEmail?.toLowerCase() === user.email.toLowerCase());
}

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query((opts) => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),
  catalog: router({ list: publicProcedure.query(() => listProducts()), announcement: publicProcedure.query(async () => { const settings = await getPlatformSettings(); return { text: settings?.announcementText ?? "", active: Boolean(settings?.isAnnouncementActive && settings?.announcementText) }; }) }),
  trial: router({
    getTrialStatus: publicProcedure.query(async () => {
      const settings = await getPlatformSettings();
      const used = await getActiveFreeTrialCount();
      const max = settings?.maxFreeTrials ?? 30;
      return { used, max, remaining: Math.max(0, max - used), isOpen: Boolean(settings?.isFreeTrialOpen && used < max) };
    }),
  }),
  seller: router({
    phoneRegister: publicProcedure
      .input(
        z.object({
          phone: z.string().trim().min(8).max(32),
          password: z.string().min(4).max(128),
        })
      )
      .mutation(async ({ input, ctx }) => {
        const formattedPhone = formatJordanWhatsappNumber(input.phone) ?? input.phone.replace(/\D/g, "");
        if (!formattedPhone) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "يرجى إدخال رقم واتساب صحيح" });
        }

        try {
          const created = await createSellerByPhone({
            phone: formattedPhone,
            password: input.password,
            projectName: `حساب ${formattedPhone}`,
            fullName: formattedPhone,
            category: "هدايا",
            description: "حساب مسجل برقم الواتساب",
          });

          const openId =
            (created as { user?: { openId?: string }; openId?: string })?.user?.openId ??
            (created as { openId?: string })?.openId ??
            `phone:${formattedPhone}`;

          if (typeof (sdk as { createSessionToken?: (openId: string, opts: { expiresInMs: number }) => Promise<string> }).createSessionToken === "function") {
            const token = await (sdk as { createSessionToken: (openId: string, opts: { expiresInMs: number }) => Promise<string> }).createSessionToken(
              openId,
              { expiresInMs: ONE_YEAR_MS }
            );
            const cookieOptions = getSessionCookieOptions(ctx.req);
            ctx.res.cookie(COOKIE_NAME, token, { ...cookieOptions, maxAge: ONE_YEAR_MS });
          }

          return {
            success: true,
            phone: formattedPhone,
            message: `تم تسجيل الدخول بحساب الرقم ${formattedPhone}`,
          };
        } catch (error) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: error instanceof Error ? error.message : "تعذر إنشاء الحساب بالرقم",
          });
        }
      }),

    phoneLogin: publicProcedure
      .input(
        z.object({
          phone: z.string().trim().min(8).max(32),
          password: z.string().min(1).max(128),
        })
      )
      .mutation(async ({ input, ctx }) => {
        const formattedPhone = formatJordanWhatsappNumber(input.phone) ?? input.phone.replace(/\D/g, "");
        if (!formattedPhone) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "يرجى إدخال رقم هاتف صحيح" });
        }

        const account = await verifySellerPhoneCredentials(formattedPhone, input.password);
        if (!account || !account.user) {
          throw new TRPCError({ code: "UNAUTHORIZED", message: "رقم الهاتف أو كلمة السر غير صحيحة" });
        }

        if (typeof (sdk as { createSessionToken?: (openId: string, opts: { expiresInMs: number }) => Promise<string> }).createSessionToken === "function") {
          const token = await (sdk as { createSessionToken: (openId: string, opts: { expiresInMs: number }) => Promise<string> }).createSessionToken(
            account.user.openId,
            { expiresInMs: ONE_YEAR_MS }
          );
          const cookieOptions = getSessionCookieOptions(ctx.req);
          ctx.res.cookie(COOKIE_NAME, token, { ...cookieOptions, maxAge: ONE_YEAR_MS });
        }

        return {
          success: true,
          phone: formattedPhone,
          message: `تم تسجيل الدخول بحساب الرقم ${formattedPhone}`,
          seller: account.seller ?? null,
          accessToken: account.seller?.status === "approved" ? account.seller.accessToken : undefined,
        };
      }),

    submitApplication: publicProcedure.input(applicationInput).mutation(async ({ input, ctx }) => {
      const isFreeTrial = input.planType === "free_trial";
      if (!input.whatsapp?.trim() && !input.socialUrl?.trim()) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "يرجى إدخال رقم واتساب أو رابط حساب إنستغرام/فيسبوك للتواصل" });
      }
      if (!isFreeTrial && !input.senderAccountName?.trim()) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "اسم صاحب الحساب المحوّل إجباري للباقة المدفوعة" });
      }
      if (!isFreeTrial && !input.receiptData) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "يرجى رفع صورة إيصال التحويل للباقة المدفوعة" });
      }
      if (isFreeTrial) {
        const settings = await getPlatformSettings();
        const used = await getActiveFreeTrialCount();
        if (!settings?.isFreeTrialOpen || used >= (settings?.maxFreeTrials ?? 30)) {
          throw new TRPCError({ code: "PRECONDITION_FAILED", message: "اكتملت المقاعد المجانية أو تم إغلاق التسجيل حالياً" });
        }
      }
      let receiptUrl: string | undefined;
      if (!isFreeTrial && input.receiptData) {
        const parsed = parseBase64Data(input.receiptData);
        const mimeType = input.receiptMimeType || parsed.mime
