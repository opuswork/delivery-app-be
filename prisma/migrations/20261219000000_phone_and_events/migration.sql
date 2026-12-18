-- The app asks once for the person's phone number, so the dashboard can show
-- whose device each anonymous account is. Not unique: one person can have
-- several devices or reinstall the app.
ALTER TABLE "users" ADD COLUMN "phone" VARCHAR(11);
ALTER TABLE "users" ADD CONSTRAINT "users_phone_check"
  CHECK ("phone" ~ '^01[0-9]{8,9}$');
CREATE INDEX "users_phone_idx" ON "users"("phone");

-- What people do in the app (open it, record, speech errors, saves), to see
-- on the dashboard how the app is used and where it fails.
CREATE TABLE "app_events" (
    "id" BIGSERIAL NOT NULL,
    "userid" INTEGER NOT NULL,
    "type" VARCHAR(30) NOT NULL,
    "detail" VARCHAR(200) NOT NULL DEFAULT '',
    "appVersion" VARCHAR(20) NOT NULL DEFAULT '',
    "platform" VARCHAR(10) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "app_events_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "app_events_type_check" CHECK ("type" IN (
      'app_open', 'record_start', 'record_complete', 'speech_error',
      'save_success', 'save_fail', 'handsfree_on')),
    CONSTRAINT "app_events_platform_check" CHECK ("platform" IN ('android', 'ios', 'web'))
);

CREATE INDEX "app_events_userid_createdAt_idx" ON "app_events"("userid", "createdAt");
CREATE INDEX "app_events_type_createdAt_idx" ON "app_events"("type", "createdAt");

ALTER TABLE "app_events" ADD CONSTRAINT "app_events_userid_fkey"
  FOREIGN KEY ("userid") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
