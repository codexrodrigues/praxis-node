import 'dotenv/config';
import fs from 'fs';
import path from 'path';

function transformJavaDataSqlToNode(sql: string): string {
  // 1) Adapt enderecos: add funcionario_id as a 1:1 mapping with the address id
  const endBlockRe = /INSERT INTO\s+enderecos\s*\(id,\s*logradouro,\s*numero,\s*complemento,\s*bairro,\s*cidade,\s*estado,\s*cep\)\s*VALUES([\s\S]*?)\s*;/m;
  sql = sql.replace(endBlockRe, (_m, valuesPart: string) => {
    const tupleRe = /\(([^\)]*)\)/g;
    const tuples: string[] = [];
    let match: RegExpExecArray | null;
    while ((match = tupleRe.exec(valuesPart)) !== null) {
      const fields = match[1];
      const parts = fields.split(',');
      const idRaw = parts[0]?.trim();
      const id = Number(idRaw?.replace(/[^0-9-]/g, ''));
      const withFk = `${fields.trim()}, ${Number.isFinite(id) ? id : 'NULL'}`;
      tuples.push(`(${withFk})`);
    }
    const joined = tuples.map((t, i) => `    ${t}${i === tuples.length - 1 ? '' : ','}`).join('\n');
    return `INSERT INTO enderecos (id, logradouro, numero, complemento, bairro, cidade, estado, cep, funcionario_id) VALUES\n${joined};`;
  });

  // 2) Adapt funcionarios: remove endereco_id column and its values
  const funcBlockRe = /INSERT INTO\s+funcionarios\s*\(([^\)]*)\)\s*VALUES([\s\S]*?)\s*;/m;
  sql = sql.replace(funcBlockRe, (_m, columnsPart: string, valuesPart: string) => {
    const newCols = columnsPart.replace(/,\s*endereco_id\s*/i, '');
    const tupleRe = /\(([^\)]*)\)/g;
    const tuples: string[] = [];
    let match: RegExpExecArray | null;
    while ((match = tupleRe.exec(valuesPart)) !== null) {
      const fields = match[1];
      const parts = fields.split(',');
      // remove last field (endereco_id)
      const trimmed = parts.slice(0, -1).join(',').trim();
      tuples.push(`(${trimmed})`);
    }
    const joined = tuples.map((t, i) => `    ${t}${i === tuples.length - 1 ? '' : ','}`).join('\n');
    return `INSERT INTO funcionarios (${newCols}) VALUES\n${joined};`;
  });

  return sql;
}

async function run() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is required');

  // Use node-postgres client to execute multi-statement SQL
  const { Pool } = await import('pg');
  const pool = new Pool({ connectionString: url });

  // Locate Java data.sql relative to this repo
  const sqlPath = path.resolve(process.cwd(), '../../../examples/praxis-backend-libs-sample-app/src/main/resources/data.sql');
  if (!fs.existsSync(sqlPath)) throw new Error(`data.sql not found at ${sqlPath}`);
  const sqlText = fs.readFileSync(sqlPath, 'utf-8');
  const adapted = transformJavaDataSqlToNode(sqlText);

  await pool.query(adapted);
  await pool.end();
  // eslint-disable-next-line no-console
  console.log('Seeded database from Java data.sql');
}

run().catch((err) => { console.error(err); process.exit(1); });
