import { Chess } from "chess.js";
import "./style.css";

const app = document.querySelector("#app");
const game = new Chess();
const files = "abcdefgh";
const SESSION_KEY = "toolwise-chess-room-v1";
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(/\\/+$/, "");
const apiUrl = path => API_BASE_URL + (path.startsWith("/") ? path : "/" + path);
let selected = null, legal = [], flipped = false, online = false;
let roomSocket = null, roomToken = null, roomId = null, playerColor = "w";
let busy = false, reconnectTimer = null, reconnectDelay = 1000, manualLeave = false, connecting = false;

const glyph = { wk:"♔",wq:"♕",wr:"♖",wb:"♗",wn:"♘",wp:"♙",bk:"♚",bq:"♛",br:"♜",bb:"♝",bn:"♞",bp:"♟︎" };
app.innerHTML = `<main class="shell"><header class="top"><div><div class="brand">TOOLWISE <span>CHESS</span></div><div class="tag">PLAY. LEARN. IMPROVE.</div></div><div class="tag">MVP 0.1 · Prototype</div></header><div class="layout"><section class="panel"><p class="status" id="status">White to move</p><div class="board" id="board"></div><div class="controls"><button class="secondary" id="undo" disabled>Undo</button><button class="secondary" id="flip">Flip board</button><button id="restart">New game</button></div><p class="muted" id="hint">Select a piece, then a highlighted square.</p></section><aside class="panel"><h2>Play chess</h2><p class="muted">Practice locally or create a private online room.</p><div class="section"><label class="muted" for="name">Display name</label><input class="field" id="name" maxlength="20" placeholder="Guest" value="Guest"/><div class="roomrow"><button id="create">Create room</button></div><p class="muted">Or join a friend's room</p><div class="roomrow"><input class="field" id="code" maxlength="12" placeholder="12-character room code"/><button class="secondary" id="join">Join</button></div><p class="muted" id="room-status" role="status">Online rooms require the local Worker to be running.</p><div id="room-info" class="hidden"><strong id="room-label"></strong><button class="secondary" id="copy">Copy code</button><button class="secondary" id="leave">Leave room</button></div></div><div class="section"><h3>Move history</h3><div class="moves muted" id="moves">No moves yet.</div></div><div class="section"><h3>Captured pieces</h3><p class="muted" id="captured">None</p></div></aside></div><footer class="tag section">Private prototype · Not deployed · No payments or wagers</footer></main>`;

