import { createClient } from '@libsql/client';
import fs from 'fs';
const c = createClient({ url: fs.readFileSync('/tmp/turso_url.txt','utf8').trim(), authToken: fs.readFileSync('/tmp/turso_token.txt','utf8').trim() });
const q = async (s) => (await c.execute(s)).rows;
console.log('non-demo users:', JSON.stringify(await q("SELECT id,email,role,school_id FROM users WHERE is_demo=0")));
