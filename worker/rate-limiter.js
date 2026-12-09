import { DurableObject } from "cloudflare:workers";

const json=(data,status=200)=>new Response(JSON.stringify(data),{
  status,headers:{"content-type":"application/json","cache-control":"no-store"}
});

export class RateLimiter extends DurableObject {
  constructor(ctx,env){super(ctx,env);this.ctx=ctx;}
  async fetch(request){
    if(request.method!=="POST")return json({error:"Method not allowed"},405);
    let body;
    try{body=await request.json();}catch{return json({error:"Invalid JSON"},400);}
    const limit=Number(body?.limit);
    const windowSeconds=Number(body?.windowSeconds);
    if(!Number.isInteger(limit)||limit<1||limit>1000||!Number.isInteger(windowSeconds)||windowSeconds<1||windowSeconds>3600){
      return json({error:"Invalid rate-limit configuration"},400);
    }
    const now=Date.now();
    const result=await this.ctx.storage.transaction(async txn=>{
      let bucket=await txn.get("bucket");
      if(!bucket||now-bucket.startedAt>=windowSeconds*1000)bucket={startedAt:now,count:0};
      if(bucket.count>=limit){
        return {allowed:false,retryAfterSeconds:Math.max(1,Math.ceil((bucket.startedAt+windowSeconds*1000-now)/1000))};
      }
      bucket.count+=1;
      await txn.put("bucket",bucket);
      return {allowed:true,remaining:limit-bucket.count};
    });
    await this.ctx.storage.setAlarm(
      (result.allowed ? now : now) + Math.max(1, windowSeconds * 1000 - (now - (await this.ctx.storage.get("bucket")).startedAt))
    );
    return json(result);
  }
  async alarm(){
    await this.ctx.storage.delete("bucket");
  }
}
