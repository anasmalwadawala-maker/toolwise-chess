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

  it("rejects requests from an unapproved origin", async () => {
    const response = await request("/api/rooms", {
      method: "POST",
      headers: { origin: "https://attacker.invalid", "content-type": "application/json" },
      body: JSON.stringify({ name: "Attacker" })
    });
    expect(response.status).toBe(403);
  });
});
