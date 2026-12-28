import { createHash } from 'node:crypto';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { upgradeBackground, upgradeTrusted } from './extend.mjs';
import { tournamentArchive } from './tournament-build.mjs';

const [manifestPath, output] = process.argv.slice(2);
if (!manifestPath || !output) {
    throw new Error('Usage: node adapt.mjs <original echo.workshop.json> <output directory>');
}
const item = JSON.parse(await readFile(manifestPath, 'utf8'));
if (item.id !== 'echo.osu' || item.compatibility?.pluginApiVersion !== 2 || item.content?.entry !== 'community.echo') {
    throw new Error('Expected an original osu! Workshop API 2 package');
}
const archivePath = join(dirname(manifestPath), item.content.entry);
const original = await readFile(archivePath);
const archiveRecord = item.files.find(file => file.path === item.content.entry);
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
if (archiveRecord?.size !== original.length || archiveRecord.sha256 !== sha256(original)) {
    throw new Error('The original osu! package does not match its manifest');
}
const bundle = JSON.parse(original);
if (!bundle.manifest.credentials?.keys?.includes('osu-api-session')) {
    throw new Error('The osu! package must declare secure API session storage');
}
if (bundle.manifest.id !== item.id || bundle.manifest.version !== item.version
    || !bundle.manifest.contributes.panels.some(panel => panel.id === 'mania-preview')) {
    throw new Error('Use osu! 1.8.0 or an API 2 package with the mania preview panel');
}
const page = 'gpui-page.mjs';
const released = item.version === '1.11.0';
if (!released && !['1.8.0', '1.8.1'].includes(item.version)) throw new Error('Use osu! 1.8.0, 1.8.1 or the GPUI 1.11.0 package');
const read = async name => (await readFile(new URL('./' + name, import.meta.url), 'utf8')).replaceAll('\r\n', '\n');
const tournaments = await tournamentArchive();
async function bundleModule(name) {
    let source = await read(name);
    if (name === 'tournaments.mjs') {
        const { notice, ...catalog } = tournaments;
        source = 'const rhythmArchive = ' + JSON.stringify(catalog) + ';\n' + source;
    }
    for (const [, dependency] of source.matchAll(/from '\.\/([\w-]+\.mjs)'/gu)) {
        const nested = Buffer.from(await bundleModule(dependency));
        source = source.replace("'./" + dependency + "'", JSON.stringify('data:text/javascript;base64,' + nested.toString('base64')));
    }
    return source;
}
let source = await bundleModule('page.mjs');
const trusted = bundle.files.find(f => f.path === bundle.manifest.trustedEntry);
const background = bundle.files.find(f => f.path === bundle.manifest.entry);
const service = await bundleModule('service.mjs');
if (released) {
    // Rebuild from the shipped package without wrapping the native entry a second time.
    if (archiveRecord.sha256 !== 'f319269b659ba8a77d3d8c16e7d19a6a64d18e2886013f9ddf15b5c5fab23a0c')
        throw new Error('Only the verified Steam release of 1.11.0 is supported');
    const previous = bundle.files.find(f => f.path === page).content;
    const rotation = previous.indexOf('\nfunction createBundledRotation(echo) {');
    const boundary = trusted.content.indexOf('// Bundled into the original trusted module');
    if (boundary < 0 || rotation < 0) throw new Error('Unsupported native plugin entries');
    trusted.content = trusted.content.slice(0, boundary) + service + '\n';
    source += previous.slice(rotation);
} else {
    trusted.content = upgradeTrusted(trusted.content.replaceAll('\r\n', '\n'), service);
    const entry = upgradeBackground(background.content.replaceAll('\r\n', '\n'));
    const begin = entry.indexOf('  // workshop/osu/authoring/presencePreferences.mjs');
    const commands = entry.indexOf('  // workshop/osu/authoring/runtime.mjs');
    const end = entry.indexOf('  var rotation = createPresenceRotation(echo);');
    if (begin < 0 || commands < begin || end < commands) throw new Error('Unsupported osu! background entry');
    // One lifetime owner: the native entry is activated with the plugin, even when its page is closed.
    background.content = '"use strict";\n' + entry.slice(commands, end);
    source += '\nfunction createBundledRotation(echo) {\n' + entry.slice(begin, commands)
        + '\nreturn createPresenceRotation(echo);\n}\n';
}
const resolveHook = '  if (method === "sources:resolve") return audioPlayer.resolve(input, options?.signal);';
if (trusted.content.split(resolveHook).length !== 2) throw new Error('Unsupported audio provider');
trusted.content = trusted.content.replace(resolveHook, resolveHook +
    '\n  if (method === "osu:prefetch") { audioPlayer.prefetch(input); return null; }');
bundle.manifest.version = item.version = '1.12.0';
for (const panel of bundle.manifest.contributes.panels) panel.hideHeader = true;
bundle.manifest.permissions = [...new Set([...bundle.manifest.permissions,
    'library:read', 'library:control', 'library:path', 'queue:read', 'sources:provide', 'sources:direct', 'sources:relay'])];
bundle.manifest.contributes.sourceProviders = [{ id: 'osu-audio', title: 'osu!' }];
item.networkHosts = [...new Set([...item.networkHosts, 'api.sayobot.cn'])];
bundle.manifest.gpuiPageEntry = page;
bundle.files = bundle.files.filter(file => file.path !== page && file.path !== 'TOURNAMENTS.txt');
bundle.files.push({ path: page, content: source });
bundle.files.push({ path: 'TOURNAMENTS.txt', content: tournaments.notice });
const bytes = Buffer.from(JSON.stringify(bundle, null, 2) + '\n');
Object.assign(archiveRecord, { size: bytes.length, sha256: sha256(bytes) });
const destination = resolve(output);
if (destination === resolve(dirname(manifestPath))) throw new Error('Select a separate output directory');
await mkdir(destination, { recursive: true });
await writeFile(join(destination, item.content.entry), bytes);
await writeFile(join(destination, 'echo.workshop.json'), JSON.stringify(item, null, 2) + '\n');
console.log(join(destination, 'echo.workshop.json'));
