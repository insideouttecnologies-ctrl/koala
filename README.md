# Koala

Galeria para pesquisar e baixar imagens do Unsplash.

## Deploy no Render com Docker

O repositório inclui um `Dockerfile` e um Blueprint em `render.yaml`.

1. Envie o repositório para o GitHub.
2. No Render, crie um **Blueprint** e selecione esse repositório. O Render usará o `render.yaml` para criar o serviço Docker.
3. Configure o valor de `UNSPLASH_ACCESS_KEY` nas variáveis de ambiente do serviço com sua chave do Unsplash.
4. Faça o deploy. O servidor usa a porta `PORT` fornecida pelo Render e escuta em todas as interfaces do container.

Também é possível criar um **Web Service** manualmente, escolher **Docker** como runtime e definir `UNSPLASH_ACCESS_KEY` em **Environment**.

## Executar localmente

Defina `UNSPLASH_ACCESS_KEY` no ambiente ou crie um `.env` local com base em `.env.example`; depois execute `python server.py` e acesse `http://localhost:5500`.
