import {Circle, Rect, Txt, Video, makeScene2D, type View2D} from '@motion-canvas/2d';
import {all, createRef, waitFor} from '@motion-canvas/core';

import deckClip from '../../output/captures/01-barajas.webm';
import gestureClip from '../../output/captures/02-mapa-gestos.webm';
import shuffleClip from '../../output/captures/03-barajado.webm';
import spreadClip from '../../output/captures/04-cruz-celta.webm';
import copyClip from '../../output/captures/05-copiar-lectura.webm';

const GOLD = '#d7b56d';
const PAPER = '#f6f0e2';
const MUTED = '#c9c3d2';
const INK = '#15121d';
const FONT = 'Inter, Avenir, Arial, sans-serif';
const FRAME: [number, number] = [1920, 1080];

const addClip = function* (
  view: View2D,
  src: string,
  seconds: number,
  step: string,
  title: string,
  note: string,
) {
  const video = createRef<Video>();
  const panel = createRef<Rect>();
  const kicker = createRef<Txt>();
  const heading = createRef<Txt>();
  const caption = createRef<Txt>();

  view.add(
    <Video ref={video} src={src} size={FRAME} play={true} />,
  );
  view.add(
    <Rect
      ref={panel}
      position={[0, 350]}
      size={[1510, 206]}
      radius={26}
      fill={'#15121de8'}
      stroke={GOLD}
      lineWidth={2}
      opacity={0}
    />,
  );
  view.add(
    <Txt
      ref={kicker}
      position={[-35, 284]}
      width={1260}
      text={step.toUpperCase()}
      fontFamily={FONT}
      fontSize={20}
      fontWeight={700}
      letterSpacing={4}
      fill={GOLD}
      textAlign={'left'}
      opacity={0}
    />,
  );
  view.add(
    <Txt
      ref={heading}
      position={[-5, 342]}
      width={1320}
      text={title}
      fontFamily={FONT}
      fontSize={48}
      fontWeight={700}
      fill={PAPER}
      textAlign={'left'}
      opacity={0}
    />,
  );
  view.add(
    <Txt
      ref={caption}
      position={[-5, 414]}
      width={1320}
      text={note}
      fontFamily={FONT}
      fontSize={26}
      fill={MUTED}
      textAlign={'left'}
      opacity={0}
    />,
  );

  yield* all(
    video().opacity(1, 0.25),
    panel().opacity(1, 0.35),
    kicker().opacity(1, 0.35),
    heading().opacity(1, 0.45),
    caption().opacity(1, 0.5),
  );
  yield* waitFor(seconds - 1.25);
  yield* all(
    video().opacity(0, 0.45),
    panel().opacity(0, 0.35),
    kicker().opacity(0, 0.3),
    heading().opacity(0, 0.3),
    caption().opacity(0, 0.3),
  );
  video().remove();
  panel().remove();
  kicker().remove();
  heading().remove();
  caption().remove();
};

const addTitleCard = function* (view: View2D) {
  const background = createRef<Rect>();
  const leftCard = createRef<Rect>();
  const rightCard = createRef<Rect>();
  const star = createRef<Txt>();
  const eyebrow = createRef<Txt>();
  const headline = createRef<Txt>();
  const subtitle = createRef<Txt>();

  view.add(
    <Rect ref={background} size={FRAME} fill={'#17131f'} />,
  );
  view.add(
    <Rect
      ref={leftCard}
      position={[-650, 6]}
      size={[300, 490]}
      radius={22}
      rotation={-12}
      fill={'#242031'}
      stroke={'#8c7046'}
      lineWidth={3}
      opacity={0}
    />,
  );
  view.add(
    <Rect
      ref={rightCard}
      position={[-590, 12]}
      size={[300, 490]}
      radius={22}
      rotation={9}
      fill={'#30283a'}
      stroke={GOLD}
      lineWidth={3}
      opacity={0}
    />,
  );
  view.add(
    <Txt
      ref={star}
      position={[-590, 0]}
      text={'✦'}
      fontFamily={FONT}
      fontSize={150}
      fill={GOLD}
      opacity={0}
    />,
  );
  view.add(
    <Txt
      ref={eyebrow}
      position={[220, -205]}
      text={'UNA GUÍA VISUAL'}
      fontFamily={FONT}
      fontSize={24}
      fontWeight={700}
      letterSpacing={7}
      fill={GOLD}
      opacity={0}
    />,
  );
  view.add(
    <Txt
      ref={headline}
      position={[235, -55]}
      width={960}
      text={'Virtual Tarot'}
      fontFamily={FONT}
      fontSize={104}
      fontWeight={700}
      fill={PAPER}
      textAlign={'left'}
      opacity={0}
    />,
  );
  view.add(
    <Txt
      ref={subtitle}
      position={[230, 82]}
      width={930}
      text={'Una lectura, a tu ritmo.'}
      fontFamily={FONT}
      fontSize={42}
      fill={MUTED}
      textAlign={'left'}
      opacity={0}
    />,
  );

  yield* all(
    leftCard().opacity(1, 0.6),
    rightCard().opacity(1, 0.7),
    star().opacity(1, 0.7),
    eyebrow().opacity(1, 0.6),
    headline().opacity(1, 0.8),
    subtitle().opacity(1, 0.9),
  );
  yield* waitFor(3.55);
  yield* all(
    background().opacity(0, 0.45),
    leftCard().opacity(0, 0.35),
    rightCard().opacity(0, 0.35),
    star().opacity(0, 0.35),
    eyebrow().opacity(0, 0.35),
    headline().opacity(0, 0.35),
    subtitle().opacity(0, 0.35),
  );
};

