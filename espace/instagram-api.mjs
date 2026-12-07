export function createInstagramClient(endpoint,token){
 const url=new URL(endpoint);
 if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||url.pathname!=='/')throw Error('Adresse HTTPS du serveur invalide.');
 if(!token.trim())throw Error('Clé administrateur requise.');
 async function request(path,method='GET',body){
   const response=await fetch(new URL(path,url),{method,headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,cache:'no-store',redirect:'error'});
   if(!response.ok)throw Error('Serveur : '+response.status);
   return response.json();
 }
 return {list:()=>request('/api/rules'),save:rule=>request('/api/rules','PUT',rule),remove:id=>request('/api/rules?id='+encodeURIComponent(id),'DELETE'),history:()=>request('/api/history')};
}
