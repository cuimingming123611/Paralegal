import { createHash, createHmac } from 'crypto';
import * as https from 'https';
import { DriverAdapterError, type ColumnType, type IsolationLevel, type SqlDriverAdapter, type SqlQuery, type SqlResultSet, type Transaction } from '@prisma/driver-adapter-utils';

const Column = {
  Int32: 0,
  Int64: 1,
  Float: 2,
  Double: 3,
  Numeric: 4,
  Boolean: 5,
  Text: 7,
  Date: 8,
  Time: 9,
  DateTime: 10,
  Json: 11,
  Int32Array: 64,
  Int64Array: 65,
  FloatArray: 66,
  DoubleArray: 67,
  NumericArray: 68,
  BooleanArray: 69,
  TextArray: 71,
  DateTimeArray: 74,
  JsonArray: 75,
} as const;

const PG_COLUMN: Record<string, ColumnType> = {
  int2: Column.Int32,
  int4: Column.Int32,
  int8: Column.Int64,
  float4: Column.Float,
  float8: Column.Double,
  numeric: Column.Numeric,
  bool: Column.Boolean,
  text: Column.Text,
  varchar: Column.Text,
  bpchar: Column.Text,
  name: Column.Text,
  date: Column.Date,
  time: Column.Time,
  timetz: Column.Time,
  timestamp: Column.DateTime,
  timestamptz: Column.DateTime,
  json: Column.Json,
  jsonb: Column.Json,
  _int2: Column.Int32Array,
  _int4: Column.Int32Array,
  _int8: Column.Int64Array,
  _float4: Column.FloatArray,
  _float8: Column.DoubleArray,
  _numeric: Column.NumericArray,
  _bool: Column.BooleanArray,
  _text: Column.TextArray,
  _varchar: Column.TextArray,
  _timestamp: Column.DateTimeArray,
  _timestamptz: Column.DateTimeArray,
  _json: Column.JsonArray,
  _jsonb: Column.JsonArray,
};

type ArgType = SqlQuery['argTypes'][number];
type Cell = string | null;

interface PgResult {
  columns: string[];
  columnTypes: string[];
  rows: Cell[][];
  affectedRows: number;
}

interface TempCredential {
  secretId: string;
  secretKey: string;
  token: string;
  expires: number;
}

const agent = new https.Agent({ keepAlive: true, maxSockets: 8 });
let cachedCredential: TempCredential | null = null;
let credentialTask: Promise<TempCredential> | null = null;

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`缺少环境变量 ${name}`);
  return value;
}

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

function hmac(key: string | Buffer, value: string): Buffer {
  return createHmac('sha256', key).update(value).digest();
}

function postJson(url: string, body: string, headers: Record<string, string>): Promise<{ status: number; body: string }> {
  const target = new URL(url);
  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        hostname: target.hostname,
        path: target.pathname,
        method: 'POST',
        agent,
        headers: { ...headers, 'Content-Length': Buffer.byteLength(body) },
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => resolve({ status: res.statusCode || 0, body: Buffer.concat(chunks).toString('utf8') }));
      },
    );
    req.setTimeout(60_000, () => req.destroy(new Error('CloudBase 请求超时')));
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

async function tempCredential(): Promise<TempCredential> {
  if (cachedCredential && cachedCredential.expires - Date.now() > 60_000) return cachedCredential;
  if (!credentialTask) {
    credentialTask = exchangeCredential().finally(() => {
      credentialTask = null;
    });
  }
  return credentialTask;
}

