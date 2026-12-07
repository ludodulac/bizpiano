import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac,webcrypto} from 'node:crypto';
import worker,{signed,events} from './worker.mjs';
globalThis.crypto ||= webcrypto;
test('valid signature only',async()=>{
 const raw=new TextEncoder().encode('{"object":"instagram"}');
 const sig='sha256='+createHmac('sha256','secret').update(raw).digest('hex');
 assert(await signed(raw,sig,'secret'));assert(!await signed(raw,sig,'wrong'));assert(!await signed(raw,'','secret'));
});
test('ignore other accounts and outgoing messages',()=>{
 const message={sender:{id:'2'},recipient:{id:'1'},message:{mid:'a',text:'accords'}};
 const payload={object:'instagram',entry:[{id:'1',messaging:[message,{...message,message:{...message.message,is_echo:true}}],changes:[{field:'comments',value:{id:'c',from:{id:'2'},text:'accords'}},{field:'comments',value:{id:'d',from:{id:'1'},text:'accords'}}]},{id:'3',messaging:[message]}]};
 assert.deepEqual(events(payload,'1').map(e=>e.id),['comment:c','message:a']);
});
test('admin closed by default',async()=>{assert.equal((await worker.fetch(new Request('https://example.com/api/rules'),{})).status,401);});
test('webhook challenge',async()=>{const r=await worker.fetch(new Request('https://example.com/webhook?hub.mode=subscribe&hub.verify_token=abc&hub.challenge=123'),{VERIFY_TOKEN:'abc'});assert.equal(await r.text(),'123');});
