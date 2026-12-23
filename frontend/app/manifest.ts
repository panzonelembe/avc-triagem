import type { MetadataRoute } from "next"

// Manifesto da app instalável (PWA). O Next serve-o em /manifest.webmanifest
// e põe o <link rel="manifest"> em todas as páginas.
//
// Requisitos para os navegadores oferecerem "Instalar": nome, ícones 192 e
// 512 px, start_url, display "standalone" e endereço https (ou localhost).
// As capturas de ecrã (screenshots) e a descrição dão a janela de instalação
// "rica" do Chrome/Edge; os atalhos aparecem ao carregar sem soltar no ícone.
// Para regenerar as imagens: ver docs/INSTALAR_APP.md.

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "CuidaAVC — Smart Stroke Triage System",
    short_name: "CuidaAVC",
    description:
      "Uma plataforma de triagem inteligente para apoiar a identificação precoce de sinais de AVC com informação clara e acessível.",
    lang: "pt",
    dir: "ltr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#0F3D3E",
    categories: ["health", "medical"],
    prefer_related_applications: false,
    // Abrir a app (ou um atalho) reaproveita a janela já aberta.
    launch_handler: { client_mode: ["navigate-existing", "auto"] },
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      {
        name: "Nova avaliação de AVC",
        short_name: "Nova avaliação",
        description: "Abre logo o formulário de triagem.",
        url: "/?ecra=avaliacao",
        icons: [{ src: "/atalhos/avaliacao-192.png", sizes: "192x192", type: "image/png" }],
      },
      {
        name: "Histórico de avaliações",
        short_name: "Histórico",
        description: "Avaliações feitas neste dispositivo.",
        url: "/?ecra=historico",
        icons: [{ src: "/atalhos/historico-192.png", sizes: "192x192", type: "image/png" }],
      },
      {
        name: "Informação sobre AVC",
        short_name: "Informação",
        description: "Temas sobre AVC e assistente para tirar dúvidas.",
        url: "/?ecra=informacao",
        icons: [{ src: "/atalhos/informacao-192.png", sizes: "192x192", type: "image/png" }],
      },
    ],
    screenshots: [
      {
        src: "/screenshots/telemovel-inicio.webp",
        sizes: "780x1688",
        type: "image/webp",
        form_factor: "narrow",
        label: "Ecrã inicial: começar a avaliação em menos de 2 minutos",
      },
      {
        src: "/screenshots/telemovel-formulario.webp",
        sizes: "780x1688",
        type: "image/webp",
        form_factor: "narrow",
        label: "Sinais BE-FAST: um toque por sinal",
      },
      {
        src: "/screenshots/telemovel-resultado.webp",
        sizes: "780x1688",
        type: "image/webp",
        form_factor: "narrow",
        label: "Resultado com o número de emergência a ligar",
      },
      {
        src: "/screenshots/computador-inicio.webp",
        sizes: "1280x800",
        type: "image/webp",
        form_factor: "wide",
        label: "CuidaAVC no computador",
      },
      {
        src: "/screenshots/computador-resultado.webp",
        sizes: "1280x800",
        type: "image/webp",
        form_factor: "wide",
        label: "Resultado da triagem no computador",
      },
    ],
  }
}