async function exchangeCredential(): Promise<TempCredential> {
  const envId = requiredEnv('CLOUDBASE_ENV_ID');
  const apiKey = requiredEnv('CLOUDBASE_API_KEY');
  const region = process.env.CLOUDBASE_REGION || 'ap-shanghai';
  const response = await postJson(
    `https://${envId}.${region}.tcb-api.tencentcloudapi.com/capi/credential`,
    JSON.stringify({ env: envId }),
    { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
  );
  let parsed: { code?: number; message?: string; data?: { TmpSecretId?: string; TmpSecretKey?: string; Token?: string; ExpiredTime?: number } } = {};
  try {
    parsed = JSON.parse(response.body);
  } catch {
    throw new DriverAdapterError({ kind: 'AuthenticationFailed', user: undefined, originalMessage: '临时密钥响应无法解析' });
  }
  if (parsed.code !== 0 || !parsed.data?.TmpSecretId || !parsed.data.TmpSecretKey || !parsed.data.Token) {
    throw new DriverAdapterError({
      kind: 'AuthenticationFailed',
      user: undefined,
      originalMessage: parsed.message || 'API Key 无法换取临时密钥',
    });
  }
  cachedCredential = {
    secretId: parsed.data.TmpSecretId,
    secretKey: parsed.data.TmpSecretKey,
    token: parsed.data.Token,
    expires: (parsed.data.ExpiredTime || 0) * 1000,
  };
  return cachedCredential;
}

function authorization(credential: TempCredential, payload: string, timestamp: number): string {
  const date = new Date(timestamp * 1000).toISOString().slice(0, 10);
  const canonical = [
    'POST',
    '/',
    '',
    'content-type:application/json',
    'host:tcb.tencentcloudapi.com',
    '',
    'content-type;host',
    sha256(payload),
  ].join('\n');
  const scope = `${date}/tcb/tc3_request`;
  const stringToSign = ['TC3-HMAC-SHA256', String(timestamp), scope, sha256(canonical)].join('\n');
  const signingKey = hmac(hmac(hmac(`TC3${credential.secretKey}`, date), 'tcb'), 'tc3_request');
  const signature = createHmac('sha256', signingKey).update(stringToSign).digest('hex');
  return `TC3-HMAC-SHA256 Credential=${credential.secretId}/${scope}, SignedHeaders=content-type;host, Signature=${signature}`;
}

function sqlState(message: string): string {
  return message.match(/SQLSTATE (\w+)/)?.[1] || message.match(/\b(22\d{3}|23\d{3}|25\d{3}|28\d{3}|42\d{3})\b/)?.[1] || 'N/A';
}

function driverError(code: string, message: string): DriverAdapterError {
  const state = sqlState(message);
  const original = { originalCode: state === 'N/A' ? code : state, originalMessage: message.slice(0, 500) };
  if (state === '23505') {
    const fields = message.match(/Key \(([^)]+)\)/)?.[1]?.split(', ');
    return new DriverAdapterError({ ...original, kind: 'UniqueConstraintViolation', constraint: fields ? { fields } : undefined });
  }
  if (state === '23502') return new DriverAdapterError({ ...original, kind: 'NullConstraintViolation' });
  if (state === '23503') return new DriverAdapterError({ ...original, kind: 'ForeignKeyConstraintViolation' });
  if (state === '42P01') {
    return new DriverAdapterError({ ...original, kind: 'TableDoesNotExist', table: message.match(/relation "([^"]+)"/)?.[1] });
  }
  if (state === '42703') {
    return new DriverAdapterError({ ...original, kind: 'ColumnNotFound', column: message.match(/column "([^"]+)"/)?.[1] });
  }
  return new DriverAdapterError({
    ...original,
    kind: 'postgres',
    code: state === 'N/A' ? code : state,
    severity: 'ERROR',
    message: message.slice(0, 500),
    detail: undefined,
    column: undefined,
    hint: undefined,
  });
}

async function callSql(sql: string, attempt = 1): Promise<PgResult> {
  const envId = requiredEnv('CLOUDBASE_ENV_ID');
  const payload = JSON.stringify({ EnvId: envId, Sql: sql });
  const credential = await tempCredential();
  const timestamp = Math.floor(Date.now() / 1000);
  const response = await postJson('https://tcb.tencentcloudapi.com', payload, {
    Authorization: authorization(credential, payload, timestamp),
    'Content-Type': 'application/json',
    Host: 'tcb.tencentcloudapi.com',
    'X-TC-Action': 'ExecutePGSql',
    'X-TC-Version': '2018-06-08',
    'X-TC-Timestamp': String(timestamp),
    'X-TC-Region': process.env.CLOUDBASE_REGION || 'ap-shanghai',
    'X-TC-Token': credential.token,
  });
  let parsed: { Response?: { Error?: { Code?: string; Message?: string }; Columns?: string[]; ColumnTypes?: string[]; Rows?: string[]; AffectedRows?: number } } = {};
  try {
    parsed = JSON.parse(response.body);
  } catch {
    throw new Error('CloudBase SQL 响应无法解析');
  }
  const error = parsed.Response?.Error;
  if (error?.Code === 'AuthFailure.TokenFailure' && attempt < 2) {
    cachedCredential = null;
    return callSql(sql, attempt + 1);
  }
  if ((error?.Code || '').includes('RequestLimit') && attempt < 4) {
    await new Promise((resolve) => setTimeout(resolve, 200 * attempt));
    return callSql(sql, attempt + 1);
  }
  if (error) throw driverError(error.Code || 'ExecutePGSql', error.Message || 'SQL 执行失败');
  const data = parsed.Response || {};
  const result = {
    columns: data.Columns || [],
    columnTypes: data.ColumnTypes || [],
    rows: (data.Rows || []).map((row) => JSON.parse(row) as Cell[]),
    affectedRows: data.AffectedRows || 0,
  };
  return result;
}

async function executeManagedSql(sql: string): Promise<PgResult> {
  const wantsRows = /\bRETURNING\b/i.test(sql);
  const deleting = /^\s*delete\b/i.test(sql);
  const snapshot = wantsRows && deleting ? await callSql(readBack(sql) || 'SELECT 1 WHERE false') : null;
  const result = await callSql(sql);
  if (result.rows.length || !wantsRows || result.affectedRows === 0) return result;
  if (snapshot?.rows.length) return { ...snapshot, affectedRows: result.affectedRows };
  const follow = readBack(sql) || insertReadBack(sql);
  return follow && !deleting ? callSql(follow) : result;
}

function formatUtcTimestamp(date: Date): string {
  const pad = (n: number, width = 2) => String(n).padStart(width, '0');
  return `${pad(date.getUTCFullYear(), 4)}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}.${pad(date.getUTCMilliseconds(), 3)}`;
}

function quote(value: string): string {
  return `'${value.replace(/'/g, "''")}'`;
}

function arrayCast(argType?: ArgType): string {
  switch (argType?.scalarType) {
    case 'int':
      return 'int4';
    case 'bigint':
      return 'int8';
    case 'float':
      return 'float8';
    case 'decimal':
      return 'numeric';
    case 'boolean':
      return 'bool';
    case 'json':
      return 'jsonb';
    case 'datetime':
      return 'timestamp';
    default:
      return 'text';
  }
}

function literal(value: unknown, argType?: ArgType): string {
  if (value == null) return 'NULL';
  if (Array.isArray(value) && argType?.arity === 'list') {
    const element = { ...argType, arity: 'scalar' as const };
    if (!value.length) return `ARRAY[]::${arrayCast(element)}[]`;
    return `ARRAY[${value.map((item) => literal(item, element)).join(',')}]`;
  }
  if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE';
  if (typeof value === 'bigint') return value.toString();
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new Error('SQL 参数不是有限数字');
    return String(value);
  }
  if (value instanceof Date || (typeof value === 'string' && argType?.scalarType === 'datetime')) {
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return quote(String(value));
    return quote(formatUtcTimestamp(date));
  }
  if (argType?.scalarType === 'json') {
    const json = typeof value === 'string' ? value : JSON.stringify(value);
    return `${quote(json)}::jsonb`;
  }
  if (typeof value === 'object') return `${quote(JSON.stringify(value))}::jsonb`;
  return quote(String(value));
}

function bindSql(sql: string, args: unknown[], argTypes: ArgType[]): string {
  let out = '';
  let quoteChar: "'" | '"' | null = null;
  for (let i = 0; i < sql.length; i++) {
    const char = sql[i];
    if (quoteChar) {
      out += char;
      if (char === quoteChar) {
        if (sql[i + 1] === quoteChar) out += sql[++i];
        else quoteChar = null;
      }
      continue;
    }
    if (char === "'" || char === '"') {
      quoteChar = char;
      out += char;
      continue;
    }
    if (char === '$') {
      let digits = '';
      let cursor = i + 1;
      while (cursor < sql.length && sql[cursor] >= '0' && sql[cursor] <= '9') digits += sql[cursor++];
      if (digits) {
        const index = Number(digits) - 1;
        out += literal(args[index], argTypes[index]);
        i = cursor - 1;
        continue;
      }
    }
    out += char;
  }
  return out;
}

function normalizeDateTime(value: string): string {
  const matched = value.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})(\.\d+)?(?:([+-]\d{2})(?::?(\d{2}))?)?$/);
  if (!matched) return value;
  const fraction = matched[3] ? matched[3].slice(0, 4) : '';
  const zone = matched[4] ? `${matched[4]}:${matched[5] || '00'}` : '+00:00';
  return `${matched[1]}T${matched[2]}${fraction}${zone}`;
}

