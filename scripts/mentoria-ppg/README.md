# Mentoria PPG no Cloudflare Workers

O Worker `mentoria-ppg` mantém o endereço público e lê a página publicada pelo
Pages. O arquivo de origem é `mentoria/index.html`. O espelho em
`av-os-staging/mentoria/index.html` permanece idêntico. Não há outro HTML,
pacote de imagens ou armazenamento no Worker.

| Caminho em mentoria.anavanzin.com | Destino em anavanzin.com |
| --- | --- |
| `/` e `/index.html` | `/mentoria/`, sem mudar a URL do navegador |
| `/assets/mentoria/*.png` | Mesmo caminho |
| Cinco imagens históricas em `/assets/` | Imagem correspondente em `/assets/mentoria/` |
| `/assets/favicon-32.png`, `/fonts/fonts.css` e fontes WOFF2 | Mesmo caminho |
| `/studio` e `/studio/` | Redirecionamento 301 para `https://anavanzin.com/studio/` |

O navegador resolve os fragmentos. O HTML conserva `#mentoria`, `#guia` e
`#casos` nas seções de formatos, acervos e exemplos, respectivamente.

## Verificação

Na raiz do repositório, com Node 22 e as dependências do lockfile instaladas,
execute `node --test tests/pages-mentoria-worker.test.mjs`. A suíte também
integra `npm run test:pages` e simula a origem sem acessar a produção.
Para conferir o pacote localmente, use
`npx wrangler deploy --dry-run --config scripts/mentoria-ppg/wrangler.jsonc`.
O arquivo Wrangler da raiz é exclusivo do projeto Pages.

## Publicação e reversão

1. Publicar primeiro o Pages com a [PR #197](https://github.com/anavvanzin/anavanzin/pull/197).
   Verificar os cinco PNGs, os 11 usos, os metadados de imagem e os dois links
   absolutos do Studio. Conferir também os três fragmentos após a integração
   desta PR. Servir o Pages antes da #197 reproduziria as imagens quebradas.
2. Antes de uma troca autorizada, registrar novamente a versão que recebe
   tráfego, o domínio personalizado e a rota `mentoria.anavanzin.com/*`.
   Preservar DNS, rotas e gatilhos. Esta PR não instala o Worker.
3. Usar uma [versão sem tráfego](https://developers.cloudflare.com/workers/versions-and-deployments/deployment-management/)
   com a configuração deste diretório, sem anexar os arquivos estáticos
   antigos. Para um teste em ambiente separado protegido pelo Access, definir
   `PREVIEW_HOST` apenas ali, com o host exato, sem protocolo ou caminho.
   A variável limita o host aceito e não autentica visitantes.
4. Conferir a raiz, as imagens antigas e novas, as fontes, os quatro preços,
   o contato, os fragmentos e os links do Studio no navegador. Uma falha da
   origem deve interromper a promoção. A versão de produção usa apenas o
   domínio canônico, sem `PREVIEW_HOST`.
5. Depois da aprovação de produção, direcionar o tráfego à versão validada e
   repetir as verificações. Em caso de regressão, [restaurar a versão anterior](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/)
   do Worker antes de reverter uma publicação do Pages.
