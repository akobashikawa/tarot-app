import { createServer } from 'node:http';
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const scriptDir = fileURLToPath(new URL('.', import.meta.url));
const projectDir = resolve(scriptDir, '../..');
const repoDir = resolve(projectDir, '..');
const publicDir = resolve(repoDir, 'public');
const captureDir = resolve(projectDir, 'output/captures');
const viewport = { width: 1920, height: 1080 };
const mimeTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
};

const send = (response, status, body, contentType = 'text/plain; charset=utf-8') => {
  response.writeHead(status, { 'content-type': contentType });
  response.end(body);
};

const server = createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    const filePath = resolve(publicDir, `.${pathname}`);
    if (filePath !== publicDir && !filePath.startsWith(`${publicDir}${sep}`)) {
      send(response, 403, 'Forbidden');
      return;
    }

    const resolvedPath = (await stat(filePath)).isDirectory()
      ? join(filePath, 'index.html')
      : filePath;
    const content = await readFile(resolvedPath);
    send(response, 200, content, mimeTypes[extname(resolvedPath)] ?? 'application/octet-stream');
  } catch {
    send(response, 404, 'Not found');
  }
});

const listen = (target) => new Promise((resolvePromise, reject) => {
  target.once('error', reject);
  target.listen(0, '127.0.0.1', resolvePromise);
});

const wait = (page, milliseconds) => page.waitForTimeout(milliseconds);

