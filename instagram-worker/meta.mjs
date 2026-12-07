export async function sendAction(env,event,action,fetcher=fetch){
 if(env.LIVE_SEND!=='true')return 'simulated';
 if(!env.IG_ACCESS_TOKEN||!/^v\d+\.\d+$/.test(env.META_API_VERSION||'')||!/^\d+$/.test(env.IG_ACCOUNT_ID||'')||!/^\d+$/.test(event.target))throw Error('Meta configuration invalid');
 const base='https://graph.instagram.com/'+env.META_API_VERSION+'/';
 let path,body;
 if(action.type==='publicReply'&&event.type==='comment'){path=event.target+'/replies';body={message:action.text};}
 else if(action.type==='privateReply'&&event.type==='comment'){path=env.IG_ACCOUNT_ID+'/messages';body={recipient:{comment_id:event.target},message:{text:action.text}};}
 else if(action.type==='messageReply'&&event.type==='message'){path=env.IG_ACCOUNT_ID+'/messages';body={recipient:{id:event.target},message:{text:action.text}};}
 else throw Error('Unsupported action');
 const response=await fetcher(base+path,{method:'POST',headers:{Authorization:'Bearer '+env.IG_ACCESS_TOKEN,'Content-Type':'application/json'},body:JSON.stringify(body)});
 if(!response.ok)throw Error('Meta request failed: '+response.status);
 const result=await response.json();
 if(result.error||!(result.id||result.message_id))throw Error('Unconfirmed delivery');
 return 'sent';
}
