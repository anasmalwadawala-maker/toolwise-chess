export { GameRoom } from "./room.js";
export { RateLimiter } from "./rate-limiter.js";

const json = (data, status=200, extraHeaders={}) => new Response(JSON.stringify(data), {
  status, headers: {"content-type":"application/json","cache-control":"no-store",...extraHeaders}
});

async function enforceRateLimit(env, request, action, limit) {
  const ip=request.headers.get("CF-Connecting-IP")||"unknown";
  const id=env.RATE_LIMITER.idFromName(action+":"+ip);
  const stub=env.RATE_LIMITER.get(id);
  const response=await stub.fetch(new Request("https://rate.internal/check",{
    method:"POST",
    headers:{"content-type":"application/json"},
    body:JSON.stringify({limit,windowSeconds:60})
  }));
  const result=await response.json();
  if(!result.allowed){
    return json({error:"Too many requests. Please wait before trying again."},429,{
      "retry-after":String(result.retryAfterSeconds||60)
    });
  }
  return null;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin");
    const allowed = (env.ALLOWED_ORIGINS || "").split(",").map(value=>value.trim()).filter(Boolean);
    if (origin && !allowed.includes(origin)) return json({error:"Origin not allowed"},403);

    if (request.method==="GET" && url.pathname==="/health") {
      return json({ok:true,service:"toolwise-chess",version:"0.2.0"});
    }
    if (request.method==="POST" && url.pathname==="/api/rooms") {
      const limited=await enforceRateLimit(env,request,"create",10);
      if(limited)return limited;
      let body;
      try { body=await request.json(); } catch { return json({error:"Invalid JSON"},400); }
      if (!body || typeof body!=="object" || Array.isArray(body) || typeof body.name!=="string" || !body.name.trim() || body.name.trim().length>20) {
        return json({error:"Name must be 1–20 characters"},400);
      }
      for(let attempt=0;attempt<5;attempt++) {
        const roomId=crypto.randomUUID().replaceAll("-","").slice(0,12).toUpperCase();
        const stub=env.GAME_ROOMS.get(env.GAME_ROOMS.idFromName(roomId));
        const response=await stub.fetch(new Request("https://room.internal/create",{
          method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({name:body.name.trim()})
        }));
        const result=await response.json();
        if(response.status===409)continue;
        return json({...result,roomId},response.status);
      }
      return json({error:"Could not allocate a unique room code. Please try again."},503);
    }
    const match=url.pathname.match(/^\/api\/rooms\/([A-Z0-9]{12})(\/ws|\/ticket)?$/);
    if (match) {
      const suffix=match[2]||"";
      const action=suffix==="/ws"?"websocket":suffix==="/ticket"?"ticket":"join";
      const limit=action==="websocket"?60:action==="ticket"?60:30;
      const limited=await enforceRateLimit(env,request,action,limit);
      if(limited)return limited;
      const stub=env.GAME_ROOMS.get(env.GAME_ROOMS.idFromName(match[1]));
      if (suffix==="/ws") {
        if (request.method!=="GET") return json({error:"Method not allowed"},405);
        return stub.fetch(new Request("https://room.internal/ws"+url.search,{method:"GET",headers:request.headers}));
      }
      if (suffix==="/ticket") {
        if (request.method!=="POST") return json({error:"Method not allowed"},405);
        return stub.fetch(new Request("https://room.internal/ticket",{method:"POST",headers:request.headers}));
      }
      if (request.method!=="POST") return json({error:"Method not allowed"},405);
      return stub.fetch(new Request("https://room.internal/join",{method:"POST",headers:request.headers,body:request.body}));
    }
    return json({error:"Not found"},404);
  }
};
