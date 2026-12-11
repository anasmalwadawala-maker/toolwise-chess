import { describe, it, expect, vi } from "vitest";
import { env, exports } from "cloudflare:workers";
import { runDurableObjectAlarm, evictDurableObject } from "cloudflare:test";

const worker = exports.default;

async function request(path, options = {}) {
  return worker.fetch(new Request(`https://chess.test${path}`, options));
}

async function createRoom(name = "White", ip = "192.0.2.10") {
  const response = await request("/api/rooms", {
    method: "POST",
    headers: { "content-type": "application/json", "CF-Connecting-IP": ip },
    body: JSON.stringify({ name })
  });
  return { response, body: await response.json() };
}

async function issueTicket(roomId, token, ip = "192.0.2.20") {
  return request(`/api/rooms/${roomId}/ticket`, {
    method: "POST",
    headers: { "Authorization": `Bearer ${token}`, "CF-Connecting-IP": ip }
  });
}

describe("Toolwise Chess Worker API", () => {
  it("reports worker health", async () => {
    const response = await request("/health");
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ ok: true, service: "toolwise-chess" });
  });

  it("rejects malformed JSON and invalid room names", async () => {
    const malformed = await request("/api/rooms", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{"
    });
    expect(malformed.status).toBe(400);

    for (const body of [null, [], {}, { name: " " }, { name: "x".repeat(21) }]) {
      const response = await request("/api/rooms", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body)
      });
      expect(response.status).toBe(400);
    }
  });

  it("creates a private room and returns a strong White player token", async () => {
    const { response, body } = await createRoom("White", "192.0.2.11");
    expect(response.status).toBe(200);
    expect(body.roomId).toMatch(/^[A-Z0-9]{12}$/);
    expect(body.color).toBe("w");
    expect(body.token).toMatch(/^[a-f0-9]{64}$/);
    expect(body.expiresInSeconds).toBe(86400);
    expect(body.fen).toContain(" w ");
  });

  it("allows a second player to join the created room", async () => {
    const { body: room } = await createRoom("Player One", "192.0.2.12");
    const response = await request(`/api/rooms/${room.roomId}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "Player Two" })
    });
    const joined = await response.json();
    expect(response.status).toBe(200);
    expect(joined.color).toBe("b");
    expect(joined.token).toMatch(/^[a-f0-9]{64}$/);
    expect(joined.expiresInSeconds).toBe(86400);
    expect(joined.fen).toBe(room.fen);
  });

  it("allows only one of two simultaneous joins into the final room seat", async () => {
    const { body: room } = await createRoom("White", "192.0.2.61");
    const join = name => request(`/api/rooms/${room.roomId}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name })
    });

    const responses = await Promise.all([join("Black A"), join("Black B")]);
    const statuses = responses.map(response => response.status).sort((a,b) => a-b);
    expect(statuses).toEqual([200, 409]);

    const bodies = await Promise.all(responses.map(response => response.json()));
    const accepted = bodies[responses.findIndex(response => response.status === 200)];
    expect(accepted.color).toBe("b");
    expect(bodies.filter((body, index) => responses[index].status === 409)[0])
      .toMatchObject({ error: "Room is full" });
  });

  it("rejects a third player when the room is full", async () => {
    const { body: room } = await createRoom("White", "192.0.2.13");
    await request(`/api/rooms/${room.roomId}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "Black" })
    });
    const third = await request(`/api/rooms/${room.roomId}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "Third" })
    });
    expect(third.status).toBe(409);
  });

  it("does not create an orphan room when an unknown code is joined", async () => {
    const response = await request("/api/rooms/ZZZZZZZZ", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "Visitor" })
    });
    expect(response.status).toBe(404);
  });

  it("rejects missing or invalid credentials when requesting a WebSocket ticket", async () => {
    const { body: room } = await createRoom("White", "192.0.2.14");
    const missing = await issueTicket(room.roomId, "");
    const invalid = await issueTicket(room.roomId, "not-a-player-token");
    expect(missing.status).toBe(401);
    expect(invalid.status).toBe(401);
  });

  it("accepts a valid ticket once and rejects its replay", async () => {
    const { body: room } = await createRoom("White", "192.0.2.15");
    const ticketResponse = await issueTicket(room.roomId, room.token, "192.0.2.25");
    expect(ticketResponse.status).toBe(200);
    const { ticket, expiresInSeconds } = await ticketResponse.json();
    expect(ticket).toMatch(/^[a-f0-9]{64}$/);
    expect(expiresInSeconds).toBe(60);

    const connected = await request(
      `/api/rooms/${room.roomId}/ws?ticket=${encodeURIComponent(ticket)}`,
      { headers: { upgrade: "websocket" } }
    );
    expect(connected.status).toBe(101);
    connected.webSocket.accept();
    connected.webSocket.close();

    const replay = await request(
      `/api/rooms/${room.roomId}/ws?ticket=${encodeURIComponent(ticket)}`,
      { headers: { upgrade: "websocket" } }
    );
    expect(replay.status).toBe(401);
  });

  it("allows only one concurrent WebSocket upgrade using the same one-time ticket", async () => {
    const { body: room } = await createRoom("White", "192.0.2.35");
    const ticketResponse = await issueTicket(room.roomId, room.token, "192.0.2.36");
    const { ticket } = await ticketResponse.json();
    const path = `/api/rooms/${room.roomId}/ws?ticket=${encodeURIComponent(ticket)}`;

    const responses = await Promise.all([
      request(path, { headers: { upgrade: "websocket" } }),
      request(path, { headers: { upgrade: "websocket" } })
    ]);
    expect(responses.map(response => response.status).sort()).toEqual([101, 401]);

    const accepted = responses.find(response => response.status === 101);
    const rejected = responses.find(response => response.status === 401);
    expect(await rejected.json()).toMatchObject({ error: "Invalid or expired connection ticket" });
    accepted.webSocket.accept();
    accepted.webSocket.close();
  });

  it("rejects a connection ticket after its 60-second lifetime", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      const { body: room } = await createRoom("White", "192.0.2.41");
      const ticketResponse = await issueTicket(room.roomId, room.token, "192.0.2.42");
      expect(ticketResponse.status).toBe(200);
      const { ticket } = await ticketResponse.json();

      vi.setSystemTime(Date.now() + 60_001);
      const expired = await request(
        `/api/rooms/${room.roomId}/ws?ticket=${encodeURIComponent(ticket)}`,
        { headers: { upgrade: "websocket" } }
      );
      expect(expired.status).toBe(401);
      expect(await expired.json()).toMatchObject({
        error: "Invalid or expired connection ticket"
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it("rejects a player session after its 24-hour lifetime", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      const { body: room } = await createRoom("White", "192.0.2.43");
      vi.setSystemTime(Date.now() + 24 * 60 * 60 * 1000 + 1);

      const ticketResponse = await issueTicket(room.roomId, room.token, "192.0.2.44");
      expect(ticketResponse.status).toBe(401);
      expect(await ticketResponse.json()).toMatchObject({ error: "Unauthorized" });
    } finally {
      vi.useRealTimers();
    }
  });

  it("expires abandoned rooms when the Durable Object alarm runs", async () => {
    const { body: room } = await createRoom("Temporary", "192.0.2.45");
    const id = env.GAME_ROOMS.idFromName(room.roomId);
    const stub = env.GAME_ROOMS.get(id);

    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(Date.now() + 24 * 60 * 60 * 1000 + 1);
      await expect(runDurableObjectAlarm(stub)).resolves.toBe(true);

      const rejoin = await request(`/api/rooms/${room.roomId}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: "Visitor" })
      });
      expect(rejoin.status).toBe(404);
      expect(await rejoin.json()).toMatchObject({ error: "Room not found" });
    } finally {
      vi.useRealTimers();
    }
  });

  it("retries a room-code collision and allocates a different code", async () => {
    const first = await createRoom("First player", "192.0.2.51");
    expect(first.response.status).toBe(200);

    const randomUUID = vi.spyOn(crypto, "randomUUID")
      .mockReturnValueOnce(first.body.roomId.toLowerCase().replace(
        /^(.{8})(.{4})$/,
        "$1-$2-0000-0000-000000000000"
      ))
      .mockReturnValueOnce("abcdef12-3456-7890-abcd-ef1234567890");
    try {
      const second = await createRoom("Second room", "192.0.2.52");
      expect(second.response.status).toBe(200);
      expect(second.body.roomId).toBe("ABCDEF123456");
      expect(second.body.roomId).not.toBe(first.body.roomId);
      expect(randomUUID).toHaveBeenCalledTimes(2);
    } finally {
      randomUUID.mockRestore();
    }
  });

  it("limits room creation attempts from a single IP", async () => {
    const ip = "198.51.100.77";
    for (let i = 0; i < 10; i++) {
      const created = await createRoom("Rate test", ip);
      expect(created.response.status).toBe(200);
    }
    const blocked = await createRoom("Rate test", ip);
    expect(blocked.response.status).toBe(429);
    expect(blocked.response.headers.get("retry-after")).toBeTruthy();
  });

  it("enforces the per-IP room-join rate limit", async () => {
    const { body: room } = await createRoom("White", "198.51.100.81");
    const ip = "198.51.100.82";
    const join = () => request(`/api/rooms/${room.roomId}`, {
      method: "POST",
      headers: { "content-type": "application/json", "CF-Connecting-IP": ip },
      body: JSON.stringify({ name: "Visitor" })
    });
    const responses = await Promise.all(Array.from({ length: 31 }, join));
    expect(responses.filter(response => response.status === 429)).toHaveLength(1);
    expect(responses.filter(response => response.status !== 429)).toHaveLength(30);
    expect(responses.find(response => response.status === 429).headers.get("retry-after")).toBeTruthy();
  });

  it("enforces the per-IP ticket-issuance rate limit", async () => {
    const { body: room } = await createRoom("White", "198.51.100.83");
    const ip = "198.51.100.84";
    const responses = await Promise.all(
      Array.from({ length: 61 }, () => issueTicket(room.roomId, room.token, ip))
    );
    expect(responses.filter(response => response.status === 429)).toHaveLength(1);
    expect(responses.filter(response => response.status !== 429)).toHaveLength(60);
    expect(responses.find(response => response.status === 429).headers.get("retry-after")).toBeTruthy();
  });

  it("enforces the per-IP WebSocket-upgrade rate limit", async () => {
    const { body: room } = await createRoom("White", "198.51.100.85");
    const ip = "198.51.100.86";
    const connect = () => request(
      `/api/rooms/${room.roomId}/ws?ticket=invalid-ticket`,
      { headers: { upgrade: "websocket", "CF-Connecting-IP": ip } }
    );
    const responses = await Promise.all(Array.from({ length: 61 }, connect));
    expect(responses.slice(0, 60).every(response => response.status !== 429)).toBe(true);
    expect(responses[60].status).toBe(429);
    expect(responses[60].headers.get("retry-after")).toBeTruthy();
  });

  it("accepts authenticated WebSockets and enforces turn order before broadcasting legal moves", async () => {
    const { body: room } = await createRoom("White", "192.0.2.16");
    const joinedResponse = await request(`/api/rooms/${room.roomId}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "Black" })
    });
    const black = await joinedResponse.json();

    const [whiteTicketResponse, blackTicketResponse] = await Promise.all([
      issueTicket(room.roomId, room.token, "192.0.2.26"),
      issueTicket(room.roomId, black.token, "192.0.2.27")
    ]);
    const whiteTicket = await whiteTicketResponse.json();
    const blackTicket = await blackTicketResponse.json();

    const whiteResponse = await request(
      `/api/rooms/${room.roomId}/ws?ticket=${encodeURIComponent(whiteTicket.ticket)}`,
      { headers: { upgrade: "websocket" } }
    );
    const blackResponse = await request(
      `/api/rooms/${room.roomId}/ws?ticket=${encodeURIComponent(blackTicket.ticket)}`,
      { headers: { upgrade: "websocket" } }
    );
    expect(whiteResponse.status).toBe(101);
    expect(blackResponse.status).toBe(101);
    expect(whiteResponse.webSocket).toBeDefined();
    expect(blackResponse.webSocket).toBeDefined();

    const whiteSocket = whiteResponse.webSocket;
    const blackSocket = blackResponse.webSocket;
    whiteSocket.accept();
    blackSocket.accept();

    const nextBlackMessage = expectedType => new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        blackSocket.removeEventListener("message", onMessage);
        reject(new Error(`Timed out waiting for WebSocket ${expectedType} message`));
      }, 2000);
      const onMessage = event => {
        const message = JSON.parse(event.data);
        if (message.type !== expectedType) return;
        clearTimeout(timer);
        blackSocket.removeEventListener("message", onMessage);
        resolve(message);
      };
      blackSocket.addEventListener("message", onMessage);
    });

    await expect(nextBlackMessage("state")).resolves.toMatchObject({ type: "state" });

    const rejected = nextBlackMessage("error");
    blackSocket.send(JSON.stringify({ type: "move", from: "e7", to: "e5" }));
    await expect(rejected).resolves.toMatchObject({
      type: "error",
      message: "Not your turn"
    });

    const whiteUpdate = nextBlackMessage("move");
    whiteSocket.send(JSON.stringify({ type: "move", from: "e2", to: "e4" }));
    await expect(whiteUpdate).resolves.toMatchObject({
      type: "move",
      move: { from: "e2", to: "e4", san: "e4" },
      fen: expect.stringContaining(" b ")
    });

    whiteSocket.close();
    blackSocket.close();
  });

  it("serializes two simultaneous moves from the same player so only one is accepted", async () => {
    const { body: room } = await createRoom("White", "192.0.2.101");
    const joinedResponse = await request(`/api/rooms/${room.roomId}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "Black" })
    });
    const black = await joinedResponse.json();
    const [whiteTicketResponse, blackTicketResponse] = await Promise.all([
      issueTicket(room.roomId, room.token, "192.0.2.102"),
      issueTicket(room.roomId, black.token, "192.0.2.103")
    ]);
    const [whiteTicket, blackTicket] = await Promise.all([
      whiteTicketResponse.json(), blackTicketResponse.json()
    ]);
    const [whiteResponse, blackResponse] = await Promise.all([
      request(`/api/rooms/${room.roomId}/ws?ticket=${encodeURIComponent(whiteTicket.ticket)}`, { headers: { upgrade: "websocket" } }),
      request(`/api/rooms/${room.roomId}/ws?ticket=${encodeURIComponent(blackTicket.ticket)}`, { headers: { upgrade: "websocket" } })
    ]);
    expect(whiteResponse.status).toBe(101);
    expect(blackResponse.status).toBe(101);
    const whiteSocket = whiteResponse.webSocket;
    const blackSocket = blackResponse.webSocket;
    whiteSocket.accept();
    blackSocket.accept();

    const nextMessage = (socket, expectedTypes) => new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        socket.removeEventListener("message", onMessage);
        reject(new Error("Timed out waiting for WebSocket message"));
      }, 2000);
      const onMessage = event => {
        const message = JSON.parse(event.data);
        if (!expectedTypes.includes(message.type)) return;
        clearTimeout(timer);
        socket.removeEventListener("message", onMessage);
        resolve(message);
      };
      socket.addEventListener("message", onMessage);
    });
    await Promise.all([
      expect(nextMessage(whiteSocket, ["state"])).resolves.toMatchObject({ type: "state" }),
      expect(nextMessage(blackSocket, ["state"])).resolves.toMatchObject({ type: "state" })
    ]);

    const resultsPromise = new Promise((resolve, reject) => {
      const results = [];
      const timer = setTimeout(() => {
        whiteSocket.removeEventListener("message", onMessage);
        reject(new Error("Timed out waiting for both move results"));
      }, 2000);
      const onMessage = event => {
        const message = JSON.parse(event.data);
        if (!["move", "error"].includes(message.type)) return;
        results.push(message);
        if (results.length === 2) {
          clearTimeout(timer);
          whiteSocket.removeEventListener("message", onMessage);
          resolve(results);
        }
      };
      whiteSocket.addEventListener("message", onMessage);
    });
    whiteSocket.send(JSON.stringify({ type: "move", from: "e2", to: "e4" }));
    whiteSocket.send(JSON.stringify({ type: "move", from: "d2", to: "d4" }));
    const results = await resultsPromise;
    expect(results.map(message => message.type).sort()).toEqual(["error", "move"]);
    expect(results.find(message => message.type === "error"))
      .toMatchObject({ message: "Not your turn" });
    expect(results.find(message => message.type === "move").move.san).toMatch(/^(e4|d4)$/);

    whiteSocket.close();
    blackSocket.close();
  });

  it("replaces an existing player WebSocket when that player reconnects", async () => {
    const { body: room } = await createRoom("White", "192.0.2.71");
    const firstTicketResponse = await issueTicket(room.roomId, room.token, "192.0.2.72");
    const firstTicket = await firstTicketResponse.json();
    const first = await request(
      `/api/rooms/${room.roomId}/ws?ticket=${encodeURIComponent(firstTicket.ticket)}`,
      { headers: { upgrade: "websocket" } }
    );
    expect(first.status).toBe(101);
    first.webSocket.accept();

    const closed = new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("Old socket was not closed after reconnect")), 2000);
      first.webSocket.addEventListener("close", event => {
        clearTimeout(timer);
        resolve(event);
      }, { once: true });
    });

    const secondTicketResponse = await issueTicket(room.roomId, room.token, "192.0.2.73");
    const secondTicket = await secondTicketResponse.json();
    const second = await request(
      `/api/rooms/${room.roomId}/ws?ticket=${encodeURIComponent(secondTicket.ticket)}`,
      { headers: { upgrade: "websocket" } }
    );
    expect(second.status).toBe(101);
    second.webSocket.accept();

    await expect(closed).resolves.toMatchObject({ code: 4001 });
    second.webSocket.close();
  });


  it("preserves authenticated multiplayer WebSockets across Durable Object eviction", async () => {
    const { body: room } = await createRoom("White", "192.0.2.111");
    const joinedResponse = await request(`/api/rooms/${room.roomId}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "Black" })
    });
    const black = await joinedResponse.json();
    expect(joinedResponse.status).toBe(200);

    const [whiteTicketResponse, blackTicketResponse] = await Promise.all([
      issueTicket(room.roomId, room.token, "192.0.2.112"),
      issueTicket(room.roomId, black.token, "192.0.2.113")
    ]);
    const [whiteTicket, blackTicket] = await Promise.all([
      whiteTicketResponse.json(), blackTicketResponse.json()
    ]);
    const [whiteResponse, blackResponse] = await Promise.all([
      request(`/api/rooms/${room.roomId}/ws?ticket=${encodeURIComponent(whiteTicket.ticket)}`, {
        headers: { upgrade: "websocket" }
      }),
      request(`/api/rooms/${room.roomId}/ws?ticket=${encodeURIComponent(blackTicket.ticket)}`, {
        headers: { upgrade: "websocket" }
      })
    ]);
    expect(whiteResponse.status).toBe(101);
    expect(blackResponse.status).toBe(101);

    const whiteSocket = whiteResponse.webSocket;
    const blackSocket = blackResponse.webSocket;
    whiteSocket.accept();
    blackSocket.accept();

    const nextMessage = (socket, expectedType) => new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        socket.removeEventListener("message", onMessage);
        reject(new Error(`Timed out waiting for WebSocket ${expectedType} message`));
      }, 2000);
      const onMessage = event => {
        const message = JSON.parse(event.data);
        if (message.type !== expectedType) return;
        clearTimeout(timer);
        socket.removeEventListener("message", onMessage);
        resolve(message);
      };
      socket.addEventListener("message", onMessage);
    });

    await Promise.all([
      expect(nextMessage(whiteSocket, "state")).resolves.toMatchObject({ type: "state", fen: room.fen }),
      expect(nextMessage(blackSocket, "state")).resolves.toMatchObject({ type: "state", fen: room.fen })
    ]);

    const roomStub = env.GAME_ROOMS.get(env.GAME_ROOMS.idFromName(room.roomId));
    await evictDurableObject(roomStub);

    const blackUpdate = nextMessage(blackSocket, "move");
    const whiteFirstUpdate = nextMessage(whiteSocket, "move");
    whiteSocket.send(JSON.stringify({ type: "move", from: "e2", to: "e4" }));
    await Promise.all([
      expect(blackUpdate).resolves.toMatchObject({
        type: "move",
        move: { from: "e2", to: "e4", san: "e4" },
        fen: expect.stringContaining(" b ")
      }),
      expect(whiteFirstUpdate).resolves.toMatchObject({
        type: "move",
        move: { from: "e2", to: "e4", san: "e4" },
        fen: expect.stringContaining(" b ")
      })
    ]);

    const whiteUpdate = nextMessage(whiteSocket, "move");
    blackSocket.send(JSON.stringify({ type: "move", from: "e7", to: "e5" }));
    await expect(whiteUpdate).resolves.toMatchObject({
      type: "move",
      move: { from: "e7", to: "e5", san: "e5" },
      fen: expect.stringContaining(" w ")
    });

    whiteSocket.close();
    blackSocket.close();
  });

  it("serializes simultaneous room creation when generated room IDs collide", async () => {
    const randomUUID = vi.spyOn(crypto, "randomUUID")
      .mockReturnValueOnce("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa")
      .mockReturnValueOnce("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa")
      .mockReturnValueOnce("bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb");
    try {
      const results = await Promise.all([
        createRoom("Creator A", "192.0.2.91"),
        createRoom("Creator B", "192.0.2.92")
      ]);
      expect(results.map(item => item.response.status).sort()).toEqual([200, 200]);
      expect(new Set(results.map(item => item.body.roomId)).size).toBe(2);
      expect(results.map(item => item.body.roomId).sort()).toEqual(["AAAAAAAAAAAA", "BBBBBBBBBBBB"]);
    } finally {
      randomUUID.mockRestore();
    }
  });

  it("cleans an idle rate-limit bucket after its window expires", async () => {
    const ip = "198.51.100.91";
    const limiter = env.RATE_LIMITER.get(env.RATE_LIMITER.idFromName("create:" + ip));
    for (let i = 0; i < 10; i++) {
      const created = await createRoom("Cleanup test", ip);
      expect(created.response.status).toBe(200);
    }
    expect((await createRoom("Cleanup test", ip)).response.status).toBe(429);

    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(Date.now() + 60_001);
      await expect(runDurableObjectAlarm(limiter)).resolves.toBe(true);
      expect((await createRoom("After cleanup", ip)).response.status).toBe(200);
    } finally {
      vi.useRealTimers();
    }
  });

  it("answers approved CORS preflight requests for the separate frontend", async () => {
    const response = await request("/api/rooms", {
      method: "OPTIONS",
      headers: {
        origin: "http://localhost:5173",
        "access-control-request-method": "POST",
        "access-control-request-headers": "content-type,authorization"
      }
    });
    expect(response.status).toBe(204);
    expect(response.headers.get("access-control-allow-origin")).toBe("http://localhost:5173");
    expect(response.headers.get("access-control-allow-methods")).toContain("POST");
    expect(response.headers.get("access-control-allow-headers")).toContain("Authorization");
  });

  it("adds CORS headers to approved cross-origin API responses", async () => {
    const response = await request("/health", {
      headers: { origin: "http://localhost:5173" }
    });
    expect(response.status).toBe(200);
    expect(response.headers.get("access-control-allow-origin")).toBe("http://localhost:5173");
    expect(response.headers.get("vary")).toBe("Origin");
  });

  it("rejects requests from an unapproved origin", async () => {
    const response = await request("/api/rooms", {
      method: "POST",
      headers: { origin: "https://attacker.invalid", "content-type": "application/json" },
      body: JSON.stringify({ name: "Attacker" })
    });
    expect(response.status).toBe(403);
  });
});
