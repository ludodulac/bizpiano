import {sendAction} from './meta.mjs';
import {validateRule,tokens,selectRule,buildActions} from '../espace/instagram-rules.mjs';
const json=(v,status=200)=>Response.json(v,{status,headers:{'Cache-Control':'no-store'}});
const enc=new TextEncoder();
async function equal(a,b){
  const [x,y]=await Promise.all([a,b].map(v=>crypto.subtle.digest('SHA-256',enc.encode(v))));
  const u=new Uint8Array(x),w=new Uint8Array(y);let diff=0;for(let i=0;i<u.length;i++)diff|=u[i]^w[i];return diff===0;
}
export async function signed(raw,signature,secret){
  if(!secret||!/^sha256=[a-f0-9]{64}$/.test(signature||''))return false;
  const key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  const mac=await crypto.subtle.sign('HMAC',key,raw);
  return equal(signature,'sha256='+Array.from(new Uint8Array(mac),v=>v.toString(16).padStart(2,'0')).join(''));
}
export function events(payload,account){
  if(payload?.object!=='instagram'||!account)return [];
  const out=[];
  for(const entry of payload.entry||[]){
    if(String(entry.id)!==String(account))continue;
    for(const c of entry.changes||[]){
      const v=c.value;
      if(c.field==='comments'&&v?.id&&v.from?.id&&String(v.from.id)!==String(account)&&typeof v.text==='string')
        out.push({id:'comment:'+v.id,target:String(v.id),type:'comment',text:v.text});
    }
    for(const m of entry.messaging||[]){
      if(m.message?.mid&&!m.message.is_echo&&!m.message.is_deleted&&m.sender?.id&&String(m.sender.id)!==String(account)&&String(m.recipient?.id)===String(account)&&typeof m.message.text==='string')
        out.push({id:'message:'+m.message.mid,target:String(m.sender.id),type:'message',text:m.message.text});
    }
  }
  return out;
}
async function rules(db){return (await db.prepare('SELECT config FROM rules ORDER BY id').all()).results.map(r=>validateRule(JSON.parse(r.config)));}
async function processEvents(env,payload){
  const configured=await rules(env.DB);
  for(const event of events(payload,env.IG_ACCOUNT_ID)){
    for(const action of buildActions(selectRule(configured,event.text,event.type),event.type)){
      const claim=await env.DB.prepare("INSERT OR IGNORE INTO deliveries(event_id,action,status) VALUES (?,?,'pending')").bind(event.id,action.type).run();
      if(claim.meta.changes!==1)continue;
      let status;
      try{status=await sendAction(env,event,action);}catch{status='failed';}
      await env.DB.prepare('UPDATE deliveries SET status=? WHERE event_id=? AND action=?').bind(status,event.id,action.type).run();
    }
  }
}
async function handle(request,env){
  const url=new URL(request.url);
  try{
    if(url.pathname==='/webhook'){
      if(request.method==='GET'){
        const token=url.searchParams.get('hub.verify_token')||'';
        if(env.VERIFY_TOKEN&&url.searchParams.get('hub.mode')==='subscribe'&&await equal(token,env.VERIFY_TOKEN))return new Response(url.searchParams.get('hub.challenge')||'');
        return json({error:'Forbidden'},403);
      }
      if(request.method!=='POST')return json({error:'Method'},405);
      const raw=await request.arrayBuffer();
      if(raw.byteLength>1024*1024)return json({error:'Too large'},413);
      if(!await signed(raw,request.headers.get('x-hub-signature-256'),env.META_APP_SECRET))return json({error:'Forbidden'},403);
      await processEvents(env,JSON.parse(new TextDecoder().decode(raw)));
      return json({ok:true});
    }
    if(!env.ADMIN_TOKEN||!await equal(request.headers.get('Authorization')||'','Bearer '+env.ADMIN_TOKEN))return json({error:'Unauthorized'},401);
    if(url.pathname==='/api/rules'){
      if(request.method==='GET')return json(await rules(env.DB));
      if(request.method==='PUT'){
        const rule=validateRule(await request.json());
        if(!/^[a-zA-Z0-9-]{1,80}$/.test(rule.id))return json({error:'Invalid id'},400);
        await env.DB.prepare('INSERT INTO rules(id,keyword_key,config) VALUES (?,?,?) ON CONFLICT(id) DO UPDATE SET keyword_key=excluded.keyword_key,config=excluded.config').bind(rule.id,tokens(rule.keyword).join(' '),JSON.stringify(rule)).run();
        return json(rule);
      }
      if(request.method==='DELETE'){
        await env.DB.prepare('DELETE FROM rules WHERE id=?').bind(url.searchParams.get('id')||'').run();return json({ok:true});
      }
    }
    if(url.pathname==='/api/history'&&request.method==='GET')return json((await env.DB.prepare('SELECT event_id,action,status,created_at FROM deliveries ORDER BY created_at DESC LIMIT 100').all()).results);
    return json({error:'Not found'},404);
  }catch{return json({error:'Request failed'},500);}
}
export default {async fetch(request,env){
 const origin=request.headers.get('Origin');
 const allowed=Boolean(origin&&env.CRM_ORIGIN&&origin===env.CRM_ORIGIN);
 if(request.method==='OPTIONS'){
   if(!allowed)return json({error:'Forbidden'},403);
   return new Response(null,{status:204,headers:{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'GET,PUT,DELETE,OPTIONS','Access-Control-Allow-Headers':'Authorization,Content-Type','Vary':'Origin'}});
 }
 const response=await handle(request,env);
 if(allowed){response.headers.set('Access-Control-Allow-Origin',origin);response.headers.set('Vary','Origin');}
 return response;
}};