const main = async () => {
  await mkdir(captureDir, { recursive: true });
  await listen(server);
  const { port } = server.address();
  const origin = `http://127.0.0.1:${port}`;
  const executablePath = process.env.CHROMIUM_PATH || process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;
  const browser = await chromium.launch({
    headless: true,
    ...(executablePath ? { executablePath } : {}),
  });
  const externalRequests = [];

  const recordClip = async (name, action) => {
    const recordingDir = await mkdtemp(join(tmpdir(), `tarot-${name}-`));
    const context = await browser.newContext({
      viewport,
      deviceScaleFactor: 1,
      locale: 'es-ES',
      timezoneId: 'UTC',
      recordVideo: { dir: recordingDir, size: viewport },
    });
    const pageErrors = [];
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
    await context.route('**/*', async (route) => {
      const requestUrl = new URL(route.request().url());
      if (requestUrl.origin !== origin) {
        externalRequests.push(requestUrl.href);
        await route.abort();
        return;
      }
      await route.continue();
    });

    const page = await context.newPage();
    page.on('pageerror', (error) => pageErrors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') pageErrors.push(message.text());
    });
    const video = page.video();
    let completed = false;

    try {
      await page.goto(`${origin}/?deck=rws&spread=celtic-cross`, { waitUntil: 'networkidle' });
      await page.locator('.pointer').waitFor({ state: 'visible' });
      await wait(page, 900);
      await action(page, context);
      await wait(page, 900);
      completed = true;
    } finally {
      await context.close();
    }

    const outputPath = join(captureDir, `${name}.webm`);
    try {
      if (!completed) throw new Error(`La captura «${name}» no terminó.`);
      await video.saveAs(outputPath);
    } finally {
      await rm(recordingDir, { recursive: true, force: true });
    }

    if (pageErrors.length) {
      throw new Error(`Errores del navegador en «${name}»:\n${pageErrors.join('\n')}`);
    }
    console.log(`Captura guardada: ${relative(repoDir, outputPath)}`);
  };

  try {
    await recordClip('01-barajas', async (page) => {
      await page.keyboard.press('e');
      await page.locator('.help-screen').waitFor({ state: 'visible' });
      await wait(page, 1000);
      await page.locator('.help-actions .help-button').first().click();
      await page.locator('.admin-screen').waitFor({ state: 'visible' });
      const marseilleRow = page.getByRole('button', { name: /Tarot de Marsella/ });
      await marseilleRow.click();
      await page.getByRole('button', { name: 'Usar esta baraja' }).click();
      await page.locator('.admin-screen .back-button').click();
      await page.locator('.help-screen').waitFor({ state: 'visible' });
      await page.locator('.help-screen .back-button').click();
      await page.locator('.admin-screen').waitFor({ state: 'hidden' });
      await page.locator('.stack .card').first().waitFor({ state: 'visible' });
      await page.keyboard.press('Enter');
      await wait(page, 700);
      await wait(page, 1500);
    });

    await recordClip('02-mapa-gestos', async (page) => {
      await page.keyboard.press('e');
      await page.locator('.help-map').waitFor({ state: 'visible' });
      await wait(page, 2800);
    });

    await recordClip('03-barajado', async (page) => {
      await page.keyboard.press('Enter');
      await wait(page, 600);
      const pointer = page.locator('.pointer');
      const box = await pointer.boundingBox();
      if (!box) throw new Error('No se encontró el puntero de la baraja.');
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.locator('.shuffle-vfx.shuffling').waitFor({ state: 'visible', timeout: 8000 });
      await wait(page, 3700);
      await page.mouse.up();
      await wait(page, 450);
    });

    await recordClip('04-cruz-celta', async (page) => {
      await page.keyboard.press('e');
      await page.locator('.help-screen').waitFor({ state: 'visible' });
      await page.locator('.help-actions .help-button').first().click();
      await page.locator('.admin-screen').waitFor({ state: 'visible' });
      await page.getByRole('tab', { name: 'Tiradas' }).click();
      const alternateSpread = page.locator('.admin-row')
        .filter({ hasText: 'SITUACION, ACCION Y RESULTADO' }).first();
      await alternateSpread.click();
      await page.getByRole('button', { name: 'Usar esta tirada' }).click();
      const celticCross = page.locator('.admin-row').filter({ hasText: 'CRUZ CELTA' }).first();
      await celticCross.click();
      await page.getByRole('button', { name: 'Usar esta tirada' }).click();
      await page.locator('.admin-screen .back-button').click();
      await page.locator('.help-screen').waitFor({ state: 'visible' });
      await page.locator('.help-screen .back-button').click();
      await page.locator('.admin-screen').waitFor({ state: 'hidden' });
      await page.keyboard.press('q');
      await page.locator('.spreads-screen').waitFor({ state: 'visible' });

      for (let index = 0; index < 10; index += 1) {
        await page.keyboard.press(String((index + 1) % 10));
        await page.keyboard.press('Enter');
        await page.locator(`.spreads-screen .slot[data-index="${index}"] .rotated-card`)
          .waitFor({ state: 'attached' });
        await wait(page, 350);
        await page.keyboard.press('Enter');
        await wait(page, 350);
      }

      await page.mouse.move(viewport.width / 2, viewport.height / 2);
      for (let index = 0; index < 4; index += 1) {
        await page.mouse.wheel(0, 100);
        await wait(page, 100);
      }
      const placedCards = await page.locator('.spreads-screen .slot .rotated-card').count();
      if (placedCards !== 10) {
        throw new Error(`La Cruz Celta quedó con ${placedCards} cartas colocadas; se esperaban 10.`);
      }
      await wait(page, 900);
    });

    await recordClip('05-copiar-lectura', async (page) => {
      await page.keyboard.press('q');
      await page.locator('.spreads-screen').waitFor({ state: 'visible' });

      for (let index = 0; index < 3; index += 1) {
        await page.keyboard.press(String(index + 1));
        await page.keyboard.press('Enter');
        await page.locator(`.spreads-screen .slot[data-index="${index}"] .rotated-card`)
          .waitFor({ state: 'attached' });
        await wait(page, 500);
        await page.keyboard.press('Enter');
        await wait(page, 500);
      }

      await page.locator('.copy-button:not([disabled])').click();
      await page.waitForFunction(() =>
        document.querySelector('.copy-button')?.textContent.includes('✓ Copiado'));
      const markdown = await page.evaluate(() => navigator.clipboard.readText());
      if (!markdown.includes('**Baraja:**') || !markdown.includes('**Tirada:**')) {
        throw new Error('El portapapeles no contiene el Markdown esperado de la lectura.');
      }
      await writeFile(join(captureDir, 'lectura-ejemplo.md'), markdown, 'utf8');
      await wait(page, 300);
    });

    if (externalRequests.length) {
      throw new Error(`La captura intentó cargar recursos externos:\n${externalRequests.join('\n')}`);
    }
  } finally {
    await browser.close();
    await new Promise((resolvePromise, reject) => {
      server.close((error) => (error ? reject(error) : resolvePromise()));
    });
  }
};

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
