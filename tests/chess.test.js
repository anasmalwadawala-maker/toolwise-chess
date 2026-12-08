import { describe, it, expect } from "vitest";
import { Chess } from "chess.js";

describe("chess rules", () => {
  it("starts with 20 legal moves", () => {
    expect(new Chess().moves()).toHaveLength(20);
  });

  it("rejects illegal moves", () => {
    expect(() => new Chess().move("e5")).toThrow();
  });

  it("detects Fool's Mate", () => {
    const game = new Chess();
    ["f3", "e5", "g4", "Qh4#"].forEach(move => game.move(move));
    expect(game.isCheckmate()).toBe(true);
  });

  it("supports underpromotion", () => {
    const game = new Chess("7k/P7/8/8/8/8/8/7K w - - 0 1");
    game.move({ from: "a7", to: "a8", promotion: "n" });
    expect(game.get("a8").type).toBe("n");
  });

  it("supports kingside castling and moves the rook", () => {
    const game = new Chess("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1");
    game.move({ from: "e1", to: "g1" });
    expect(game.get("g1")).toEqual({ type: "k", color: "w" });
    expect(game.get("f1")).toEqual({ type: "r", color: "w" });
  });

  it("supports en passant and removes the captured pawn", () => {
    const game = new Chess();
    ["e4", "a6", "e5", "d5", "exd6"].forEach(move => game.move(move));
    expect(game.get("d6")).toEqual({ type: "p", color: "w" });
    expect(game.get("d5")).toBeUndefined();
  });

  it("detects stalemate", () => {
    const game = new Chess("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1");
    expect(game.isStalemate()).toBe(true);
    expect(game.isDraw()).toBe(true);
  });

  it("detects threefold repetition", () => {
    const game = new Chess();
    ["Nf3", "Nf6", "Ng1", "Ng8", "Nf3", "Nf6", "Ng1", "Ng8"].forEach(move => game.move(move));
    expect(game.isThreefoldRepetition()).toBe(true);
    expect(game.isDraw()).toBe(true);
  });

  it("detects insufficient material", () => {
    const game = new Chess("8/8/8/8/8/8/4k3/6K1 w - - 0 1");
    expect(game.isInsufficientMaterial()).toBe(true);
    expect(game.isDraw()).toBe(true);
  });

  it("preserves complete move history when a game is restored from PGN", () => {
    const game = new Chess();
    ["e4", "e5", "Nf3", "Nc6", "Bb5", "a6"].forEach(move => game.move(move));
    const restored = new Chess();
    restored.loadPgn(game.pgn());
    expect(restored.history()).toEqual(game.history());
    expect(restored.fen()).toBe(game.fen());
  });

  it("preserves repetition detection after PGN restoration", () => {
    const game = new Chess();
    ["Nf3", "Nf6", "Ng1", "Ng8", "Nf3", "Nf6", "Ng1", "Ng8"].forEach(move => game.move(move));
    const restored = new Chess();
    restored.loadPgn(game.pgn());
    expect(restored.isThreefoldRepetition()).toBe(true);
    expect(restored.isDraw()).toBe(true);
  });
});
