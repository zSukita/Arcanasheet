DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'Campaign' AND column_name = 'inviteCode'
  ) THEN
    ALTER TABLE "Campaign" ADD COLUMN "inviteCode" TEXT;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE schemaname = 'public' AND indexname = 'Campaign_inviteCode_key'
  ) THEN
    CREATE UNIQUE INDEX "Campaign_inviteCode_key" ON "Campaign"("inviteCode");
  END IF;
END $$;
