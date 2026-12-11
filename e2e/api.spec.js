// @ts-check
const { test, expect } = require('@playwright/test');

test('GET /api/health responde ok', async ({ request }) => {
  const response = await request.get('/api/health');
  expect(response.ok()).toBeTruthy();
  const body = await response.json();
  expect(body).toMatchObject({ ok: true, service: 'stream-assets' });
});

test('GET /api/assets devuelve el manifiesto', async ({ request }) => {
  const response = await request.get('/api/assets');
  expect(response.ok()).toBeTruthy();
  const manifest = await response.json();
  expect(manifest.version).toBe(1);
  expect(manifest.assets.length).toBeGreaterThan(0);
  expect(manifest.overlay.main).toBe('/overlay/index.html');
});

test('GET /txt/hola.txt respeta ?line y ?full', async ({ request }) => {
  const line = await request.get('/txt/hola.txt?line=1');
  expect(line.ok()).toBeTruthy();
  expect(await line.text()).toBe('Buenas noches.');

  const full = await request.get('/txt/hola.txt?full=true');
  expect(full.ok()).toBeTruthy();
  const text = await full.text();
  expect(text.split('\n').length).toBeGreaterThan(1);
  expect(text).toContain('Buenas noches.');
});

test('GET /dbd/perk y /dbd/pj responden texto para el chat', async ({ request }) => {
  const perk = await request.get('/dbd/perk?q=adren');
  expect(perk.ok()).toBeTruthy();
  expect(await perk.text()).toMatch(/^Adrenalina \(Meg Thomas\): /);

  const changed = await request.get('/dbd/perk?q=kindred');
  expect(await changed.text()).toContain('[cambió en 10.2.0]');
  const recent = await (await request.get('/dbd/perk?q=murmullos')).text();
  expect(recent).toContain('7 % de Celeridad');
  expect(recent).toContain('[cambió en 10.3.0]');
  const gift = await (await request.get('/dbd/perk?q=mejor regalo')).text();
  expect(gift).toContain('con un palé');
  expect(gift).toContain('[cambió en 10.3.1]');
  expect(await (await request.get('/dbd/perk?q=kill spree')).text()).toContain('12/16/20');
  const kill = await (await request.get('/dbd/perk?q=oleada')).text();
  expect(kill).toMatch(/^Oleada de asesinatos \(Terrifier\): /);
  expect(kill).toContain('12/16/20');
  expect(await (await request.get('/dbd/pj?q=terrifier')).text()).toBe('Terrifier (asesino): Hazmerreír · Oleada de asesinatos · Triquiñuela');
  expect(await (await request.get('/dbd/pj?q=art')).text()).toContain('Terrifier (asesino)');

  const pj = await request.get('/dbd/pj?q=jake');
  expect(await pj.text()).toBe('Jake Park (superviviente): Espíritu calmado · Voluntad de hierro · Sabotear');

  const ambiguous = await request.get('/dbd/pj?q=grimes');
  expect(await ambiguous.text()).toContain('Rick Grimes');
});

test('GET /dbd/pj.svg devuelve una tarjeta con los iconos embebidos', async ({ request }) => {
  const response = await request.get('/dbd/pj.svg?q=ash');
  expect(response.ok()).toBeTruthy();
  expect(response.headers()['content-type']).toContain('image/svg+xml');
  const svg = await response.text();
  expect(svg).toContain('Ashley J. Williams');
  expect((svg.match(/data:image\/webp;base64,/g) || []).length).toBe(4);
});

