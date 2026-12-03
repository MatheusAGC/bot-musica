# TutsTets — Bot de Música para Discord

Bot de música em Node.js desenvolvido para reproduzir faixas individuais e playlists do YouTube em canais de voz do Discord. O streaming é feito diretamente em memória utilizando `yt-dlp` e `FFmpeg`, sem baixar arquivos de áudio para o disco.

## Funcionalidades

- Reprodução via link de vídeo do YouTube, **playlist inteira** ou busca por nome.
- Fila de reprodução organizada por servidor.
- Streaming direto (`yt-dlp` -> `FFmpeg` -> `@discordjs/voice`) sem armazenamento temporário em disco.
- Desconexão automática quando a fila termina.

## Tecnologias

- [Node.js](https://nodejs.org/) (v18+)
- [discord.js](https://discord.js.org/) & [@discordjs/voice](https://github.com/discordjs/voice)
- [yt-dlp](https://github.com/yt-dlp/yt-dlp)
- [FFmpeg](https://ffmpeg.org/)

## Pré-requisitos

Antes de rodar o projeto, certifique-se de ter instalados e configurados no `PATH` do sistema:

- **Node.js** 18 ou superior
- **FFmpeg**
- **yt-dlp**

No Windows, o FFmpeg e o yt-dlp podem ser instalados via `winget`:

```powershell
winget install Gyan.FFmpeg
winget install yt-dlp.yt-dlp
```

## Configuração no Discord Developer Portal

1. Crie uma aplicação no [Discord Developer Portal](https://discord.com/developers/applications).
2. Na aba **Bot**, gere/copie o **Token** e ative a opção **Message Content Intent** em *Privileged Gateway Intents*.
3. Em **OAuth2 → URL Generator**, selecione o escopo `bot` e as permissões `View Channels`, `Send Messages`, `Connect` e `Speak`.
4. Use a URL gerada para adicionar o bot ao seu servidor.

## Instalação e Execução

1. Clone o repositório e acesse a pasta:

```bash
git clone [https://github.com/MatheusAGC/bot-musica.git](https://github.com/MatheusAGC/bot-musica.git)
cd bot-musica
```

2. Instale as dependências:

```bash
npm install
```

3. Crie um arquivo `.env` na raiz do projeto baseado no `.env.example` e adicione o token do bot:

```env
DISCORD_TOKEN=seu_token_aqui
```

4. Inicie o bot:

```bash
node index.js
```

## Comandos

Prefixo padrão: `!`

| Comando | Atalho | Descrição |
| :--- | :--- | :--- |
| `!play <link ou nome>` | `!p` | Toca uma música, busca por nome ou adiciona uma playlist inteira à fila |
| `!skip` | `!s` | Pula para a próxima música da fila |
| `!queue` | `!q` | Exibe as próximas músicas da fila atual |
| `!stop` | — | Para a reprodução, limpa a fila e desconecta do canal de voz |

## Solução de Problemas

- **Erro ao extrair músicas do YouTube:** atualize o `yt-dlp` rodando `yt-dlp -U` no terminal.
- **Playlist não carrega:** verifique se a visibilidade da playlist no YouTube está definida como **Pública** ou **Não listada** (playlists privadas não são acessíveis sem autenticação).
- **Hospedagem em nuvem:** provedores de nuvem frequentemente têm IPs bloqueados pelo YouTube; o uso local (IP residencial) oferece maior estabilidade.

## Licença

Distribuído sob a licença MIT.