const addAiDemo = function* (view: View2D) {
  const screen = createRef<Rect>();
  const frame = createRef<Rect>();
  const topBar = createRef<Rect>();
  const brand = createRef<Txt>();
  const badge = createRef<Txt>();
  const intro = createRef<Txt>();
  const promptBox = createRef<Rect>();
  const promptLabel = createRef<Txt>();
  const prompt = createRef<Txt>();
  const responseLabel = createRef<Txt>();
  const answerOne = createRef<Txt>();
  const answerTwo = createRef<Txt>();
  const answerThree = createRef<Txt>();
  const privacy = createRef<Txt>();

  view.add(<Rect ref={screen} size={FRAME} fill={'#17131f'} />);
  view.add(
    <Rect
      ref={frame}
      position={[0, 20]}
      size={[1430, 790]}
      radius={28}
      fill={'#211c2b'}
      stroke={'#554862'}
      lineWidth={2}
      opacity={0}
    />,
  );
  view.add(
    <Rect
      ref={topBar}
      position={[0, -330]}
      size={[1430, 168]}
      radius={28}
      fill={'#2a2435'}
      opacity={0}
    />,
  );
  view.add(
    <Txt
      ref={brand}
      position={[-200, -375]}
      width={780}
      text={'ASISTENTE DE LECTURA'}
      fontFamily={FONT}
      fontSize={31}
      fontWeight={700}
      letterSpacing={2}
      fill={PAPER}
      textAlign={'left'}
      opacity={0}
    />,
  );
  view.add(
    <Txt
      ref={badge}
      position={[440, -375]}
      width={440}
      text={'DEMO LOCAL · SIN CONEXIÓN'}
      fontFamily={FONT}
      fontSize={19}
      fontWeight={700}
      letterSpacing={1}
      fill={GOLD}
      textAlign={'right'}
      opacity={0}
    />,
  );
  view.add(
    <Txt
      ref={intro}
      position={[-15, -230]}
      width={1110}
      text={'Después de copiar, tú eliges si quieres usar el texto en otra herramienta.'}
      fontFamily={FONT}
      fontSize={30}
      fill={MUTED}
      textAlign={'left'}
      opacity={0}
    />,
  );
  view.add(
    <Rect
      ref={promptBox}
      position={[0, -55]}
      size={[1170, 150]}
      radius={20}
      fill={'#17131f'}
      stroke={'#655874'}
      lineWidth={2}
      opacity={0}
    />,
  );
  view.add(
    <Txt
      ref={promptLabel}
      position={[-10, -97]}
      width={1050}
      text={'EJEMPLO DE MENSAJE'}
      fontFamily={FONT}
      fontSize={18}
      fontWeight={700}
      letterSpacing={3}
      fill={GOLD}
      textAlign={'left'}
      opacity={0}
    />,
  );
  view.add(
    <Txt
      ref={prompt}
      position={[-10, -38]}
      width={1050}
      text={'“Ayúdame a reflexionar sobre estas cartas sin tratarlo como una predicción.”'}
      fontFamily={FONT}
      fontSize={27}
      fill={PAPER}
      textAlign={'left'}
      opacity={0}
    />,
  );
  view.add(
    <Txt
      ref={responseLabel}
      position={[-15, 82]}
      width={1110}
      text={'RESPUESTA ILUSTRATIVA'}
      fontFamily={FONT}
      fontSize={18}
      fontWeight={700}
      letterSpacing={3}
      fill={GOLD}
      textAlign={'left'}
      opacity={0}
    />,
  );
  view.add(
    <Txt
      ref={answerOne}
      position={[-15, 145]}
      width={1110}
      text={'El conjunto puede invitarte a mirar una situación desde otro ángulo.'}
      fontFamily={FONT}
      fontSize={27}
      fill={PAPER}
      textAlign={'left'}
      opacity={0}
    />,
  );
  view.add(
    <Txt
      ref={answerTwo}
      position={[-15, 205]}
      width={1110}
      text={'Pregúntate qué opciones tienes y qué límites quieres cuidar.'}
      fontFamily={FONT}
      fontSize={27}
      fill={PAPER}
      textAlign={'left'}
      opacity={0}
    />,
  );
  view.add(
    <Txt
      ref={answerThree}
      position={[-15, 265]}
      width={1110}
      text={'Toma estas ideas como reflexión, no como una certeza.'}
      fontFamily={FONT}
      fontSize={27}
      fill={PAPER}
      textAlign={'left'}
      opacity={0}
    />,
  );
  view.add(
    <Txt
      ref={privacy}
      position={[0, 426]}
      width={1370}
      text={'Virtual Tarot solo copia texto al portapapeles: esta pantalla es ficticia y no envía datos.'}
      fontFamily={FONT}
      fontSize={22}
      fill={MUTED}
      textAlign={'center'}
      opacity={0}
    />,
  );

  yield* all(
    frame().opacity(1, 0.45),
    topBar().opacity(1, 0.45),
    brand().opacity(1, 0.5),
    badge().opacity(1, 0.5),
    intro().opacity(1, 0.6),
  );
  yield* all(
    promptBox().opacity(1, 0.3),
    promptLabel().opacity(1, 0.35),
    prompt().opacity(1, 0.5),
  );
  yield* waitFor(1.0);
  yield* all(
    responseLabel().opacity(1, 0.35),
    answerOne().opacity(1, 0.45),
  );
  yield* waitFor(0.65);
  yield* answerTwo().opacity(1, 0.45);
  yield* waitFor(0.65);
  yield* all(
    answerThree().opacity(1, 0.45),
    privacy().opacity(1, 0.45),
  );
  yield* waitFor(6.6);
  yield* all(
    screen().opacity(0, 0.45),
    frame().opacity(0, 0.4),
    topBar().opacity(0, 0.4),
    brand().opacity(0, 0.35),
    badge().opacity(0, 0.35),
    intro().opacity(0, 0.35),
    promptBox().opacity(0, 0.35),
    promptLabel().opacity(0, 0.3),
    prompt().opacity(0, 0.3),
    responseLabel().opacity(0, 0.3),
    answerOne().opacity(0, 0.3),
    answerTwo().opacity(0, 0.3),
    answerThree().opacity(0, 0.3),
    privacy().opacity(0, 0.3),
  );
};