test('GET /dbd/random/* da solo el resultado en el chat y la tarjeta coincide con la misma semilla', async ({ request }) => {
  const chat = await (await request.get('/dbd/random/build?s=42&u=Prueba')).text();
  expect(chat).toMatch(/^[^|]+ · [^|]+ \| .+/);
  expect(chat).not.toContain('Prueba');
  expect(await (await request.get('/dbd/random/build?r=killer&s=42')).text()).toMatch(/^[^|]+ \| [^|]+ · .+ \| /);
  const survi = await (await request.get('/dbd/random/survi?s=7')).text();
  const name = survi.split(':')[0];
  expect(await (await request.get('/dbd/random/survi.svg?s=7')).text()).toContain(name.replace(/&/g, '&amp;').replace(/'/g, '&#39;'));

  const a = await (await request.get('/dbd/random/build.svg?s=42&u=Prueba')).text();
  const b = await (await request.get('/dbd/random/build.svg?s=42&u=Prueba')).text();
  expect(a).toBe(b);
  expect(a).toContain('class="spin"');
  expect(a.match(/class="land"/g).length).toBe(7);

  const killer = await (await request.get('/dbd/random/build.svg?r=killer&s=42')).text();
  expect(killer).toContain('Ruleta de asesino');
  const pick = await (await request.get('/dbd/random/killer.svg?s=7')).text();
  expect(pick.match(/class="land"/g).length).toBeGreaterThanOrEqual(2);
});

test('GET /dbd/pj tolera erratas y lista las perks genéricas', async ({ request }) => {
  expect(await (await request.get('/dbd/pj?q=trampro')).text()).toMatch(/^El Trampero \(asesino\)/);
  expect(await (await request.get('/dbd/pj?q=clodet')).text()).toContain('Claudette Morel');
  expect(await (await request.get('/dbd/pj?q=xyzw')).text()).toMatch(/^No encuentro/);

  expect(await (await request.get('/dbd/pj?q=genericas')).text()).toMatch(/^Perks genéricas de superviviente \(\d+\): /);
  expect(await (await request.get('/dbd/pj?q=genericas killer')).text()).toMatch(/^Perks genéricas de asesino \(\d+\): /);
  const card = await request.get('/dbd/pj.svg?q=genericas');
  expect(card.headers()['content-type']).toContain('image/svg+xml');
});

test('GET /dbd/perk busca también por efecto de estado', async ({ request }) => {
  const haste = await (await request.get('/dbd/perk?q=celeridad')).text();
  expect(haste).toMatch(/^Perks con Celeridad \(\d+\): Survi: /);
  expect(haste.length).toBeLessThanOrEqual(450);
  expect(await (await request.get('/dbd/perk?q=exhausted killer')).text()).toMatch(/^Perks con Agotamiento de asesino \(\d+\): /);
  expect(await (await request.get('/dbd/perk?q=evacion')).text()).toContain('Autoconservación');
  expect(await (await request.get('/dbd/perk?q=desesperanza')).text()).toMatch(/^Ninguna perk menciona Desesperanza/);
  expect(await (await request.get('/dbd/perk?q=adrenalina')).text()).toMatch(/^Adrenalina \(/);
  const card = await (await request.get('/dbd/perk.svg?q=ceguera')).text();
  expect(card).toContain('Perks con Ceguera');
});

test('GET /dbd/mapa da el reino con sus variantes, el mapa suelto o una sugerencia', async ({ request }) => {
  const realm = await (await request.get('/dbd/mapa?q=mcmillan')).text();
  expect(realm).toMatch(/^La finca Macmillan \(5 mapas\): Torre de carbón \(2 variantes\)/);
  expect(await (await request.get('/dbd/mapa?q=granja')).text()).toMatch(/^Granja Coldwind \(5 mapas\)/);
  expect(await (await request.get('/dbd/mapa?q=pantano')).text()).toContain('La rosa pálida');
  const map = await (await request.get('/dbd/mapa?q=torre de carbon')).text();
  expect(map).toMatch(/^Torre de carbón \(La finca Macmillan, 2 variantes\)\. Otros mapas del reino: /);
  expect(await (await request.get('/dbd/mapa?q=badham')).text()).toContain('5 variantes');
  expect(await (await request.get('/dbd/mapa')).text()).toMatch(/^Uso: !mapa/);
  expect(await (await request.get('/dbd/mapa?q=zzzzzz')).text()).toMatch(/^No encuentro/);
  const card = await request.get('/dbd/mapa.svg?q=macmillan');
  expect(card.headers()['content-type']).toContain('image/svg+xml');
  expect(await card.text()).toContain('2 variantes');
});

test('GET /dbd/mapa.svg incluye el plano cuando el mapa lo tiene', async ({ request }) => {
  const withPlan = await (await request.get('/dbd/mapa.svg?q=casa de los thompson')).text();
  expect(withPlan).toContain('>Plano<');
  const without = await (await request.get('/dbd/mapa.svg?q=almacen quejumbroso')).text();
  expect(without).toContain('Sin plano todavía');
});

test('GET /dbd/codigos lista los códigos activos, permanentes y caducados', async ({ request }) => {
  const get = async q => (await request.get('/dbd/codigos?hoy=2026-11-23&q=' + encodeURIComponent(q))).text();

  const active = await get('');
  expect(active).toMatch(/^Códigos de DBD activos: /);
  expect(active).toContain('DIABLO (');
  expect(active).toContain('hasta 25 nov');
  expect(active).toContain('200k puntos de sangre');
  expect(active).not.toContain('MACHETE');
  expect(active).toContain('!codigos permanentes');
  expect(active.length).toBeLessThanOrEqual(450);

  expect(await get('permanentes')).toContain('BDGPRIDE (Pride Badge)');
  expect(await get('caducados')).toMatch(/^\d+ códigos caducados\. Los últimos: BPFFM2026 \(18 nov\)/);
  expect(await get('diablo')).toBe('DIABLO: Diablo Collection "Tristram Ruins" Banner & "Horadric Cube" Badge — activo hasta el 25 nov');
  expect(await get('machete')).toContain('caducó el 31 oct');
  expect(await get('reddit1mil')).toContain('no caduca');
  expect(await get('noexiste')).toContain('No tengo el código');

  // Un código con la fecha pasada cuenta como caducado aunque la fuente aún no lo marque.
  const later = await (await request.get('/dbd/codigos?hoy=2026-11-26')).text();
  expect(later).not.toContain('DIABLO');
  expect(later).toContain('ROADTRIP (Dark Bomber Torso for Shane Wiigwaas, hasta 1 oct 2027)');
  expect(await (await request.get('/dbd/codigos?hoy=2026-11-26&q=diablo')).text()).toContain('caducó el 25 nov');

  const december = await (await request.get('/dbd/codigos?hoy=2026-12-09')).text();
  expect(december).toContain('SANTACLOWNBNR (');
  expect(await (await request.get('/dbd/codigos?hoy=2027-01-01&q=santaclownbnr')).text()).toContain('caducó el 31 dic');

  expect(await (await request.get('/dbd/codigos?hoy=2026-12-12')).text()).toContain('SCOOBY');
  expect(await (await request.get('/dbd/codigos?hoy=2026-12-12&q=scooby')).text()).toContain('activo hasta el 11 ene');
  expect(await (await request.get('/dbd/codigos?hoy=2027-01-12&q=scooby')).text()).toContain('caducó el 11 ene');
});
