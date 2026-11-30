# Startup Life — Website Oficial

> **"O seu podcast sobre negócios, tecnologia e inovação."**  
> Uma iniciativa Silva Lopes Advogados conduzida por Layon Lopes, Lucas Euzébio e Matheus Frozzi.

---

## 🚀 Como abrir em qualquer máquina

### Opção 1: Sem precisar de Node.js nem instalação (Mais Simples)
Você **não precisa instalar nada**! Basta dar um **duplo clique** em qualquer um dos arquivos HTML:
- **`index.html`** → Abre a página principal no seu navegador padrão (Chrome, Edge, Safari, Firefox). O tema segue o do sistema; o botão Lua/Sol alterna entre claro e escuro.
- **`hosts.html`** → Abre a página dedicada dos **Hosts**.

> Todos os episódios reais do Spotify e YouTube, capas, áudios, fontes e o player interativo já vêm pré-carregados e funcionam 100% de forma autônoma e imediata!

---

### Opção 2: Com o servidor local (Opcional, com Node.js)
Se a máquina tiver Node.js instalado e você quiser rodar como um servidor web com atualização em tempo real de RSS:
- **No Windows:** dê um duplo clique no arquivo `INICIAR.bat`.
- **Ou pelo terminal:**
  ```bash
  node server.js
  ```
  Acesse no navegador:
  - Página principal: `http://localhost:3000` (o endereço antigo `/dark` abre a home já no modo escuro)
  - Hosts: `http://localhost:3000/hosts`

---

## 🎨 Funcionalidades Principais

- **100% Standalone:** Funciona tanto por duplo clique direto nos arquivos quanto via servidor local.
- **Modo Claro & Modo Escuro na mesma página:** segue o tema do sistema e alterna pelo ícone no topo à direita do YouTube (Lua 🌙 / Sol ☀️).
- **Feed Integrado:**
  - **Spotify:** Sincronizado com os episódios oficiais do podcast, títulos revisados, capas oficiais e links diretos para o app Spotify.
  - **YouTube:** Integração com o canal oficial com player embutido sincronizado.
- **Waveform Interativa & Player de Áudio:** Barra de reprodução personalizada com scrub, controle de velocidade (1.0x, 1.25x, 1.5x, 2.0x), retroceder/avançar 15s e botão *"Continuar no Spotify"*.
- **Página Dedicada de Hosts:** Biografias completas e trajetórias de Layon Lopes, Lucas Euzébio e Matheus Frozzi.
- **Tipografia & Design System:** Blend com *Plus Jakarta Sans* nos títulos, *Google Sans* nos textos e *Geist Mono* nos metadados.

---

## 📁 Estrutura de Arquivos

```text
startup-life/
├── index.html          # Página principal, claro e escuro (basta dar duplo clique)
├── dark.html           # Endereço antigo: liga o modo escuro e redireciona para a home
├── hosts.html          # Página dos Hosts (basta dar duplo clique)
├── INICIAR.bat         # Atalho para iniciar servidor local (opcional)
├── INICIAR.sh          # Atalho para Mac/Linux (opcional)
├── server.js           # Servidor Node.js nativo (opcional)
├── package.json        # Manifesto do projeto
├── README.md           # Guia de uso
├── tailwind.config.js  # Configuração do Tailwind (gera assets/tailwind.css)
├── src/tailwind.css    # Entrada do Tailwind
└── assets/             # Logos oficiais, capas, fotos e fontes locais
    ├── tailwind.css    # CSS gerado: rode `npm run build:css` depois de mudar classes
    ├── feed-data.js    # Dados pré-renderizados para funcionar sem Node.js
    └── fonts/          # Fontes locais em woff2 (subconjunto latino)
```