const addEndCard = function* (view: View2D) {
  const background = createRef<Rect>();
  const emblem = createRef<Circle>();
  const star = createRef<Txt>();
  const headline = createRef<Txt>();
  const note = createRef<Txt>();

  view.add(<Rect ref={background} size={FRAME} fill={'#17131f'} />);
  view.add(
    <Circle
      ref={emblem}
      position={[0, -140]}
      size={170}
      stroke={GOLD}
      lineWidth={3}
      fill={'#242031'}
      opacity={0}
    />,
  );
  view.add(
    <Txt
      ref={star}
      position={[0, -140]}
      text={'✦'}
      fontFamily={FONT}
      fontSize={84}
      fill={GOLD}
      opacity={0}
    />,
  );
  view.add(
    <Txt
      ref={headline}
      position={[0, 32]}
      width={1450}
      text={'Tu lectura. Tu criterio.'}
      fontFamily={FONT}
      fontSize={76}
      fontWeight={700}
      fill={PAPER}
      textAlign={'center'}
      opacity={0}
    />,
  );
  view.add(
    <Txt
      ref={note}
      position={[0, 133]}
      width={1450}
      text={'Explora Virtual Tarot y descubre tu propio ritmo.'}
      fontFamily={FONT}
      fontSize={31}
      fill={MUTED}
      textAlign={'center'}
      opacity={0}
    />,
  );

  yield* all(
    emblem().opacity(1, 0.5),
    star().opacity(1, 0.6),
    headline().opacity(1, 0.7),
    note().opacity(1, 0.8),
  );
  yield* waitFor(3.8);
  yield* all(
    background().opacity(0, 0.4),
    emblem().opacity(0, 0.35),
    star().opacity(0, 0.35),
    headline().opacity(0, 0.35),
    note().opacity(0, 0.35),
  );
};

export default makeScene2D(function* (view) {
  yield* addTitleCard(view);
  yield* addClip(
    view,
    deckClip,
    6.9,
    '01 · Barajas',
    'Elige tu baraja',
    'Rider–Waite–Smith o Marsella: cambia el estilo de las cartas.',
  );
  yield* addClip(
    view,
    gestureClip,
    5.45,
    '02 · Gestos',
    'Un mapa a simple vista',
    'Las zonas de la pantalla indican las acciones disponibles.',
  );
  yield* addClip(
    view,
    shuffleClip,
    9.85,
    '03 · Barajado',
    'Mantén pulsado para barajar',
    'Suelta cuando termine el movimiento; la app conserva tu lectura.',
  );
  yield* addClip(
    view,
    spreadClip,
    12.85,
    '04 · Tirada',
    'La Cruz Celta, carta a carta',
    'Elige una posición, coloca la carta y tócala otra vez para voltearla.',
  );
  yield* addClip(
    view,
    copyClip,
    6.35,
    '05 · Compartir',
    'Copia la lectura en Markdown',
    'El texto se queda en tu portapapeles: tú decides qué hacer con él.',
  );
  yield* addAiDemo(view);
  yield* addEndCard(view);
});
