import { useState } from "react";
import { LogIn, UserPlus, Sparkles, X } from "lucide-react";
import { api, setSession, type AuthUser } from "../api";

export type { AuthUser };

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAuthenticated: (token: string, user: AuthUser) => void;
}

// Componente enviado por Iran, adaptado à API real: /auth/login e
// /auth/register (com becomeAffiliate/affiliateCode), JWT em localStorage
// (lojuna_token/auth_token) e senha mínima de 8 caracteres (regra do backend).
export default function AuthModal({ isOpen, onClose, onAuthenticated }: AuthModalProps) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [becomeAffiliate, setBecomeAffiliate] = useState(false);
  const [affiliateCode, setAffiliateCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const payload = mode === "login"
        ? { email: email.trim(), password }
        : {
            name: name.trim(), email: email.trim(), password, becomeAffiliate,
            affiliateCode: becomeAffiliate && affiliateCode.trim()
              ? affiliateCode.trim().toUpperCase() : undefined,
          };
      const data = await api<{ token: string; user: AuthUser }>(
        mode === "login" ? "/auth/login" : "/auth/register",
        { method: "POST", body: JSON.stringify(payload) });
      setSession(data.token, data.user);
      onAuthenticated(data.token, data.user);
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  const input = "w-full border rounded-sm px-3 py-2 text-sm outline-none focus:border-violet-500";
  const label = "block text-xs font-semibold text-gray-600 mb-1";

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-md rounded-sm shadow-xl overflow-hidden">
        <div className="bg-gradient-to-r from-violet-700 via-fuchsia-600 to-pink-500 text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-lg">
            {mode === "login" ? <LogIn className="w-5 h-5" /> : <UserPlus className="w-5 h-5" />}
            {mode === "login" ? "Entrar na Conta" : "Criar Conta na Lojuna"}
          </div>
          <button type="button" onClick={onClose} className="text-white/80 hover:text-white" aria-label="Fechar">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 border-b text-sm font-semibold">
          {(["login", "register"] as const).map((m) => (
            <button key={m} type="button"
              onClick={() => { setMode(m); setError(null); }}
              className={`py-3 transition ${mode === m
                ? "text-violet-600 border-b-2 border-violet-600 bg-violet-50/40"
                : "text-gray-500 hover:text-gray-700"}`}>
              {m === "login" ? "Entrar" : "Cadastrar"}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="bg-red-50 border border-red-300 text-red-700 text-xs px-3 py-2 rounded-sm">{error}</div>
          )}
          {mode === "register" && (
            <div>
              <label className={label}>Nome Completo *</label>
              <input type="text" required value={name} onChange={(e) => setName(e.target.value)}
                placeholder="Seu nome" className={input} />
            </div>
          )}
          <div>
            <label className={label}>E-mail *</label>
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
              placeholder="voce@exemplo.com" className={input} />
          </div>
          <div>
            <label className={label}>
              Senha * {mode === "register" && <span className="text-gray-400">(mín. 8 caracteres)</span>}
            </label>
            <input type="password" required minLength={8} value={password}
              onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" className={input} />
          </div>

          {mode === "register" && (
            <div className="bg-violet-50/70 border border-violet-200 rounded-sm p-3 space-y-2.5">
              <label className="flex items-center gap-2 text-xs font-semibold text-gray-800 cursor-pointer">
                <input type="checkbox" checked={becomeAffiliate}
                  onChange={(e) => setBecomeAffiliate(e.target.checked)} className="accent-violet-600 w-4 h-4" />
                <Sparkles className="w-4 h-4 text-violet-600" />
                Também quero participar do Programa de Afiliados
              </label>
              {becomeAffiliate && (
                <div>
                  <label className="block text-[11px] text-gray-600 mb-1">
                    Código de Afiliado desejado (opcional)
                  </label>
                  <input type="text" maxLength={20} value={affiliateCode}
                    onChange={(e) => setAffiliateCode(e.target.value.toUpperCase())}
                    placeholder="EX.: MEUCODIGO10"
                    className="w-full bg-white border rounded-sm px-3 py-1.5 text-xs uppercase outline-none focus:border-violet-500" />
                </div>
              )}
            </div>
          )}

          <button type="submit" disabled={loading}
            className="w-full bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white font-bold py-2.5 rounded-sm text-sm transition">
            {loading ? "Processando..." : mode === "login" ? "Entrar" : "Criar Conta e Entrar"}
          </button>
          <p className="text-[11px] text-gray-500 text-center">
            Demo local: comprador@ / loja@ / parceiro@lojuna.demo · senha lojuna123
          </p>
        </form>
      </div>
    </div>
  );
}
