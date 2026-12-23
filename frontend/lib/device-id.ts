const CHAVE = "cuidaavc.device_id"
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

// crypto.randomUUID() só existe em contexto seguro (HTTPS ou localhost).
// Quem abre a app pela rede local (http://192.168.x.x:3000) não o tem, por isso
// geramos o UUID v4 à mão com getRandomValues, que existe em qualquer contexto.
function gerarUuidV4(): string {
  const c = typeof crypto !== "undefined" ? crypto : undefined
  if (c && typeof c.randomUUID === "function") return c.randomUUID()

  const b = new Uint8Array(16)
  if (c && typeof c.getRandomValues === "function") {
    c.getRandomValues(b)
  } else {
    for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256)
  }
  b[6] = (b[6] & 0x0f) | 0x40 // versão 4
  b[8] = (b[8] & 0x3f) | 0x80 // variante RFC 4122
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("")
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

let idEmMemoria: string | null = null

export function obterDeviceId(): string {
  if (typeof window === "undefined") return ""
  let id: string | null = null
  try {
    id = window.localStorage.getItem(CHAVE)
  } catch {
    // localStorage indisponível (modo privado restrito): usa o id em memória.
    id = idEmMemoria
  }
  if (!id || !UUID_V4.test(id)) {
    id = gerarUuidV4()
    try {
      window.localStorage.setItem(CHAVE, id)
    } catch {}
  }
  idEmMemoria = id
  return id
}
