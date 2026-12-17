import { test } from "node:test";
import assert from "node:assert/strict";
process.env.JWT_SECRET = "test-secret-with-at-least-32-characters!!";
const { signToken, verifyToken, requireAuth, hashPassword, verifyPassword } = await import("../src/middlewares/auth.js");

test("JWT assina e verifica identidade", () => {
  const token = signToken({ userId: "u1", email: "a@b.com", name: "Ana" });
  assert.deepEqual(verifyToken(token), { userId: "u1", email: "a@b.com", name: "Ana" });
  assert.throws(() => verifyToken(token + "x"));
});
test("requireAuth rejeita sem token e injeta req.user com token", () => {
  const run = (headers: Record<string,string>) => {
    let status = 0; let nexted = false; const req: any = { headers };
    requireAuth(req, { status(c:number){status=c; return { json: () => undefined };} } as any, () => { nexted = true; });
    return { status, nexted, user: req.user };
  };
  assert.equal(run({}).status, 401);
  assert.equal(run({ authorization: "Bearer invalido" }).status, 401);
  const ok = run({ authorization: `Bearer ${signToken({ userId: "u2", email: "b@c.com", name: "Bia" })}` });
  assert.equal(ok.nexted, true); assert.equal(ok.user.userId, "u2");
});
test("bcrypt: hash não é a senha e verifica certo/errado", async () => {
  const hash = await hashPassword("lojuna123");
  assert.notEqual(hash, "lojuna123"); assert.match(hash, /^\$2[aby]\$12\$/);
  assert.equal(await verifyPassword("lojuna123", hash), true);
  assert.equal(await verifyPassword("errada123", hash), false);
});
