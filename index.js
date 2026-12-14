require('dotenv').config();
const { Client, GatewayIntentBits } = require('discord.js');
const {
  joinVoiceChannel,
  createAudioPlayer,
  createAudioResource,
  AudioPlayerStatus,
  StreamType,
} = require('@discordjs/voice');
const { spawn, execFile } = require('child_process');

const PREFIX = '!';
const YTDLP_COOKIES = ['--cookies', 'cookies.txt'];
const queues = new Map();

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildVoiceStates,
  ],
});

// Resolve link de vídeo, playlist inteira ou termo de busca via yt-dlp
function resolveTracks(query) {
  return new Promise((resolve, reject) => {
    const input = query.startsWith('http') ? query : `ytsearch1:${query}`;
execFile(
  'yt-dlp',
  [...YTDLP_COOKIES, '--flat-playlist', '-J', '--no-warnings', input],
      { maxBuffer: 10 * 1024 * 1024 },
      (err, stdout) => {
        if (err) return reject(err);
        try {
          const data = JSON.parse(stdout);
          if (Array.isArray(data.entries)) {
            const tracks = data.entries
              .filter((e) => e && e.id)
              .map((e) => ({
                title: e.title || 'Sem título',
                url: e.url?.startsWith('http')
                  ? e.url
                  : `https://www.youtube.com/watch?v=${e.id}`,
              }));
            return resolve(tracks);
          }
          return resolve([
            {
              title: data.title || 'Sem título',
              url: data.webpage_url || query,
            },
          ]);
        } catch (parseErr) {
          reject(parseErr);
        }
      }
    );
  });
}

function killProcesses(queue) {
  if (queue.ytdlp) {
    queue.ytdlp.kill('SIGKILL');
    queue.ytdlp = null;
  }
  if (queue.ffmpeg) {
    queue.ffmpeg.kill('SIGKILL');
    queue.ffmpeg = null;
  }
}

function playNext(guildId) {
  const queue = queues.get(guildId);
  if (!queue) return;

  killProcesses(queue);

  if (queue.songs.length === 0) {
    queue.textChannel.send('Fila encerrada. Saindo do canal de voz.');
    queue.connection.destroy();
    queues.delete(guildId);
    return;
  }

  const song = queue.songs[0];

  // Faz streaming do áudio direto da memória sem baixar arquivos para o disco
  const ytdlp = spawn('yt-dlp', [
  ...YTDLP_COOKIES,
  '-f', 'bestaudio/best',
  '-o', '-',
  '--no-warnings',
  song.url,
]);
      const ffmpeg = spawn('ffmpeg', [
        '-i', 'pipe:0',
        '-f', 's16le',
        '-ar', '48000',
        '-ac', '2',
        '-loglevel', 'error',
        'pipe:1',
      ]);

      ytdlp.stdout.pipe(ffmpeg.stdin);

      // Exibe no terminal o erro real se o áudio falhar
      ytdlp.stderr.on('data', (data) => console.error(`[yt-dlp]: ${data}`));
      ffmpeg.stderr.on('data', (data) => console.error(`[ffmpeg]: ${data}`));

      // Evita crash por erro EPIPE ao pular ou parar a música
      ffmpeg.stdin.on('error', () => {});
      ytdlp.on('error', (err) => console.error('Erro no yt-dlp:', err));
      ffmpeg.on('error', (err) => console.error('Erro no ffmpeg:', err));

  queue.ytdlp = ytdlp;
  queue.ffmpeg = ffmpeg;

  const resource = createAudioResource(ffmpeg.stdout, {
    inputType: StreamType.Raw,
  });

  queue.player.play(resource);
  queue.textChannel.send(`Tocando agora: **${song.title}**`);
}

client.once('clientReady', () => {
  console.log(`Bot online como ${client.user.tag}`);
});

client.on('messageCreate', async (message) => {
  if (message.author.bot || !message.guild || !message.content.startsWith(PREFIX)) {
    return;
  }

  const [command, ...args] = message.content.slice(PREFIX.length).trim().split(/\s+/);
  const guildId = message.guild.id;

  if (command === 'play' || command === 'p') {
    const query = args.join(' ');
    if (!query) return message.reply('Informe um link, playlist ou nome da música.');

    const voiceChannel = message.member.voice.channel;
    if (!voiceChannel) return message.reply('Entre em um canal de voz primeiro.');

    const loadingMsg = await message.reply('Carregando áudio/playlist...');

    try {
      const tracks = await resolveTracks(query);
      if (tracks.length === 0) {
        return loadingMsg.edit('Nenhuma música encontrada.');
      }

      let queue = queues.get(guildId);

      if (!queue) {
        const connection = joinVoiceChannel({
          channelId: voiceChannel.id,
          guildId,
          adapterCreator: message.guild.voiceAdapterCreator,
        });

        const player = createAudioPlayer();
        connection.subscribe(player);

        queue = {
          textChannel: message.channel,
          connection,
          player,
          songs: [],
          ytdlp: null,
          ffmpeg: null,
        };

        player.on(AudioPlayerStatus.Idle, () => {
          queue.songs.shift();
          playNext(guildId);
        });

        player.on('error', (err) => {
          console.error('Erro no player:', err);
          queue.songs.shift();
          playNext(guildId);
        });

        queues.set(guildId, queue);
        queue.songs.push(...tracks);

        await loadingMsg.edit(
          tracks.length > 1
            ? `Playlist adicionada com **${tracks.length} músicas**.`
            : `Adicionado à fila: **${tracks[0].title}**`
        );

        playNext(guildId);
      } else {
        queue.songs.push(...tracks);
        await loadingMsg.edit(
          tracks.length > 1
            ? `**${tracks.length} músicas** adicionadas à fila.`
            : `Adicionado à fila: **${tracks[0].title}**`
        );
      }
    } catch (err) {
      console.error(err);
      loadingMsg.edit('Não consegui carregar esse link. Verifique se a playlist é pública ou atualize o yt-dlp.');
    }
  }

  if (command === 'skip' || command === 's') {
    const queue = queues.get(guildId);
    if (!queue) return message.reply('Não há nada tocando.');
    queue.player.stop();
    message.reply('Música pulada.');
  }

  if (command === 'stop') {
    const queue = queues.get(guildId);
    if (!queue) return message.reply('Não há nada tocando.');
    queue.songs = [];
    killProcesses(queue);
    queue.player.stop();
    queue.connection.destroy();
    queues.delete(guildId);
    message.reply('Reprodução encerrada e fila limpa.');
  }

  if (command === 'queue' || command === 'q') {
    const queue = queues.get(guildId);
    if (!queue || queue.songs.length === 0) {
      return message.reply('A fila está vazia.');
    }
    const list = queue.songs
      .slice(0, 10)
      .map((song, i) => `${i === 0 ? '**[Tocando]**' : `${i}.`} ${song.title}`)
      .join('\n');
    const extra =
      queue.songs.length > 10 ? `\n...e mais ${queue.songs.length - 10} músicas.` : '';
    message.reply(`**Fila atual:**\n${list}${extra}`);
  }
});

client.login(process.env.DISCORD_TOKEN);