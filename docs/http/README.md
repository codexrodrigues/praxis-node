HTTP Client (JetBrains) — Node workspace

Como usar
- Selecione o ambiente em `http-client.env.json` (ex.: `smoky`, `preview`, `local`).
- Para rotas protegidas, crie um `http-client.private.env.json` no mesmo diretório com seu token:
  {
    "smoky": {
      "TOKEN": "<seu_token_aqui>"
    }
  }
  (O arquivo privado é ignorado pelo Git.)
- Nos requests que exigem auth, adicione o header:
  Authorization: Bearer {{TOKEN}}

Bypass (previews Vercel)
- Em `preview`, defina `BYPASS_URL` para setar o cookie de bypass.
- Execute o request `setup` no topo do arquivo `.http` para gravar o cookie.

Pasta de saída de artefatos
- Respostas geradas por scripts ficam em `.artifacts/`.
