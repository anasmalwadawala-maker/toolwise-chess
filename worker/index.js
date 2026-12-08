export { GameRoom } from "./room.js";
const json=(d,s=200)=>new Response(JSON.stringify(d),{status:s,headers:{"content-type":"application/json","cache-control":"no-store"}});
export default { async fetch(req,env) {
 const u=new URL(req.url),origin=req.headers.get("Origin");
 const allowed=(env.ALLOWED_ORIGINS||u.origin).split(",").map(x=>x.trim());
 if(origin&&!allowed.includes(origin))return json({error:"Origin not allowed"},403);
 if(req.method==="GET"&&u.pathname==="/health")return json({ok:true,service:"toolwise-chess",version:"0.1.0"});
 if(req.method==="POST"&&u.pathname==="/api/rooms"){
  let body;try{body=await req.json()}catch{return json({error:"Invalid JSON"},400)}
  if(typeof body.name!=="string"||!body.name.trim()||body.name.trim().length>20)return json({error:"Name must be 1–20 characters"},400);
  const roomId=crypto.randomUUID().replaceAll("-","").slice(0,8).toUpperCase();
  const stub=env.GAME_ROOMS.get(env.GAME_ROOMS.idFromName(roomId));
  const response=await stub.fetch(new Request("https://room.internal/create",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)}));
  const result=await response.json();return json({...result,roomId},response.status);
 }
 const m=u.pathname.match(/^\/api\/rooms\/([A-Z0-9]{8})(\/ws)?$/);
 if(m){
  const stub=env.GAME_ROOMS.get(env.GAME_ROOMS.idFromName(m[1]));
  if(m[2])return stub.fetch(new Request("https://room.internal/ws"+u.search,{method:"GET",headers:req.headers}));
  if(req.method!=="POST")return json({error:"Method not allowed"},405);
  return stub.fetch(new Request("https://room.internal/join",{method:"POST",headers:req.headers,body:req.body}));
 }
 return json({error:"Not found"},404);
}};