const board = document.querySelector("#board");
const $ = id => document.getElementById(id);
function say(message) { $("room-status").textContent = message; }
function saveSession() {
  if (online && roomId && roomToken) sessionStorage.setItem(SESSION_KEY, JSON.stringify({ roomId, roomToken, playerColor }));
}
function clearSession() { sessionStorage.removeItem(SESSION_KEY); }
function cancelReconnect() {
  if (reconnectTimer) clearTimeout(reconnectTimer);
  reconnectTimer = null;
}
function render() {
  const turn = game.turn();
  const status = game.isCheckmate() ? `Checkmate — ${turn === "w" ? "Black" : "White"} wins.` : game.isDraw() ? "Draw — game over." : `${turn === "w" ? "White" : "Black"} to move${game.isCheck() ? " · Check" : ""}`;
  $("status").textContent = status;
  board.innerHTML = "";
  let squares = [];
  for (let r=0;r<8;r++) for (let c=0;c<8;c++) squares.push({r,c,sq:files[c]+(8-r)});
  if (flipped) squares.reverse();
  for (const x of squares) {
    const p = game.get(x.sq), b = document.createElement("button");
    b.className = "square " + ((x.r+x.c)%2 ? "dark" : "light") + (selected===x.sq?" selected":"") + (legal.some(m=>m.to===x.sq)?" "+(p?"capture":"target"):"") + (p?" "+(p.color==="w"?"white-piece":"black-piece"):"");
    b.textContent = p ? glyph[p.color+p.type] : "";
    b.setAttribute("aria-label", x.sq);
    b.disabled = busy || (online && turn !== playerColor);
    b.onclick = () => click(x.sq);
    board.append(b);
  }
  const history = game.history();
  $("moves").textContent = history.length ? history.map((m,i)=>(i%2===0?(Math.floor(i/2)+1)+". ":"")+m).join("  ") : "No moves yet.";
  $("captured").textContent = game.history({verbose:true}).filter(m=>m.captured).map(m=>glyph[(m.color==="w"?"b":"w")+m.captured]).join(" ") || "None";
  $("undo").disabled = online || !history.length;
  $("restart").disabled = online;
  $("room-info").classList.toggle("hidden", !online);
}
function click(sq) {
  if (game.isGameOver() || busy || (online && game.turn() !== playerColor)) return;
  if (selected && legal.some(m=>m.to===sq)) {
    const opts = legal.filter(m=>m.to===sq);
    let promotion;
    if (opts.some(m=>m.promotion)) {
      const v = (prompt("Promote to q, r, b or n?","q") || "q").toLowerCase();
      promotion = ["q","r","b","n"].includes(v) ? v : "q";
    }
    if (online) {
      if (roomSocket?.readyState === WebSocket.OPEN) {
        roomSocket.send(JSON.stringify({type:"move",from:selected,to:sq,promotion:promotion||"q"}));
        busy = true;
        $("hint").textContent = "Move sent; waiting for server confirmation.";
      } else say("Reconnecting… your move has not been sent.");
    } else game.move({from:selected,to:sq,...(promotion?{promotion}:{})});
    selected = null; legal = []; render(); return;
  }
  const p = game.get(sq);
  if (p && p.color === game.turn()) { selected=sq; legal=game.moves({square:sq,verbose:true}); }
  else { selected=null; legal=[]; }
  render();
}
function scheduleReconnect() {
  if (!online || manualLeave || reconnectTimer) return;
  const wait = reconnectDelay;
  say(`Connection lost. Reconnecting in ${Math.ceil(wait/1000)}s…`);
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    reconnectDelay = Math.min(reconnectDelay * 2, 15000);
    connectSocket();
  }, wait);
}
async function connectSocket() {
  if (!online || !roomToken || !roomId || connecting) return;
  cancelReconnect();
  connecting = true;
  const activeRoomId = roomId;
  const activeToken = roomToken;
  try {
    const ticketResponse = await fetch(apiUrl(`/api/rooms/${activeRoomId}/ticket`), {
      method: "POST",
      headers: { "Authorization": `Bearer ${activeToken}` }
    });
    const ticketData = await ticketResponse.json().catch(() => ({}));
    if (!ticketResponse.ok) {
      if (ticketResponse.status === 401) {
        online = false; roomToken = null; roomId = null; busy = false;
        clearSession(); render();
        say("Your room session expired. Create or join a room again.");
        return;
      }
      throw new Error(ticketData.error || "Could not create a secure connection.");
    }
    if (!online || roomId !== activeRoomId || roomToken !== activeToken) return;
    const apiOrigin = API_BASE_URL ? new URL(API_BASE_URL, location.href) : location;
    const scheme = apiOrigin.protocol === "https:" ? "wss:" : "ws:";
    const url = `${scheme}//${apiOrigin.host}/api/rooms/${activeRoomId}/ws?ticket=${encodeURIComponent(ticketData.ticket)}`;
    const socket = new WebSocket(url);
    roomSocket = socket;
    socket.onopen = () => {
      reconnectDelay = 1000;
      say("Connected. Room state is syncing…");
    };
    socket.onmessage = event => {
      if (socket !== roomSocket) return;
      let message;
      try { message = JSON.parse(event.data); } catch { return; }
      if (message.fen) {
        try {
          if (typeof message.pgn === "string" && message.pgn.trim()) game.loadPgn(message.pgn);
          else game.load(message.fen);
          busy = false; selected = null; legal = [];
          render();
          if (message.type === "state") say("Reconnected. Game state is up to date.");
        } catch { say("Received an invalid game state. Please leave this room."); }
      }
      if (message.type === "error") { busy=false; say(message.message || "Move rejected."); render(); }
      if (message.type === "result") say("Game result: " + message.result);
    };
    socket.onerror = () => say("Connection problem. Trying to reconnect…");
    socket.onclose = () => {
      if (socket !== roomSocket) return;
      roomSocket = null;
      if (online && !manualLeave) scheduleReconnect();
    };
  } catch (error) {
    say(error.message || "Connection problem. Retrying…");
    scheduleReconnect();
  } finally {
    connecting = false;
  }
}
async function roomRequest(path, body) {
  const response = await fetch(apiUrl(path),{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)});
  const data = await response.json().catch(()=>({error:"Invalid server response"}));
  if (!response.ok) throw new Error(data.error || "Room request failed");
  return data;
}
function enterRoom(data, id) {
  roomId = id; roomToken = data.token; playerColor = data.color;
  online = true; manualLeave = false; busy = true;
  game.load(data.fen); $("room-label").textContent = "Room code: " + roomId;
  $("code").value = roomId;
  $("hint").textContent = playerColor === "w" ? "You are White. Share the room code with one friend." : "You are Black. Wait for White to move.";
  saveSession(); render(); connectSocket();
}
async function createRoom() {
  if (online) return;
  say("Creating private room…"); $("create").disabled=true;
  try {
    const data = await roomRequest("/api/rooms",{name:$("name").value.trim()||"Guest"});
    enterRoom(data,data.roomId);
    say("Room created. Share the 12-character code with your opponent.");
  } catch (error) { say(error.message+" — start the local Worker and try again."); }
  finally { $("create").disabled=false; }
}
async function joinRoom() {
  if (online) return;
  const code = $("code").value.trim().toUpperCase();
  if (!/^[A-Z0-9]{12}$/.test(code)) { say("Enter a valid 12-character room code."); return; }
  say("Joining room…"); $("join").disabled=true;
  try {
    const data = await roomRequest(`/api/rooms/${code}`,{name:$("name").value.trim()||"Guest"});
    enterRoom(data,code); say("Joined room. Connecting to your opponent…");
  } catch (error) { say(error.message); }
  finally { $("join").disabled=false; }
}
function leaveRoom() {
  manualLeave = true; online = false; cancelReconnect();
  const oldSocket = roomSocket; roomSocket = null; oldSocket?.close();
  roomToken=null; roomId=null; clearSession(); busy=false;
  game.reset(); selected=null; legal=[];
  $("hint").textContent="Select a piece, then a highlighted square.";
  $("room-info").classList.add("hidden"); say("Left room. Local game is ready."); render();
}
$("create").onclick=createRoom;
$("join").onclick=joinRoom;
$("leave").onclick=leaveRoom;
$("copy").onclick=async()=>{try{await navigator.clipboard.writeText(roomId);say("Room code copied.");}catch{say("Copy unavailable. Share this code: "+roomId);}};
$("undo").onclick=()=>{if(!online){game.undo();selected=null;legal=[];render();}};
$("restart").onclick=()=>{if(!online){game.reset();selected=null;legal=[];render();}};
$("flip").onclick=()=>{flipped=!flipped;render();};
window.addEventListener("online",()=>{if(online && !roomSocket) { reconnectDelay=1000; connectSocket(); }});
window.addEventListener("offline",()=>{if(online) say("You are offline. The game will reconnect when internet returns.");});
window.addEventListener("pagehide",()=>{cancelReconnect();});

render();
try {
  const saved = JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null");
  if (saved && /^[A-Z0-9]{12}$/.test(saved.roomId) && typeof saved.roomToken==="string" && ["w","b"].includes(saved.playerColor)) {
    roomId=saved.roomId; roomToken=saved.roomToken; playerColor=saved.playerColor;
    online=true; busy=true; $("room-label").textContent="Room code: "+roomId; $("code").value=roomId;
    say("Restoring your private room…"); $("hint").textContent="Restoring the saved room connection.";
    connectSocket(); render();
  }
} catch { clearSession(); }
