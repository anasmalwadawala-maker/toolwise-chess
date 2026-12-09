import { DurableObject } from "cloudflare:workers";
import { Chess } from "chess.js";

const PLAYER_TTL_MS = 24 * 60 * 60 * 1000;
const TICKET_TTL_MS = 60 * 1000;
const TICKET_PREFIX = "ticket:";
const json=(data,status=200)=>new Response(JSON.stringify(data),{
  status,headers:{"content-type":"application/json","cache-control":"no-store"}
});
const randomToken=()=>{
  const bytes=new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes,byte=>byte.toString(16).padStart(2,"0")).join("");
};

export class GameRoom extends DurableObject {
  constructor(ctx,env) {
    super(ctx,env);
    this.ctx=ctx; this.game=new Chess(); this.players=new Map();
    this.ctx.blockConcurrencyWhile(async()=>{
      const saved=await this.ctx.storage.get("state");
      if(saved){
        if(typeof saved.pgn==="string" && saved.pgn.trim())this.game.loadPgn(saved.pgn);
        else if(saved.fen)this.game.load(saved.fen);
        const now=Date.now();
        this.players=new Map((saved.players||[]).map(([token,player])=>[
          token,{...player,expiresAt:player.expiresAt||now+PLAYER_TTL_MS}
        ]));
        await this.pruneExpiredPlayers();
        await this.save();
      }
    });
  }
  async fetch(request) {
    const url=new URL(request.url);
    if(url.pathname==="/create" && request.method==="POST") {
      let body; try{body=await request.json();}catch{return json({error:"Invalid JSON"},400);}
      if(!body || typeof body!=="object" || Array.isArray(body) || typeof body.name!=="string"||!body.name.trim()||body.name.trim().length>20)return json({error:"Invalid name"},400);
      let result;
      await this.ctx.blockConcurrencyWhile(async()=>{
        await this.pruneExpiredPlayers();
        if(this.players.size){result=json({error:"Room already initialized"},409);return;}
        const token=randomToken();
        this.players.set(token,{name:body.name.trim(),color:"w",expiresAt:Date.now()+PLAYER_TTL_MS});
        await this.save();
        result=json({token,color:"w",fen:this.game.fen(),expiresInSeconds:PLAYER_TTL_MS/1000});
      });
      return result;
    }
    if(url.pathname==="/join" && request.method==="POST") {
      let body; try{body=await request.json();}catch{return json({error:"Invalid JSON"},400);}
      if(!body || typeof body!=="object" || Array.isArray(body) || typeof body.name!=="string"||!body.name.trim()||body.name.trim().length>20)return json({error:"Invalid name"},400);
      let result;
      await this.ctx.blockConcurrencyWhile(async()=>{
        await this.pruneExpiredPlayers();
        if(this.players.size===0){result=json({error:"Room not found"},404);return;}
        if(this.players.size>=2){result=json({error:"Room is full"},409);return;}
        const color=[...this.players.values()].some(player=>player.color==="w")?"b":"w";
        const token=randomToken();
        this.players.set(token,{name:body.name.trim(),color,expiresAt:Date.now()+PLAYER_TTL_MS});
        await this.save();
        this.broadcast({type:"joined",fen:this.game.fen()});
        result=json({token,color,fen:this.game.fen(),expiresInSeconds:PLAYER_TTL_MS/1000});
      });
      return result;
    }
    if(url.pathname==="/ticket" && request.method==="POST") {
      await this.pruneExpiredPlayers();
      await this.pruneTickets();
      const authorization=request.headers.get("Authorization")||"";
      const token=authorization.startsWith("Bearer ")?authorization.slice(7):"";
      if(!token||!this.players.has(token))return json({error:"Unauthorized"},401);
      const pending=await this.ctx.storage.list({prefix:TICKET_PREFIX});
      if(pending.size>=100)return json({error:"Too many pending connection tickets"},429);
      const ticket=randomToken();
      await this.ctx.storage.put(TICKET_PREFIX+ticket,{token,expiresAt:Date.now()+TICKET_TTL_MS});
      return json({ticket,expiresInSeconds:TICKET_TTL_MS/1000});
    }
    if(url.pathname==="/ws") {
      if(request.headers.get("Upgrade")!=="websocket")return json({error:"WebSocket upgrade required"},426);
      await this.pruneTickets();
      const ticket=url.searchParams.get("ticket");
      const record=ticket?await this.consumeTicket(ticket):null;
      if(!record||record.expiresAt<=Date.now())return json({error:"Invalid or expired connection ticket"},401);
      await this.pruneExpiredPlayers();
      const token=record.token;
      if(!this.players.has(token))return json({error:"Player session expired"},401);
      const previous=this.findSocket(token);
      if(previous&&previous.readyState===1)previous.close(4001,"Reconnected on another connection");
      const pair=new WebSocketPair(),client=pair[0],server=pair[1];
      this.ctx.acceptWebSocket(server);
      server.serializeAttachment({token});
      server.send(JSON.stringify({type:"state",fen:this.game.fen(),pgn:this.game.pgn()}));
      return new Response(null,{status:101,webSocket:client});
    }
    return json({error:"Not found"},404);
  }
  async consumeTicket(ticket) {
    const key=TICKET_PREFIX+ticket;
    return this.ctx.storage.transaction(async txn=>{
      const record=await txn.get(key);
      if(record)await txn.delete(key);
      return record;
    });
  }
  async pruneTickets() {
    const now=Date.now();
    const pending=await this.ctx.storage.list({prefix:TICKET_PREFIX});
    for(const [key,record] of pending) {
      if(!record||record.expiresAt<=now)await this.ctx.storage.delete(key);
    }
  }
  findSocket(token) {
    return this.ctx.getWebSockets().find(socket=>socket.readyState===1&&socket.deserializeAttachment()?.token===token);
  }
  async webSocketMessage(socket,raw) {
    const attachment=socket.deserializeAttachment();
    if(!attachment?.token)return;
    await this.onMessage(attachment.token,raw);
  }
  webSocketClose(socket,code,reason,wasClean) {
    if(code>=1000&&code<5000&&![1004,1005,1006,1015].includes(code))socket.close(code,reason);
    else socket.close();
  }
  webSocketError(socket,error) {
    // The runtime removes failed sockets from getWebSockets().
  }
  async pruneExpiredPlayers(){
    const now=Date.now();
    let changed=false;
    for(const [token,player] of this.players){
      if(!player.expiresAt||player.expiresAt<=now){
        this.players.delete(token);
        const socket=this.findSocket(token);
        if(socket&&socket.readyState===1)socket.close(4003,"Player session expired");
        changed=true;
      }
    }
    if(changed)await this.save();
  }
  async onMessage(token,raw) {
    if(typeof raw!=="string"||raw.length>2048)return;
    let message;try{message=JSON.parse(raw);}catch{return;}
    if(!message || typeof message!=="object" || Array.isArray(message))return;
    await this.pruneExpiredPlayers();
    const player=this.players.get(token);
    if(!player)return this.send(token,{type:"error",message:"Player session expired. Rejoin the room."});
    if(message.type==="move") {
      const allowedKeys=["type","from","to","promotion"];
      if(Object.keys(message).some(key=>!allowedKeys.includes(key)))return this.send(token,{type:"error",message:"Unexpected move fields"});
      if(message.promotion!==undefined&& !["q","r","b","n"].includes(message.promotion))return this.send(token,{type:"error",message:"Invalid promotion piece"});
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
  async save(){
    if(this.players.size===0){
      await this.ctx.storage.delete("state");
      await this.ctx.storage.deleteAlarm();
      return;
    }
    await this.ctx.storage.put("state",{fen:this.game.fen(),pgn:this.game.pgn(),players:[...this.players]});
    const nextExpiry=Math.min(...[...this.players.values()].map(player=>player.expiresAt));
    await this.ctx.storage.setAlarm(nextExpiry);
  }
  async alarm(){
    await this.pruneExpiredPlayers();
    if(this.players.size===0){
      this.game.reset();
      await this.ctx.storage.delete("state");
    } else {
      const nextExpiry=Math.min(...[...this.players.values()].map(player=>player.expiresAt));
      await this.ctx.storage.setAlarm(nextExpiry);
    }
  }
  send(token,message){
    const socket=this.findSocket(token);
    if(socket&&socket.readyState===1)socket.send(JSON.stringify(message));
  }
  broadcast(message){
    const encoded=JSON.stringify(message);
    for(const socket of this.ctx.getWebSockets())if(socket.readyState===1)socket.send(encoded);
  }
}
