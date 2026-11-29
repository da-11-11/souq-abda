import { randomBytes } from "node:crypto";
import { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";
import { parse as parseCookieHeader } from "cookie";
import type { Express, Request, Response } from "express";
import * as db from "../db";
import { getSessionCookieOptions } from "./cookies";
import { sdk } from "./sdk";

const STATE_COOKIE = "oauth_state";

function getAppUrl(req: Request): string {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/+$/, "");
  const proto = (req.headers["x-forwarded-proto"] as string)?.split(",")[0]?.trim() || req.protocol || "https";
  return `${proto}://${req.get("host")}`;
}

export function registerOAuthRoutes(app: Express) {
  app.get("/api/oauth/login", (req: Request, res: Response) => {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    if (!clientId) {
      res.status(500).send("GOOGLE_CLIENT_ID is not configured");
      return;
    }
    const state = randomBytes(24).toString("hex");
    const cookieOptions = getSessionCookieOptions(req);
    res.cookie(STATE_COOKIE, state, { ...cookieOptions, maxAge: 10 * 60 * 1000 });

    const redirectUri = `${getAppUrl(req)}/api/oauth/callback`;
    const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    url.searchParams.set("client_id", clientId);
    url.searchParams.set("redirect_uri", redirectUri);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("scope", "openid email profile");
    url.searchParams.set("state", state);
    url.searchParams.set("prompt", "select_account");
    res.redirect(302, url.toString());
  });

  app.get("/api/oauth/callback", async (req: Request, res: Response) => {
    const code = typeof req.query.code === "string" ? req.query.code : undefined;
    const state = typeof req.query.state === "string" ? req.query.state : undefined;

    if (!code || !state) {
      res.status(400).json({ error: "code and state are required" });
      return;
    }

    const expectedState = parseCookieHeader(req.headers.cookie ?? "")[STATE_COOKIE];
    const cookieOptions = getSessionCookieOptions(req);
    res.clearCookie(STATE_COOKIE, cookieOptions);

    if (!expectedState || state !== expectedState) {
      res.redirect(302, "/api/oauth/login");
      return;
    }

    try {
      const clientId = process.env.GOOGLE_CLIENT_ID!;
      const clientSecret = process.env.GOOGLE_CLIENT_SECRET!;
      const redirectUri = `${getAppUrl(req)}/api/oauth/callback`;

      const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          code,
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: redirectUri,
          grant_type: "authorization_code",
        }),
      });

      if (!tokenRes.ok) {
        console.error("[OAuth] Token exchange failed:", await tokenRes.text());
        res.status(500).send("Google token exchange failed");
        return;
      }

      const tokenData = (await tokenRes.json()) as { access_token: string };
      const userRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      });

      if (!userRes.ok) {
        res.status(500).send("Failed to fetch Google profile");
        return;
      }

      const profile = (await userRes.json()) as { id: string; email?: string; name?: string };
      const openId = `google_${profile.id}`;
      const email = profile.email ?? null;
      const isAdmin = email?.toLowerCase() === "dawoodrababh2008@gmail.com";

      try {
        await db.upsertUser({
          openId,
          name: profile.name || email || "مستخدم",
          email,
          loginMethod: "google",
          role: isAdmin ? "admin" : "user",
          lastSignedIn: new Date(),
        });
      } catch (dbErr) {
        console.error("[OAuth] Initial DB upsert warning:", dbErr);
      }

      const sessionToken = await sdk.createSessionToken(openId, {
        name: profile.name || email || "user",
        email: email ?? undefined,
        role: isAdmin ? "admin" : "user",
        expiresInMs: ONE_YEAR_MS,
      });

      res.cookie(COOKIE_NAME, sessionToken, { ...cookieOptions, maxAge: ONE_YEAR_MS });
      res.redirect(302, "/");
    } catch (error) {
      console.error("[OAuth] Callback failed", error);
      res.status(500).send("OAuth callback failed");
    }
  });
}
