// Gera assets/tailwind.css a partir das classes usadas nas páginas.
// Depois de mudar classes no HTML ou no player-core.js, rode: npm run build:css
module.exports = {
  content: ['./index.html', './hosts.html', './assets/player-core.js'],
  theme: { extend: {} },
  plugins: []
};
