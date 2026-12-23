# Instalar a CuidaAVC como app (PWA)

A CuidaAVC instala-se como uma app em telemóveis e computadores, a partir do próprio navegador, sem loja de apps. Depois de instalada:

- tem ícone no ecrã principal, na lista de apps ou no menu Iniciar/Dock;
- abre em ecrã inteiro, sem a barra do navegador;
- funciona sem internet, incluindo a triagem, que é calculada no dispositivo;
- tem atalhos ao carregar sem soltar no ícone: Nova avaliação, Histórico e Informação.

## Como o utilizador instala

O botão **Instalar** (ícone de transferir) está no topo de todos os ecrãs e desaparece quando a app já está instalada. No Chrome, Edge, Samsung Internet e Opera, abre logo a janela de instalação do navegador. Nos restantes navegadores, mostra os passos certos para o navegador que a pessoa está a usar.

| Dispositivo / navegador | Como instalar |
|---|---|
| Android: Chrome, Edge, Opera | Botão **Instalar** (janela automática), ou menu ⋮ → «Instalar app» |
| Android: Samsung Internet | Botão **Instalar**, ou menu ☰ → «Adicionar página a» → «Ecrã inicial» |
| Android: Firefox | Menu ⋮ → «Adicionar ao ecrã principal» |
| iPhone/iPad: Safari | Partilhar (no iOS 26, primeiro ⋯) → «Adicionar ao ecrã principal» → «Adicionar» |
| iPhone/iPad: Chrome, Edge, Firefox (iOS 16.4+) | Partilhar → «Adicionar ao ecrã principal» |
| Computador: Chrome | Ícone de instalar na barra de endereço, ou ⋮ → «Transmitir, guardar e partilhar» → «Instalar página como app» |
| Computador: Edge | Ícone de instalar na barra de endereço, ou ⋯ → «Aplicações» → «Instalar este site como aplicação» |
| Mac: Safari (macOS 14+) | Ficheiro → «Adicionar à Dock» |
| Computador: Firefox | Ainda não instala apps. A app explica que se deve abrir o endereço no Chrome, Edge ou Safari. |
| Dentro do Instagram, Facebook, TikTok… | Estes navegadores internos não instalam. A app pede para «Abrir no navegador» e oferece «Copiar endereço». |

No ecrã inicial aparece também um aviso «Instale a CuidaAVC», mas só onde é útil: quando o navegador permite instalar logo, ou onde a instalação é manual (iPhone/iPad, Safari no Mac, Firefox no Android, navegadores dentro de outras apps). O aviso nunca aparece durante a triagem, para não tapar o botão de enviar. Se a pessoa tocar em «Agora não», o aviso não volta a aparecer durante 14 dias.

## Requisito: endereço https

Os navegadores só instalam a app completa a partir de um endereço **https** (ou `localhost` no próprio computador). Assim:

- **No Render**, o endereço `https://…onrender.com` instala em qualquer dispositivo.
- **Na rede local** (`http://192.168.x.x:3001`) não instala: o navegador permite, no máximo, criar um atalho, sem funcionamento offline. A própria janela «Instalar» avisa disto.
- **Para testar na rede local** num Android, abra `chrome://flags/#unsafely-treat-insecure-origin-as-secure` no Chrome do telemóvel, junte o endereço `http://192.168.x.x:3001` e reinicie o Chrome. Use isto só para testes.

O modo offline só existe na build de produção (`pnpm build` + `pnpm start`). Com `next dev` o service worker está desligado.

## Onde está no código

| Ficheiro | O que faz |
|---|---|
| [frontend/app/manifest.ts](../frontend/app/manifest.ts) | Manifesto (`/manifest.webmanifest`): nome, ícones, cores, atalhos, capturas de ecrã |
| [frontend/app/layout.tsx](../frontend/app/layout.tsx) | Meta tags do iPhone/iPad, `viewport-fit=cover` e o script que guarda o pedido de instalação do navegador antes de o React arrancar |
| [frontend/lib/instalacao.ts](../frontend/lib/instalacao.ts) | Deteção do navegador e do sistema, passos de instalação, estado («já instalada?») |
| [frontend/components/avc/instalar-app.tsx](../frontend/components/avc/instalar-app.tsx) | Botão do topo, aviso do ecrã inicial e janela com os passos |
| [frontend/next.config.mjs](../frontend/next.config.mjs) | Service worker: guarda a página inicial e o JavaScript para funcionar offline |

## Funcionamento offline (service worker)

Na primeira visita, o service worker guarda a página inicial e todo o JavaScript da mesma versão. A partir daí, a app abre logo a partir dessa cópia, com ou sem internet. Cada nova build traz uma versão nova, que substitui a anterior. O cálculo offline (`lib/prever-local.ts`) é carregado logo no arranque, para estar pronto se a rede cair a meio de uma avaliação.

Os ficheiros grandes de `public/` que a app não usa (`_logo-master.png`, `icon-192x192.png`, `icon-512x512.png`, `logo-dark.png`, `placeholder*`) e as capturas de ecrã ficam fora dessa cópia, para poupar cerca de 2,4 MB de dados na primeira visita. A lista está em `publicExcludes`, no `next.config.mjs`.

## Regenerar as imagens da instalação

As capturas mostradas na janela de instalação do Chrome e do Edge (`frontend/public/screenshots/`) e os ícones dos atalhos (`frontend/public/atalhos/`) são gerados a partir da própria app. Para isso é preciso ter o Chromium instalado e uma API a responder:

```bash
cd frontend
pnpm build && PORT=3002 pnpm start &      # build de produção
node scripts/gerar-imagens-pwa.mjs http://127.0.0.1:3002/
```

Se mudar nomes ou tamanhos, atualize `app/manifest.ts`. Para usar outro navegador, defina a variável `CHROMIUM` com o caminho dele.

## Verificar

No Chrome do computador, abra as DevTools → **Application** → **Manifest**: não deve aparecer nenhum aviso de instalação. Em **Service workers**, ative «Offline» e recarregue: a app deve abrir na mesma.
