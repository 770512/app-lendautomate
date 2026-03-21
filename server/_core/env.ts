export const ENV = {
  appId: process.env.VITE_APP_ID ?? "",
  cookieSecret: process.env.JWT_SECRET ?? "",
  databaseUrl: process.env.DATABASE_URL ?? "",
  oAuthServerUrl: process.env.OAUTH_SERVER_URL ?? "",
  ownerOpenId: process.env.OWNER_OPEN_ID ?? "",
  isProduction: process.env.NODE_ENV === "production",
  forgeApiUrl: process.env.BUILT_IN_FORGE_API_URL ?? "",
  forgeApiKey: process.env.BUILT_IN_FORGE_API_KEY ?? "",
  vapidPublicKey: process.env.VAPID_PUBLIC_KEY ?? "",
  vapidPrivateKey: process.env.VAPID_PRIVATE_KEY ?? "",
  groqApiKey: process.env.GROQ_API_KEY ?? "",
  dropboxSignWebhookSecret: process.env.DROPBOX_SIGN_WEBHOOK_SECRET ?? "",
  // Sprint 387: RESEND_WEBHOOK_SECRET for verifying Resend delivery webhook signatures
  resendWebhookSecret: process.env.RESEND_WEBHOOK_SECRET ?? "",
};
