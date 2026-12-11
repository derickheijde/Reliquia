const KEY = "reliquia:player";

export function loadName(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function saveName(name: string): void {
  try {
    localStorage.setItem(KEY, name);
  } catch {
    /* armazenamento indisponível: o nome vale só nesta sessão */
  }
}

export function validateName(raw: string): string | null {
  const n = raw.trim();
  if (n.length < 2) return "O nome precisa ter pelo menos 2 letras.";
  if (n.length > 20) return "O nome pode ter no máximo 20 letras.";
  return null;
}
