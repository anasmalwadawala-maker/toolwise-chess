export { GameRoom } from "./room.js";

const json = (data, status=200) => new Response(JSON.stringify(data), {
  status, headers: {"content-type":"application/json","cache-control":"no-store"}
});

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin");
    const allowed = (env.ALLOWED_ORIGINS || url.origin).split(",").map(value=>value.trim());
    if (origin && !allowed.includes(origin)) return json({error:"Origin not allowed"},403);

    if (request.method==="GET" && url.pathname==="/health") {
      return json({ok:true,service:"toolwise-chess",version:"0.1.1"});
    }
    if (request.method==="POST" && url.pathname==="/api/rooms") {
      let body;
      try { body=await request.json(); } catch { return json({error:"Invalid JSON"},400); }
      if (!body || typeof body!=="object" || Array.isArray(body) || typeof body.name!=="string" || !body.name.trim() || body.name.trim().length>20) {
        return json({error:"Name must be 1–20 characters"},400);
      }
      // A short room code can theoretically collide. Retry a few times rather
      // than returning a confusing "room already initialized" error to the user.
      for(let attempt=0;attempt<5;attempt++) {
        const roomId=crypto.randomUUID().replaceAll("-","").slice(0,8).toUpperCase();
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
    const match=url.pathname.match(/^\/api\/rooms\/([A-Z0-9]{8})(\/ws)?$/);
    if (match) {
      const stub=env.GAME_ROOMS.get(env.GAME_ROOMS.idFromName(match[1]));
      if (match[2]) {
        if (request.method!=="GET") return json({error:"Method not allowed"},405);
        return stub.fetch(new Request("https://room.internal/ws"+url.search,{method:"GET",headers:request.headers}));
      }
      if (request.method!=="POST") return json({error:"Method not allowed"},405);
      return stub.fetch(new Request("https://room.internal/join",{method:"POST",headers:request.headers,body:request.body}));
    }
    return json({error:"Not found"},404);
  }
};
