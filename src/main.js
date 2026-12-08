import { Chess } from "chess.js";
import "./style.css";
const app=document.querySelector("#app"),game=new Chess(),files="abcdefgh";
let selected=null,legal=[],flipped=false,online=false,roomSocket=null,roomToken=null,roomId=null,playerColor="w",busy=false;
const glyph={wk:"♔",wq:"♕",wr:"♖",wb:"♗",wn:"♘",wp:"♙",bk:"♚",bq:"♛",br:"♜",bb:"♝",bn:"♞",bp:"♟︎"};
app.innerHTML=`<main class="shell"><header class="top"><div><div class="brand">TOOLWISE <span>CHESS</span></div><div class="tag">PLAY. LEARN. IMPROVE.</div></div><div class="tag">MVP 0.1 · Prototype</div></header><div class="layout"><section class="panel"><p class="status" id="status">White to move</p><div class="board" id="board"></div><div class="controls"><button class="secondary" id="undo" disabled>Undo</button><button class="secondary" id="flip">Flip board</button><button id="restart">New game</button></div><p class="muted" id="hint">Select a piece, then a highlighted square.</p></section><aside class="panel"><h2>Play chess</h2><p class="muted">Practice locally or create a private online room.</p><div class="section"><label class="muted" for="name">Display name</label><input class="field" id="name" maxlength="20" placeholder="Guest" value="Guest"/><div class="roomrow"><button id="create">Create room</button></div><p class="muted">Or join a friend's room</p><div class="roomrow"><input class="field" id="code" maxlength="8" placeholder="8-character room code"/><button class="secondary" id="join">Join</button></div><p class="muted" id="room-status" role="status">Online rooms require the local Worker to be running.</p><div id="room-info" class="hidden"><strong id="room-label"></strong><button class="secondary" id="copy">Copy code</button><button class="secondary" id="leave">Leave room</button></div></div><div class="section"><h3>Move history</h3><div class="moves muted" id="moves">No moves yet.</div></div><div class="section"><h3>Captured pieces</h3><p class="muted" id="captured">None</p></div></aside></div><footer class="tag section">Private prototype · Not deployed · No payments or wagers</footer></main>`;
const board=document.querySelector("#board"),$=id=>document.getElementById(id);
function say(s){$("room-status").textContent=s}
function render(){
 const turn=game.turn(),status=game.isCheckmate()?`Checkmate — ${turn==="w"?"Black":"White"} wins.`:game.isDraw()?"Draw — game over.":`${turn==="w"?"White":"Black"} to move${game.isCheck()?" · Check":""}`;
 $("status").textContent=status;board.innerHTML="";
 let squares=[];for(let r=0;r<8;r++)for(let c=0;c<8;c++)squares.push({r,c,sq:files[c]+(8-r)});if(flipped)squares.reverse();
 for(const x of squares){const p=game.get(x.sq),b=document.createElement("button");b.className="square "+((x.r+x.c)%2?"dark":"light")+(selected===x.sq?" selected":"")+(legal.some(m=>m.to===x.sq)?" "+(p?"capture":"target"):"")+(p?" "+(p.color==="w"?"white-piece":"black-piece"):"");b.textContent=p?glyph[p.color+p.type]:"";b.setAttribute("aria-label",x.sq);b.disabled=busy||(online&&turn!==playerColor);b.onclick=()=>click(x.sq);board.append(b)}
 const h=game.history();$("moves").textContent=h.length?h.map((m,i)=>(i%2===0?(Math.floor(i/2)+1)+". ":"")+m).join("  "):"No moves yet.";
 $("captured").textContent=game.history({verbose:true}).filter(m=>m.captured).map(m=>glyph[(m.color==="w"?"b":"w")+m.captured]).join(" ")||"None";
 $("undo").disabled=online||!h.length;$("restart").disabled=online;$("room-info").classList.toggle("hidden",!online);
}
function click(sq){
 if(game.isGameOver()||busy||(online&&game.turn()!==playerColor))return;
 if(selected&&legal.some(m=>m.to===sq)){
  const opts=legal.filter(m=>m.to===sq);let promotion;
  if(opts.some(m=>m.promotion)){const v=(prompt("Promote to q, r, b or n?","q")||"q").toLowerCase();promotion=["q","r","b","n"].includes(v)?v:"q"}
  if(online){if(roomSocket?.readyState===WebSocket.OPEN){roomSocket.send(JSON.stringify({type:"move",from:selected,to:sq,promotion:promotion||"q"}));busy=true;$("hint").textContent="Move sent; waiting for server confirmation."}else say("Connection lost. Leave and rejoin after reconnect support is added.");}
  else game.move({from:selected,to:sq,...(promotion?{promotion}:{})});
  selected=null;legal=[];render();return;
 }
 const p=game.get(sq);if(p&&p.color===game.turn()){selected=sq;legal=game.moves({square:sq,verbose:true})}else{selected=null;legal=[]}render();
}
function connectSocket(token){
 const scheme=location.protocol==="https:"?"wss:":"ws:",url=`${scheme}//${location.host}/api/rooms/${roomId}/ws?token=${encodeURIComponent(token)}`;
 roomSocket=new WebSocket(url);
 roomSocket.onopen=()=>say("Connected. Waiting for your opponent or their move.");
 roomSocket.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch{return}if(m.fen){game.load(m.fen);busy=false;selected=null;legal=[];render()}if(m.type==="error"){busy=false;say(m.message);render()}if(m.type==="result")say("Game result: "+m.result)};
 roomSocket.onerror=()=>say("Could not connect to the room. Check that the Worker is running.");
 roomSocket.onclose=()=>{if(online)say("Disconnected. Reconnection is not yet implemented.")};
}
async function roomRequest(path,body){
 const res=await fetch(path,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)});
 const data=await res.json().catch(()=>({error:"Invalid server response"}));if(!res.ok)throw new Error(data.error||"Room request failed");return data;
}
async function createRoom(){
 if(online)return;say("Creating private room…");$("create").disabled=true;
 try{const data=await roomRequest("/api/rooms",{name:$("name").value.trim()||"Guest"});roomId=data.roomId;roomToken=data.token;playerColor=data.color;online=true;game.load(data.fen);$("room-label").textContent="Room code: "+roomId;$("code").value=roomId;$("hint").textContent="You are White. Share the room code with one friend.";connectSocket(roomToken);render();say("Room created. Share the 8-character code with your opponent.");}
 catch(e){say(e.message+" — start the local Worker and try again.");}finally{$("create").disabled=false}
}
async function joinRoom(){
 if(online)return;const code=$("code").value.trim().toUpperCase();if(!/^[A-Z0-9]{8}$/.test(code)){say("Enter a valid 8-character room code.");return}
 say("Joining room…");$("join").disabled=true;
 try{const data=await roomRequest(`/api/rooms/${code}`,{name:$("name").value.trim()||"Guest"});roomId=code;roomToken=data.token;playerColor=data.color;online=true;game.load(data.fen);$("room-label").textContent="Room code: "+roomId;$("hint").textContent="You are Black. Wait for White to move.";connectSocket(roomToken);render();say("Joined room. Connecting to your opponent…");}
 catch(e){say(e.message)}finally{$("join").disabled=false}
}
function leaveRoom(){roomSocket?.close();roomSocket=null;roomToken=null;roomId=null;online=false;busy=false;game.reset();selected=null;legal=[];$("hint").textContent="Select a piece, then a highlighted square.";$("room-info").classList.add("hidden");say("Left room. Local game is ready.");render()}
$("create").onclick=createRoom;$("join").onclick=joinRoom;$("leave").onclick=leaveRoom;
$("copy").onclick=async()=>{try{await navigator.clipboard.writeText(roomId);say("Room code copied.")}catch{say("Copy unavailable. Share this code: "+roomId)}};
$("undo").onclick=()=>{if(!online){game.undo();selected=null;legal=[];render()}};
$("restart").onclick=()=>{if(!online){game.reset();selected=null;legal=[];render()}};
$("flip").onclick=()=>{flipped=!flipped;render()};
render();
