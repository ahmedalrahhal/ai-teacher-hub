import { createClient } from '@libsql/client';
import fs from 'fs';
const c = createClient({ url: fs.readFileSync('/tmp/turso_url.txt','utf8').trim(), authToken: fs.readFileSync('/tmp/turso_token.txt','utf8').trim() });
const q = async (s) => (await c.execute(s)).rows;
console.log('total demo students:', JSON.stringify(await q("SELECT COUNT(*) n FROM users WHERE is_demo=1 AND role='student'")));
console.log('distinct names:', JSON.stringify(await q("SELECT COUNT(DISTINCT full_name) n FROM users WHERE is_demo=1 AND role='student'")));
console.log('grades:', JSON.stringify(await q("SELECT grade, COUNT(*) n FROM users WHERE is_demo=1 AND role='student' GROUP BY grade ORDER BY CAST(grade AS INTEGER)")));
console.log('top5:', JSON.stringify(await q("SELECT full_name, grade, points FROM users WHERE is_demo=1 AND role='student' ORDER BY points DESC LIMIT 5")));
console.log('dup names:', JSON.stringify(await q("SELECT full_name, COUNT(*) n FROM users WHERE is_demo=1 AND role='student' GROUP BY full_name HAVING COUNT(*)>1")));