function parsePgArray(value: string): Array<string | null> {
  if (value === '{}') return [];
  const body = value.startsWith('{') && value.endsWith('}') ? value.slice(1, -1) : value;
  const items: Array<string | null> = [];
  let index = 0;
  while (index < body.length) {
    if (body[index] === '"') {
      let text = '';
      index++;
      while (index < body.length) {
        if (body[index] === '\\') {
          text += body[index + 1] || '';
          index += 2;
          continue;
        }
        if (body[index] === '"') {
          index++;
          break;
        }
        text += body[index++];
      }
      items.push(text);
    } else {
      let text = '';
      while (index < body.length && body[index] !== ',') text += body[index++];
      items.push(text === 'NULL' ? null : text);
    }
    if (body[index] === ',') index++;
  }
  return items;
}

function columnOf(pgType: string): ColumnType {
  const key = pgType.toLowerCase();
  if (PG_COLUMN[key] !== undefined) return PG_COLUMN[key];
  if (key === 'double precision' || key === 'float8') return Column.Double;
  if (key === 'real' || key === 'float4') return Column.Float;
  if (key === 'integer' || key === 'bigint' || key === 'smallint') {
    return key === 'bigint' ? Column.Int64 : Column.Int32;
  }
  if (key === 'boolean') return Column.Boolean;
  if (key.includes('timestamp') || key === 'date') return key === 'date' ? Column.Date : Column.DateTime;
  if (key === 'json' || key === 'jsonb') return Column.Json;
  if (key.endsWith('[]')) return Column.TextArray;
  return Column.Text;
}

