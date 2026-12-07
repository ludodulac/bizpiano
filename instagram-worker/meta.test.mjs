import test from 'node:test';
import assert from 'node:assert/strict';
import {sendAction} from './meta.mjs';
const env={LIVE_SEND:'true',IG_ACCESS_TOKEN:'fake',IG_ACCOUNT_ID:'123',META_API_VERSION:'v27.0'};
test('dry run never calls network',async()=>assert.equal(await sendAction({}, {}, {},()=>{throw Error('network');}),'simulated'));
for(const [type,event,path,body] of [
 ['publicReply',{type:'comment',target:'456'},'456/replies',{message:'hello'}],
 ['privateReply',{type:'comment',target:'456'},'123/messages',{recipient:{comment_id:'456'},message:{text:'hello'}}],
 ['messageReply',{type:'message',target:'789'},'123/messages',{recipient:{id:'789'},message:{text:'hello'}}]
])test(type,async()=>{assert.equal(await sendAction(env,event,{type,text:'hello'},async(url,req)=>{assert.equal(url,'https://graph.instagram.com/v27.0/'+path);assert.deepEqual(JSON.parse(req.body),body);assert.equal(req.headers.Authorization,'Bearer fake');return Response.json({id:'1'}); }),'sent');});
test('failed delivery is not success',async()=>{await assert.rejects(sendAction(env,{type:'comment',target:'456'},{type:'publicReply',text:'hello'},async()=>new Response('',{status:403})));});
