import { spawnSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = fileURLToPath(new URL('.', import.meta.url));
const projectDir = resolve(scriptDir, '../..');
const captureDir = join(projectDir, 'output/captures');
const outputDir = join(projectDir, 'output');
const workDir = join(outputDir, 'render-work');
const outputPath = join(outputDir, 'virtual-tarot-tutorial.mp4');
const posterPath = join(outputDir, 'tutorial-poster.jpg');
const ffmpegPath = process.env.FFMPEG_PATH ?? 'ffmpeg';
const ffprobePath = process.env.FFPROBE_PATH ?? 'ffprobe';
const fontPath = process.env.TUTORIAL_FONT
  ?? '/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf';
const fontBoldPath = process.env.TUTORIAL_FONT_BOLD
  ?? '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf';
const crossfade = 0.35;
const size = '1920x1080';
const [width, height] = size.split('x');
const fps = 30;

const segments = [
  { kind: 'intro', duration: 5, title: 'VIRTUAL TAROT', note: 'Una lectura, a tu ritmo.' },
  {
    file: '01-barajas.webm',
    duration: 8,
    step: '01 · Barajas',
    title: 'Elige tu baraja',
    note: 'Rider–Waite–Smith o Marsella: cambia el estilo de las cartas.',
  },
  {
    file: '02-mapa-gestos.webm',
    duration: 5.5,
    step: '02 · Gestos',
    title: 'Un mapa a simple vista',
    note: 'Las zonas de la pantalla indican las acciones disponibles.',
  },
  {
    file: '03-barajado.webm',
    duration: 10.5,
    step: '03 · Barajado',
    title: 'Mantén pulsado para barajar',
    note: 'Suelta cuando termine el movimiento; la app conserva tu lectura.',
  },
  {
    file: '04-cruz-celta.webm',
    duration: 16.5,
    step: '04 · Tirada',
    title: 'La Cruz Celta, carta a carta',
    note: 'Elige una posición, coloca la carta y tócala otra vez para voltearla.',
  },
  {
    file: '05-copiar-lectura.webm',
    duration: 6.5,
    step: '05 · Compartir',
    title: 'Copia la lectura en Markdown',
    note: 'El texto se queda en tu portapapeles: tú decides qué hacer con él.',
  },
  { kind: 'ai', duration: 12 },
  { kind: 'outro', duration: 5, title: 'Tu lectura. Tu criterio.' },
];

const run = (binary, args) => {
  const result = spawnSync(binary, args, { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${binary} terminó con código ${result.status}.`);
  return result.stdout;
};

const writeText = async (name, value) => {
  const path = join(workDir, name);
  await writeFile(path, value, 'utf8');
  return path;
};

const filterText = (path, options) => {
  const common = [
    `fontfile='${options.bold ? fontBoldPath : fontPath}'`,
    `textfile='${path}'`,
    `fontcolor=${options.color ?? '0xf6f0e2'}`,
    `fontsize=${options.size}`,
    `x=${options.x}`,
    `y=${options.y}`,
    'expansion=none',
  ];
  return `drawtext=${common.join(':')}`;
};

const normalize = (label, inputIndex, duration, filters = []) => {
  const chain = [
    `trim=duration=${duration}`,
    'setpts=PTS-STARTPTS',
    `scale=${size}:force_original_aspect_ratio=decrease`,
    `pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2:color=0x17131f`,
    'setsar=1',
    `fps=${fps}`,
    ...filters,
    'format=yuv420p',
    'settb=AVTB',
    'setpts=PTS-STARTPTS',
  ];
  return `[${inputIndex}:v]${chain.join(',')}[${label}]`;
};

const labelFilters = async (segment, index) => {
  const kicker = await writeText(`segment-${index}-kicker.txt`, segment.step);
  const title = await writeText(`segment-${index}-title.txt`, segment.title);
  const note = await writeText(`segment-${index}-note.txt`, segment.note);
  return [
    `drawbox=x=205:y=790:w=1510:h=206:color=0x15121d:t=fill`,
    `drawbox=x=205:y=790:w=1510:h=206:color=0xd7b56d:t=2`,
    filterText(kicker, { size: 20, x: 310, y: 824, color: '0xd7b56d', bold: true }),
    filterText(title, { size: 46, x: 310, y: 872, bold: true }),
    filterText(note, { size: 24, x: 310, y: 941, color: '0xc9c3d2' }),
  ];
};

const introFilters = async () => {
  const eyebrow = await writeText('intro-eyebrow.txt', 'UNA GUÍA VISUAL');
  const title = await writeText('intro-title.txt', 'Virtual Tarot');
  const note = await writeText('intro-note.txt', 'Una lectura, a tu ritmo.');
  const roman = await writeText('intro-roman.txt', 'XVII');
  return [
    'drawbox=x=285:y=285:w=330:h=490:color=0x242031:t=fill',
    'drawbox=x=285:y=285:w=330:h=490:color=0x8c7046:t=4',
    'drawbox=x=335:y=270:w=330:h=490:color=0x30283a:t=fill',
    'drawbox=x=335:y=270:w=330:h=490:color=0xd7b56d:t=4',
    filterText(roman, { size: 72, x: 455, y: 480, color: '0xd7b56d', bold: true }),
    filterText(eyebrow, { size: 22, x: 790, y: 380, color: '0xd7b56d', bold: true }),
    filterText(title, { size: 104, x: 790, y: 465, bold: true }),
    filterText(note, { size: 42, x: 794, y: 610, color: '0xc9c3d2' }),
  ];
};

const aiFilters = async () => {
  const heading = await writeText('ai-heading.txt', 'ASISTENTE DE LECTURA');
  const badge = await writeText('ai-badge.txt', 'DEMO LOCAL · SIN CONEXIÓN');
  const intro = await writeText('ai-intro.txt', 'Después de copiar, tú eliges si quieres usar el texto en otra herramienta.');
  const promptLabel = await writeText('ai-prompt-label.txt', 'EJEMPLO DE MENSAJE');
  const prompt = await writeText(
    'ai-prompt.txt',
    '“Ayúdame a reflexionar sobre estas cartas sin tratarlo como una predicción.”',
  );
  const responseLabel = await writeText('ai-response-label.txt', 'RESPUESTA ILUSTRATIVA');
  const responseOne = await writeText(
    'ai-response-one.txt',
    'El conjunto puede invitarte a mirar una situación desde otro ángulo.',
  );
  const responseTwo = await writeText(
    'ai-response-two.txt',
    'Pregúntate qué opciones tienes y qué límites quieres cuidar.',
  );
  const responseThree = await writeText(
    'ai-response-three.txt',
    'Toma estas ideas como reflexión, no como una certeza.',
  );
  const privacy = await writeText(
    'ai-privacy.txt',
    'Virtual Tarot solo copia texto al portapapeles: esta pantalla es ficticia y no envía datos.',
  );

  return [
    'drawbox=x=245:y=145:w=1430:h=790:color=0x211c2b:t=fill',
    'drawbox=x=245:y=145:w=1430:h=790:color=0x554862:t=3',
    'drawbox=x=245:y=145:w=1430:h=168:color=0x2a2435:t=fill',
    filterText(heading, { size: 30, x: 325, y: 205, bold: true }),
    filterText(badge, { size: 18, x: 1165, y: 210, color: '0xd7b56d', bold: true }),
    filterText(intro, { size: 27, x: 325, y: 365, color: '0xc9c3d2' }),
    'drawbox=x=325:y=420:w=1270:h=150:color=0x17131f:t=fill',
    'drawbox=x=325:y=420:w=1270:h=150:color=0x655874:t=2',
    filterText(promptLabel, { size: 18, x: 370, y: 460, color: '0xd7b56d', bold: true }),
    filterText(prompt, { size: 25, x: 370, y: 520 }),
    filterText(responseLabel, { size: 18, x: 325, y: 630, color: '0xd7b56d', bold: true }),
    filterText(responseOne, { size: 25, x: 325, y: 690 }),
    filterText(responseTwo, { size: 25, x: 325, y: 750 }),
    filterText(responseThree, { size: 25, x: 325, y: 810 }),
    filterText(privacy, { size: 20, x: 270, y: 1000, color: '0xc9c3d2' }),
  ];
};

const outroFilters = async () => {
  const emblem = await writeText('outro-emblem.txt', '✦');
  const title = await writeText('outro-title.txt', 'Tu lectura. Tu criterio.');
  const note = await writeText('outro-note.txt', 'Explora Virtual Tarot y descubre tu propio ritmo.');
  return [
    'drawbox=x=875:y=230:w=170:h=170:color=0x242031:t=fill',
    'drawbox=x=875:y=230:w=170:h=170:color=0xd7b56d:t=3',
    filterText(emblem, { size: 82, x: 924, y: 340, color: '0xd7b56d' }),
    filterText(title, { size: 72, x: 470, y: 535, bold: true }),
    filterText(note, { size: 30, x: 520, y: 640, color: '0xc9c3d2' }),
  ];
};

const probe = async () => JSON.parse(run(ffprobePath, [
  '-v', 'error',
  '-show_entries', 'format=duration',
  '-show_entries', 'stream=codec_name,width,height,r_frame_rate,codec_type',
  '-of', 'json',
  outputPath,
]));

const main = async () => {
  await mkdir(workDir, { recursive: true });
  const argumentsList = ['-hide_banner', '-y'];
  const inputs = [];

  for (const [index, segment] of segments.entries()) {
    if (segment.file) {
      const path = join(captureDir, segment.file);
      try {
        await readFile(path);
      } catch {
        throw new Error(`Falta la captura ${path}; ejecuta primero «npm --prefix tutorial run capture».`);
      }
      argumentsList.push('-i', path);
    } else {
      argumentsList.push(
        '-f', 'lavfi',
        '-i', `color=c=0x17131f:s=${size}:r=${fps}:d=${segment.duration}`,
      );
    }

    const filters = segment.kind === 'intro'
      ? await introFilters()
      : segment.kind === 'ai'
        ? await aiFilters()
        : segment.kind === 'outro'
          ? await outroFilters()
          : await labelFilters(segment, index);
    inputs.push(normalize(`segment${index}`, index, segment.duration, filters));
  }

  const graph = [...inputs];
  let current = 'segment0';
  let accumulatedDuration = segments[0].duration;
  for (let index = 1; index < segments.length; index += 1) {
    const next = `mix${index}`;
    const offset = (accumulatedDuration - crossfade).toFixed(3);
    graph.push(
      `[${current}][segment${index}]xfade=transition=fade:duration=${crossfade}:offset=${offset},format=yuv420p[${next}]`,
    );
    current = next;
    accumulatedDuration += segments[index].duration - crossfade;
  }

  argumentsList.push(
    '-filter_complex', graph.join(';'),
    '-map', `[${current}]`,
    '-an',
    '-r', String(fps),
    '-c:v', 'libx264',
    '-preset', 'veryfast',
    '-crf', '20',
    '-pix_fmt', 'yuv420p',
    '-movflags', '+faststart',
    outputPath,
  );

  console.log(`Componiendo la primera versión en ${outputPath}`);
  run(ffmpegPath, argumentsList);

  const result = await probe();
  const video = result.streams.find((stream) => stream.codec_type === 'video');
  const duration = Number(result.format.duration);
  if (video?.codec_name !== 'h264' || video.width !== 1920 || video.height !== 1080) {
    throw new Error('El render no cumple H.264 y 1920×1080.');
  }
  if (duration < 60 || duration > 90) {
    throw new Error(`El render dura ${duration.toFixed(2)} s; debe durar entre 60 y 90 s.`);
  }
  console.log(`MP4 H.264 listo: ${duration.toFixed(2)} s, ${video.width}×${video.height}, ${video.r_frame_rate} fps.`);

  run(ffmpegPath, [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-ss', '2.2',
    '-i', outputPath,
    '-frames:v', '1',
    '-vf', 'scale=1280:720:flags=lanczos',
    '-q:v', '2',
    posterPath,
  ]);
  console.log(`Miniatura 16:9 lista: ${posterPath}`);
};

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
