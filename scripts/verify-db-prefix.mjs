#!/usr/bin/env node
/**
 * CNBDS Database Table Naming Enforcer
 * Bắt buộc 100% bảng CSDL trong Prisma Schema, SQL Migrations và Supabase Realtime
 * đều phải mang tiếp đầu ngữ `cnbds_`. Chạy trong `npm run lint`, `npm run verify:db-prefix` và CI/CD.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const REQUIRED_PREFIX = 'cnbds_';
const ALLOWED_SYSTEM_TABLES = new Set(['_prisma_migrations', 'spatial_ref_sys']);

const errors = [];

// 1. Verify every model in apps/api/prisma/schema.prisma has @@map("cnbds_...")
const schemaPath = path.join(ROOT, 'apps', 'api', 'prisma', 'schema.prisma');
const schemaContent = fs.readFileSync(schemaPath, 'utf8');
const modelRegex = /model\s+(\w+)\s*\{([\s\S]*?)\n\}/g;
let match;
let modelCount = 0;

while ((match = modelRegex.exec(schemaContent)) !== null) {
  modelCount++;
  const [, modelName, body] = match;
  const mapMatch = body.match(/@@map\(\s*"([^"]+)"\s*\)/);
  if (!mapMatch) {
    errors.push(
      `[Prisma] Model "${modelName}" thiếu @@map("${REQUIRED_PREFIX}...") trong apps/api/prisma/schema.prisma`,
    );
  } else if (!mapMatch[1].startsWith(REQUIRED_PREFIX)) {
    errors.push(
      `[Prisma] Model "${modelName}" map tới bảng "${mapMatch[1]}" — BẮT BUỘC phải bắt đầu bằng "${REQUIRED_PREFIX}"`,
    );
  }
}

if (modelCount === 0) {
  errors.push('[Prisma] Không tìm thấy model nào trong schema.prisma');
}

// 2. Verify every CREATE TABLE in apps/api/prisma/migrations/**/*.sql starts with cnbds_
const migrationsDir = path.join(ROOT, 'apps', 'api', 'prisma', 'migrations');
function walkSql(dir) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkSql(full));
    } else if (entry.isFile() && entry.name.endsWith('.sql')) {
      results.push(full);
    }
  }
  return results;
}

const sqlFiles = walkSql(migrationsDir);
let sqlTableCount = 0;
for (const file of sqlFiles) {
  const sql = fs
    .readFileSync(file, 'utf8')
    .replace(/--.*$/gm, '')
    .replace(/'[^']*'/g, "''");
  const createTableRegex =
    /(?:^|;)\s*CREATE\s+(?:UNLOGGED\s+|TEMP\s+|TEMPORARY\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:"?public"?\.)?"?([a-zA-Z0-9_]+)"?/gim;
  let tblMatch;
  while ((tblMatch = createTableRegex.exec(sql)) !== null) {
    sqlTableCount++;
    const tbl = tblMatch[1];
    if (!tbl.startsWith(REQUIRED_PREFIX) && !ALLOWED_SYSTEM_TABLES.has(tbl)) {
      errors.push(
        `[SQL Migration] Bảng "${tbl}" trong ${path.relative(ROOT, file)} KHÔNG bắt đầu bằng "${REQUIRED_PREFIX}"`,
      );
    }
  }
}

// 3. Verify Supabase Realtime subscriptions in apps/web/src/hooks/useRealtimeMetrics.ts
const realtimeHookPath = path.join(ROOT, 'apps', 'web', 'src', 'hooks', 'useRealtimeMetrics.ts');
if (fs.existsSync(realtimeHookPath)) {
  const hookContent = fs.readFileSync(realtimeHookPath, 'utf8');
  const tablesArrayMatch = hookContent.match(/const\s+tables\s*=\s*\[([\s\S]*?)\]/);
  if (tablesArrayMatch) {
    const tableNames = [...tablesArrayMatch[1].matchAll(/['"]([^'"]+)['"]/g)].map((m) => m[1]);
    for (const tbl of tableNames) {
      if (!tbl.startsWith(REQUIRED_PREFIX)) {
        errors.push(
          `[Realtime Hook] Bảng "${tbl}" trong useRealtimeMetrics.ts KHÔNG bắt đầu bằng "${REQUIRED_PREFIX}"`,
        );
      }
    }
  }
}

if (errors.length > 0) {
  console.error('❌ VI PHẠM QUY TẮC TIẾP ĐẦU NGỮ BẢNG CSDL (`cnbds_`):');
  for (const err of errors) {
    console.error(`   - ${err}`);
  }
  process.exit(1);
}

console.log(
  `✅ Verified cnbds_ table prefix compliance: ${modelCount} Prisma models & ${sqlTableCount} SQL tables checked (100% cnbds_*).`,
);
