const CHAVE = "cuidaavc.device_id"

export function obterDeviceId(): string {
  if (typeof window === "undefined") return ""
  let id = window.localStorage.getItem(CHAVE)
  if (!id || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    id = crypto.randomUUID()
    window.localStorage.setItem(CHAVE, id)
  }
  return id
}

