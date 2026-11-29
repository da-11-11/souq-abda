export { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";

export const WHATSAPP_NUMBER = "962781410388";
export const WHATSAPP_LOCAL_NUMBER = "0781410388";
export const CONTACT_EMAIL = "dawoodrababh2008@gmail.com";
export const INSTAGRAM_URL = "https://www.instagram.com/souq.20.ibda/?fbclid=IwY2xjawV2r8FleHRuA2FlbQIxMQBwZG9mBGJyaWQRMWlyZHp1Nkh1MENjdk1WcThzcnRjBmFwcF9pZAEwAAEf2O3fvHnqb2Nd1__k0Pd_e4LQJ0a5ZUc0poDJF7ImdHf1X303NxtjuvWuM_A_aem_2LYsKpWban5nWFPVpQUQ8w";
export const FACEBOOK_URL = "https://web.facebook.com/profile.php?id=61591799047035#";

export const getLoginUrl = () => "/api/oauth/login";

export const startLogin = () => {
  window.location.href = "/api/oauth/login";
};