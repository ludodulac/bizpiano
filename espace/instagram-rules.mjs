// Pure model shared by the CRM and the future webhook service.
export function normalize(value) {
  return String(value ?? '').normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('fr').trim();
}
export function tokens(value) {
  return normalize(value).match(/[\p{L}\p{N}]+/gu) || [];
}
export function matchesKeyword(text, keyword) {
  const a=tokens(text), b=tokens(keyword);
  return b.length>0 && a.some((_,i)=>b.every((v,j)=>a[i+j]===v));
}
export function validateRule(rule) {
  if (!rule || !tokens(rule.keyword).length || String(rule.keyword).length>100) throw Error('Mot-clé invalide.');
  const result={id:String(rule.id||''),keyword:String(rule.keyword).trim(),enabled:rule.enabled===true,
    publicReply:String(rule.publicReply||'').trim(),commentDm:String(rule.commentDm||'').trim(),
    incomingDm:String(rule.incomingDm||'').trim(),link:String(rule.link||'').trim()};
  if(result.link && !/^https:\/\//i.test(result.link)) throw Error('Utilise un lien HTTPS.');
  if(result.link) {const u=new URL(result.link);if(!u.hostname||u.username||u.password)throw Error('Lien invalide.');}
  if(!result.publicReply&&!result.commentDm&&!result.incomingDm)throw Error('Ajoute au moins une réponse.');
  for(const key of ['publicReply','commentDm','incomingDm'])if(result[key].length>1000)throw Error('Message trop long.');
  return result;
}
export function selectRule(rules,text,type) {
  if(!['comment','message'].includes(type))return null;
  return rules.filter(r=>r.enabled && (type==='comment'?(r.publicReply||r.commentDm):r.incomingDm) && matchesKeyword(text,r.keyword))
    .sort((a,b)=>tokens(b.keyword).length-tokens(a.keyword).length || String(a.id).localeCompare(String(b.id)))[0]||null;
}
export function buildActions(rule,type) {
  if(!rule)return [];
  const dm=message=>[message,rule.link].filter(Boolean).join('\n');
  if(type==='comment')return [...(rule.publicReply?[{type:'publicReply',text:rule.publicReply}]:[]),...(rule.commentDm?[{type:'privateReply',text:dm(rule.commentDm)}]:[])];
  if(type==='message'&&rule.incomingDm)return [{type:'messageReply',text:dm(rule.incomingDm)}];
  return [];
}
