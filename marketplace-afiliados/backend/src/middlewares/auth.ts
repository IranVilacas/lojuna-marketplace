import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";

export interface AuthPayload { userId: string; email: string; name: string }
export interface AuthRequest extends Request { user?: AuthPayload }

function jwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (secret && secret.length >= 32) return secret;
  if (process.env.NODE_ENV === "production")
    throw new Error("JWT_SECRET obrigatório em produção (mínimo 32 caracteres)");
  return "dev-secret-change-me-0123456789abcdef";
}
export function signToken(payload: AuthPayload): string {
  return jwt.sign(payload, jwtSecret(), {
    expiresIn: (process.env.JWT_EXPIRES_IN || "7d") as jwt.SignOptions["expiresIn"],
  });
}
export function verifyToken(token: string): AuthPayload {
  const decoded = jwt.verify(token, jwtSecret()) as AuthPayload;
  if (!decoded.userId || !decoded.email) throw new Error("Token sem identidade");
  return { userId: decoded.userId, email: decoded.email, name: decoded.name ?? "" };
}
/** Lê Authorization: Bearer <token>, valida o JWT e injeta req.user. */
export function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer "))
    return res.status(401).json({ error: "Token de autenticação não fornecido" });
  try { req.user = verifyToken(header.slice(7).trim()); return next(); }
  catch { return res.status(401).json({ error: "Token inválido ou expirado" }); }
}
export const hashPassword = (password: string) => bcrypt.hash(password, 12);
export const verifyPassword = (password: string, hash: string) =>
  bcrypt.compare(password, hash).catch(() => false);
