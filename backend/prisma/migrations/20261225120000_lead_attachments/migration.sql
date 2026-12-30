-- 线索附件：文件本体存放在七牛云对象存储，数据库只保存元数据
CREATE TABLE IF NOT EXISTS "attachment" (
    "id" TEXT NOT NULL,
    "owner_openid" TEXT NOT NULL,
    "lead_id" TEXT,
    "case_type_id" TEXT NOT NULL,
    "field_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "ext" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "storage_key" TEXT NOT NULL,
    "hash" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'pending',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attachment_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "attachment_storage_key_key" ON "attachment"("storage_key");
CREATE INDEX IF NOT EXISTS "attachment_lead_id_idx" ON "attachment"("lead_id");
CREATE INDEX IF NOT EXISTS "attachment_owner_openid_status_idx" ON "attachment"("owner_openid", "status");
CREATE INDEX IF NOT EXISTS "attachment_status_created_at_idx" ON "attachment"("status", "created_at");

DO $$ BEGIN
    ALTER TABLE "attachment" ADD CONSTRAINT "attachment_lead_id_fkey"
        FOREIGN KEY ("lead_id") REFERENCES "lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
