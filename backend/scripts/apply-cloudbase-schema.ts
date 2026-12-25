import { spawnSync } from 'child_process';
import { readFileSync } from 'fs';
import { dirname, join } from 'path';
import { splitSqlScript } from '../src/prisma/cloudbase-pg';

const envId = process.env.CLOUDBASE_ENV_ID || 'fragile-skink-d8g4wbcf62c03c03d';
const cli = join(dirname(process.execPath), 'node_modules', '@cloudbase', 'cli', 'dist', 'standalone', 'cli.js');
const root = join(__dirname, '..', 'prisma', 'migrations');

function execute(statement: string): { Rows?: string[] } {
  const result = spawnSync(process.execPath, [cli, 'db', 'execute', '-e', envId, '--sql', statement, '--json'], {
    encoding: 'utf8',
  });
  const text = `${result.stdout || ''}${result.stderr || ''}`;
  if (result.status !== 0) throw new Error(text.slice(0, 800));
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  const parsed = JSON.parse(text.slice(start, end + 1));
  return parsed.data || parsed;
}

function cell(row: string, index: number): string | null {
  const value = JSON.parse(row)[index];
  return value == null ? null : String(value);
}

function apply(label: string, file: string) {
  const statements = splitSqlScript(readFileSync(file, 'utf8'));
  for (let i = 0; i < statements.length; i++) {
    try {
      execute(statements[i]);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`${label} 第 ${i + 1} 条失败：${message}`);
    }
  }
  console.log(`${label}：${statements.length} 条`);
}

function grantAppRole() {
  const found = execute("select rolname from pg_roles where rolname like 'cloudbase_read_only_user%'");
  const role = found.Rows?.[0] ? cell(found.Rows[0], 0) : null;
  if (!role) throw new Error('没有找到网关使用的数据库角色');
  const quoted = `"${role.replace(/"/g, '""')}"`;
  const statements = [
    `GRANT USAGE ON SCHEMA public TO ${quoted}`,
    `GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO ${quoted}`,
    `GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO ${quoted}`,
    `ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL PRIVILEGES ON TABLES TO ${quoted}`,
  ];
  for (const statement of statements) execute(statement);
  console.log(`已授权网关角色读写 public`);
}

function main() {
  const state = execute(
    "select to_regclass('public.admin_account') as account, exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'agent' and column_name = 'followup_model_id') as scene, exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'lawyer' and column_name = 'photo_data') as photo, exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'lead' and column_name = 'analysis_status') as analysis, exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'llm_model' and column_name = 'thinking') as thinking, to_regclass('public.attachment') is not null as attachment",
  );
  const account = state.Rows?.[0] ? cell(state.Rows[0], 0) : null;
  const scene = state.Rows?.[0] ? cell(state.Rows[0], 1) === 'true' : false;
  const photo = state.Rows?.[0] ? cell(state.Rows[0], 2) === 'true' : false;
  const analysis = state.Rows?.[0] ? cell(state.Rows[0], 3) === 'true' : false;
  const thinking = state.Rows?.[0] ? cell(state.Rows[0], 4) === 'true' : false;
  const attachment = state.Rows?.[0] ? cell(state.Rows[0], 5) === 'true' : false;
  if (!account) apply('初始化表结构', join(root, '20261205063620_init', 'migration.sql'));
  else console.log('初始化表结构：已存在');
  if (!scene) apply('案型场景模型', join(root, '20261205072000_agent_scene_models', 'migration.sql'));
  else console.log('案型场景模型：已存在');
  if (!photo) apply('律师照片', join(root, '20261206110000_lawyer_photo_data', 'migration.sql'));
  else console.log('律师照片：已存在');
  if (!analysis) apply('线索分析状态', join(root, '20261207093000_lead_analysis_status', 'migration.sql'));
  else console.log('线索分析状态：已存在');
  if (!thinking) apply('模型思考开关', join(root, '20261207160000_llm_model_thinking', 'migration.sql'));
  else console.log('模型思考开关：已存在');
  if (!attachment) apply('线索附件', join(root, '20261225120000_lead_attachments', 'migration.sql'));
  else console.log('线索附件：已存在');
  grantAppRole();
}

main();
