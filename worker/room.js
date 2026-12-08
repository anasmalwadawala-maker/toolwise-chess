import { DurableObject } from "cloudflare:workers";
import { Chess } from "chess.js";

const json=(data,status=200)=>new Response(JSON.stringify(data),{
  status,headers:{"content-type":"application/json","cache-control":"no-store"}
});

export class GameRoom extends DurableObject {
  constructor(ctx,env) {
    super(ctx,env);
    this.ctx=ctx; this.game=new Chess(); this.players=new Map(); this.sockets=new Map();
    this.ctx.blockConcurrencyWhile(async()=>{
      const saved=await this.ctx.storage.get("state");
      if(saved){if(typeof saved.pgn==="string" && saved.pgn.trim()){this.game.loadPgn(saved.pgn);}else if(saved.fen){this.game.load(saved.fen);}this.players=new Map(saved.players||[]);}
    });
  }
  async fetch(request) {
    const url=new URL(request.url);
    if(url.pathname==="/create" && request.method==="POST") {
      let body; try{body=await request.json();}catch{return json({error:"Invalid JSON"},400);}
      if(!body || typeof body!=="object" || Array.isArray(body) || typeof body.name!=="string"||!body.name.trim()||body.name.trim().length>20)return json({error:"Invalid name"},400);
      if(this.players.size)return json({error:"Room already initialized"},409);
      const token=crypto.randomUUID();
      this.players.set(token,{name:body.name.trim(),color:"w"});
      await this.save();
      return json({token,color:"w",fen:this.game.fen()});
    }
    if(url.pathname==="/join" && request.method==="POST") {
      let body; try{body=await request.json();}catch{return json({error:"Invalid JSON"},400);}
      if(!body || typeof body!=="object" || Array.isArray(body) || typeof body.name!=="string"||!body.name.trim()||body.name.trim().length>20)return json({error:"Invalid name"},400);
      if(this.players.size===0)return json({error:"Room not found"},404);
      if(this.players.size>=2)return json({error:"Room is full"},409);
      if(![...this.players.values()].some(player=>player.color==="w"))return json({error:"Room is unavailable"},409);
      const token=crypto.randomUUID();
      this.players.set(token,{name:body.name.trim(),color:"b"});
      await this.save();
      this.broadcast({type:"joined",fen:this.game.fen()});
      return json({token,color:"b",fen:this.game.fen()});
    }
    if(url.pathname==="/ws") {
      if(request.headers.get("Upgrade")!=="websocket")return json({error:"WebSocket upgrade required"},426);
      const token=url.searchParams.get("token");
      if(!token||!this.players.has(token))return json({error:"Unauthorized"},401);
      const pair=new WebSocketPair(),client=pair[0],server=pair[1];
      server.accept();
      const previous=this.sockets.get(token);
      if(previous && previous.readyState===1)previous.close(4001,"Reconnected on another connection");
      this.sockets.set(token,server);
      server.addEventListener("message",event=>this.onMessage(token,event.data));
      server.addEventListener("close",()=>{if(this.sockets.get(token)===server)this.sockets.delete(token);});
      server.addEventListener("error",()=>{if(this.sockets.get(token)===server)this.sockets.delete(token);});
      server.send(JSON.stringify({type:"state",fen:this.game.fen(),pgn:this.game.pgn()}));
      return new Response(null,{status:101,webSocket:client});
    }
    return json({error:"Not found"},404);
  }
  async onMessage(token,raw) {
    if(typeof raw!=="string"||raw.length>2048)return;
    let message;try{message=JSON.parse(raw);}catch{return;}
    if(!message || typeof message!=="object" || Array.isArray(message))return;
    const player=this.players.get(token);if(!player)return;
    if(message.type==="move") {
      const allowedKeys=["type","from","to","promotion"];
      if(Object.keys(message).some(key=>!allowedKeys.includes(key)))return this.send(token,{type:"error",message:"Unexpected move fields"});
      if(message.promotion!==undefined&&!["q","r","b","n"].includes(message.promotion))return this.send(token,{type:"error",message:"Invalid promotion piece"});
      if(this.game.isGameOver())return this.send(token,{type:"error",message:"The game is already over."});
      if(this.game.turn()!==player.color)return this.send(token,{type:"error",message:"Not your turn"});
      if(typeof message.from!=="string"||typeof message.to!=="string"||!/^[a-h][1-8]$/.test(message.from)||!/^[a-h][1-8]$/.test(message.to))return this.send(token,{type:"error",message:"Invalid move coordinates"});
      try {
        const promotion=message.promotion??"q";
        const move=this.game.move({from:message.from,to:message.to,promotion});
        await this.save();
        this.broadcast({type:"move",move:{from:move.from,to:move.to,san:move.san},fen:this.game.fen(),pgn:this.game.pgn(),status:this.game.isCheckmate()?"checkmate":this.game.isDraw()?"draw":"playing"});
      } catch { this.send(token,{type:"error",message:"Illegal move"}); }
    } else if(message.type==="resign") {
      this.send(token,{type:"error",message:"Resignation is not enabled in this prototype yet."});
    }
  }
  async save(){await this.ctx.storage.put("state",{fen:this.game.fen(),pgn:this.game.pgn(),players:[...this.players]});}
  send(token,message){const socket=this.sockets.get(token);if(socket&&socket.readyState===1)socket.send(JSON.stringify(message));}
  broadcast(message){for(const socket of this.sockets.values())if(socket.readyState===1)socket.send(JSON.stringify(message));}
}
