import type { MetadataRoute } from "next"

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "CuidaAVC — Smart Stroke Triage System",
    short_name: "CuidaAVC",
    description:
      "Uma plataforma de triagem inteligente para apoiar a identificação precoce de sinais de AVC com informação clara e acessível.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#0F3D3E",
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  }
}

