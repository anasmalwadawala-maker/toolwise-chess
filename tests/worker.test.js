import { describe, it, expect } from "vitest";
import { exports } from "cloudflare:workers";

const worker = exports.default;

async function request(path, options = {}) {
  return worker.fetch(new Request(`https://chess.test${path}`, options));
}

async function createRoom(name = "White") {
  const response = await request("/api/rooms", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name })
  });
  return { response, body: await response.json() };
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

  it("creates a private room and returns a White player token", async () => {
    const { response, body } = await createRoom();
    expect(response.status).toBe(200);
    expect(body.roomId).toMatch(/^[A-Z0-9]{8}$/);
    expect(body.color).toBe("w");
    expect(body.token).toEqual(expect.any(String));
    expect(body.fen).toContain(" w ");
  });

  it("allows a second player to join the created room", async () => {
    const { body: room } = await createRoom("Player One");
    const response = await request(`/api/rooms/${room.roomId}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "Player Two" })
    });
    const joined = await response.json();
    expect(response.status).toBe(200);
    expect(joined.color).toBe("b");
    expect(joined.token).toEqual(expect.any(String));
    expect(joined.fen).toBe(room.fen);
  });

  it("allows only one player to claim the final seat when joins race", async () => {
    const { body: room } = await createRoom("White");
    const join = name => request(`/api/rooms/${room.roomId}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name })
    });
    const attempts = await Promise.all(
      ["Black One", "Black Two"].map(async name => ({ name, response: await join(name) }))
    );
    expect(attempts.map(({ response }) => response.status).sort()).toEqual([200, 409]);
    const successful = attempts.find(({ response }) => response.status === 200);
    expect(successful).toBeDefined();
    expect((await successful.response.json()).color).toBe("b");
  });

  it("rejects a third player when the room is full", async () => {
    const { body: room } = await createRoom();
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

  it("rejects an unauthorized WebSocket token", async () => {
    const { body: room } = await createRoom();
    const response = await request(
      `/api/rooms/${room.roomId}/ws?token=not-a-valid-token`,
      { headers: { upgrade: "websocket" } }
    );
    expect(response.status).toBe(401);
  });

  it("accepts authenticated WebSockets and enforces turn order before broadcasting legal moves", async () => {
    const { body: room } = await createRoom("White");
    const joinedResponse = await request(`/api/rooms/${room.roomId}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "Black" })
    });
    const black = await joinedResponse.json();

    const whiteResponse = await request(
      `/api/rooms/${room.roomId}/ws?token=${encodeURIComponent(room.token)}`,
      { headers: { upgrade: "websocket" } }
    );
    const blackResponse = await request(
      `/api/rooms/${room.roomId}/ws?token=${encodeURIComponent(black.token)}`,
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

    // Two same-turn messages sent back-to-back must not both mutate the game.
    const blackRejected = nextBlackMessage("error");
    const whiteConcurrentUpdate = new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        whiteSocket.removeEventListener("message", onMessage);
        reject(new Error("Timed out waiting for the concurrent move broadcast"));
      }, 2000);
      const onMessage = event => {
        const message = JSON.parse(event.data);
        if (message.type !== "move") return;
        clearTimeout(timer);
        whiteSocket.removeEventListener("message", onMessage);
        resolve(message);
      };
      whiteSocket.addEventListener("message", onMessage);
    });
    blackSocket.send(JSON.stringify({ type: "move", from: "e7", to: "e5" }));
    blackSocket.send(JSON.stringify({ type: "move", from: "d7", to: "d5" }));
    await expect(blackRejected).resolves.toMatchObject({
      type: "error",
      message: "Not your turn"
    });
    await expect(whiteConcurrentUpdate).resolves.toMatchObject({
      type: "move",
      move: { from: "e7", to: "e5", san: "e5" },
      fen: expect.stringContaining(" w ")
    });

    whiteSocket.close();
    blackSocket.close();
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
