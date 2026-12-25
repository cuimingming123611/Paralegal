-- 四个场景各自绑定模型。已有的单一绑定复制到全部场景，避免解绑。
ALTER TABLE "agent" ADD COLUMN "followup_model_id" TEXT,
ADD COLUMN "summary_model_id" TEXT,
ADD COLUMN "analysis_model_id" TEXT,
ADD COLUMN "advice_model_id" TEXT;

UPDATE "agent"
SET "followup_model_id" = "model_id",
    "summary_model_id" = "model_id",
    "analysis_model_id" = "model_id",
    "advice_model_id" = "model_id"
WHERE "model_id" IS NOT NULL;

ALTER TABLE "agent" DROP CONSTRAINT "agent_model_id_fkey";
ALTER TABLE "agent" DROP COLUMN "model_id";

ALTER TABLE "agent" ADD CONSTRAINT "agent_followup_model_id_fkey" FOREIGN KEY ("followup_model_id") REFERENCES "llm_model"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "agent" ADD CONSTRAINT "agent_summary_model_id_fkey" FOREIGN KEY ("summary_model_id") REFERENCES "llm_model"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "agent" ADD CONSTRAINT "agent_analysis_model_id_fkey" FOREIGN KEY ("analysis_model_id") REFERENCES "llm_model"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "agent" ADD CONSTRAINT "agent_advice_model_id_fkey" FOREIGN KEY ("advice_model_id") REFERENCES "llm_model"("id") ON DELETE SET NULL ON UPDATE CASCADE;