function coerce(value: Cell, pgType: string): SqlResultSet['rows'][number][number] {
  if (value == null) return null;
  const column = columnOf(pgType);
  switch (column) {
    case Column.Int32:
    case Column.Float:
    case Column.Double:
      return Number(value);
    case Column.Int64:
    case Column.Numeric:
      return value;
    case Column.Boolean:
      return value === 'true' || value === 't';
    case Column.DateTime:
      return normalizeDateTime(value);
    case Column.Date:
      return value.slice(0, 10);
    case Column.Json:
    case Column.JsonArray:
      return value;
    case Column.TextArray:
      return parsePgArray(value);
    case Column.Int32Array:
    case Column.FloatArray:
    case Column.DoubleArray:
      return parsePgArray(value).map((item) => (item == null ? null : Number(item)));
    case Column.Int64Array:
    case Column.NumericArray:
      return parsePgArray(value);
    case Column.BooleanArray:
      return parsePgArray(value).map((item) => (item == null ? null : item === 'true' || item === 't'));
    case Column.DateTimeArray:
      return parsePgArray(value).map((item) => (item == null ? null : normalizeDateTime(item)));
    default:
      return value;
  }
}

/** 云数据库的 INSERT RETURNING 只有影响行数。按写入的 id 再查一次，Prisma 才能拿到新行。 */
function insertReadBack(sql: string): string | null {
  if (!/^\s*insert\b/i.test(sql)) return null;
  const matched = sql.match(
    /^\s*insert\s+into\s+((?:"[^"]+"\.)?"[^"]+"|[A-Za-z_][\w$]*)\s*\(([\s\S]*?)\)\s*values\s*\(([\s\S]*)\)\s*returning\b([\s\S]+)$/i,
  );
  if (!matched) return null;
  const table = matched[1];
  const cols = splitTopLevel(matched[2], ',').map((col) => col.trim());
  const vals = splitTopLevel(matched[3], ',').map((val) => val.trim());
  const idx = cols.findIndex((col) => col === 'id' || /(?:^|\.)"id"$/.test(col));
  if (idx < 0 || !vals[idx]) return null;
  return `SELECT ${matched[4].trim()} FROM ${table} WHERE ${table}."id" = ${vals[idx]}`;
}

function readBack(sql: string): string | null {
  const returning = sql.match(/\bRETURNING\b([\s\S]+)$/i);
  const where = sql.match(/\bWHERE\b([\s\S]+?)\bRETURNING\b/i);
  const table = sql.match(/\b(?:INTO|UPDATE|FROM)\s+((?:"[^"]+"\.)?"[^"]+"|[A-Za-z_][\w$]*)/i);
  if (!returning || !where || !table) return null;
  return `SELECT ${returning[1].trim()} FROM ${table[1]} WHERE ${where[1].trim()}`;
}

function isTxnControl(sql: string): boolean {
  return /^(begin|commit|rollback|savepoint|release|deallocate|discard)\b/i.test(sql.trim());
}

function splitTopLevel(input: string, separator: string): string[] {
  const parts: string[] = [];
  let current = '';
  let depth = 0;
  let quote: "'" | '"' | null = null;
  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    if (quote) {
      current += char;
      if (char === quote) {
        if (input[i + 1] === quote) current += input[++i];
        else quote = null;
      }
      continue;
    }
    if (char === "'" || char === '"') {
      quote = char;
      current += char;
      continue;
    }
    if (char === '(') depth++;
    if (char === ')') depth = Math.max(0, depth - 1);
    if (char === separator && depth === 0) {
      parts.push(current);
      current = '';
      continue;
    }
    current += char;
  }
  if (current.trim()) parts.push(current);
  return parts;
}

function selectOutputs(sql: string): Array<{ name: string; expr: string }> {
  const compact = sql.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/--.*$/gm, ' ').trim();
  let depth = 0;
  let quote: "'" | '"' | null = null;
  let selectAt = -1;
  let fromAt = -1;
  for (let i = 0; i < compact.length; i++) {
    const char = compact[i];
    if (quote) {
      if (char === quote) {
        if (compact[i + 1] === quote) i++;
        else quote = null;
      }
      continue;
    }
    if (char === "'" || char === '"') {
      quote = char;
      continue;
    }
    if (char === '(') depth++;
    else if (char === ')') depth = Math.max(0, depth - 1);
    else if (depth === 0) {
      const rest = compact.slice(i);
      const previous = i === 0 ? ' ' : compact[i - 1];
      if (selectAt === -1 && !/[\w"]/.test(previous) && /^select\b/i.test(rest)) selectAt = i + 6;
      else if (selectAt !== -1 && !/[\w"]/.test(previous) && /^from\b/i.test(rest)) {
        fromAt = i;
        break;
      }
    }
  }
  if (selectAt === -1) return [];
  return splitTopLevel(compact.slice(selectAt, fromAt === -1 ? undefined : fromAt), ',').map((expr) => {
    const trimmed = expr.trim();
    const alias = trimmed.match(/\bas\s+"([^"]+)"\s*$/i) || trimmed.match(/\bas\s+([A-Za-z_][\w$]*)\s*$/i);
    if (alias) return { name: alias[1], expr: trimmed };
    const quoted = [...trimmed.matchAll(/"([^"]+)"/g)];
    if (quoted.length) return { name: quoted[quoted.length - 1][1], expr: trimmed };
    return { name: trimmed.match(/([A-Za-z_][\w$]*)$/)?.[1] || trimmed, expr: trimmed };
  });
}

export function splitSqlScript(script: string): string[] {
  const statements: string[] = [];
  let current = '';
  let quote: "'" | '"' | null = null;
  for (let i = 0; i < script.length; i++) {
    if (!quote && script.startsWith('--', i)) {
      const newline = script.indexOf('\n', i);
      i = newline === -1 ? script.length : newline;
      continue;
    }
    const char = script[i];
    if (quote) {
      current += char;
      if (char === quote) {
        if (script[i + 1] === quote) current += script[++i];
        else quote = null;
      }
      continue;
    }
    if (char === "'" || char === '"') {
      quote = char;
      current += char;
      continue;
    }
    if (char === ';') {
      if (current.trim()) statements.push(current.trim());
      current = '';
      continue;
    }
    current += char;
  }
  if (current.trim()) statements.push(current.trim());
  return statements;
}

class CloudBaseQueryable {
  readonly provider = 'postgres' as const;
  readonly adapterName = 'cloudbase-pg';

  async queryRaw(query: SqlQuery): Promise<SqlResultSet> {
    const sql = query.sql.trim().replace(/;+\s*$/, '');
    if (isTxnControl(sql)) return { columnNames: [], columnTypes: [], rows: [] };
    const result = await executeManagedSql(bindSql(sql, query.args, query.argTypes));
    const outputs = selectOutputs(sql);
    const columnNames = result.columns.length ? result.columns : outputs.map((item) => item.name);
    const columnTypes = columnNames.map((_, index) => columnOf(result.columnTypes[index] || 'text'));
    return {
      columnNames,
      columnTypes,
      rows: result.rows.map((row) => columnNames.map((_, index) => coerce(row[index] ?? null, result.columnTypes[index] || 'text'))),
    };
  }

  async executeRaw(query: SqlQuery): Promise<number> {
    const sql = query.sql.trim().replace(/;+\s*$/, '');
    if (isTxnControl(sql)) return 0;
    const result = await executeManagedSql(bindSql(sql, query.args, query.argTypes));
    return result.affectedRows || result.rows.length;
  }
}

class CloudBaseTransaction extends CloudBaseQueryable implements Transaction {
  readonly options = { usePhantomQuery: false };
  async commit(): Promise<void> {}
  async rollback(): Promise<void> {}
}

class CloudBaseAdapter extends CloudBaseQueryable implements SqlDriverAdapter {
  async startTransaction(_isolationLevel?: IsolationLevel): Promise<Transaction> {
    return new CloudBaseTransaction();
  }

  async executeScript(script: string): Promise<void> {
    for (const statement of splitSqlScript(script)) await executeManagedSql(statement);
  }

  getConnectionInfo() {
    return { schemaName: 'public', supportsRelationJoins: false };
  }

  async dispose(): Promise<void> {}
}

export class CloudBasePgAdapterFactory {
  readonly provider = 'postgres' as const;
  readonly adapterName = 'cloudbase-pg';

  async connect(): Promise<SqlDriverAdapter> {
    requiredEnv('CLOUDBASE_ENV_ID');
    requiredEnv('CLOUDBASE_API_KEY');
    return new CloudBaseAdapter();
  }
}
