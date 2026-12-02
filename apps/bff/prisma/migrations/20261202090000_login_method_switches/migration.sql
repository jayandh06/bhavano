-- One switch per way of signing in (Admin -> Settings -> Login methods). All on, so nothing changes until an admin turns one off.
ALTER TABLE "LoginSetting"
  ADD COLUMN "google" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "apple" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "whatsappCode" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "smsCode" BOOLEAN NOT NULL DEFAULT true;
