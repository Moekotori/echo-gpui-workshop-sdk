// No host, network, credentials or desktop profile needed.
import { strict as assert } from 'node:assert';
import { activate } from './plugin.mjs';
import { previewScenes } from '../lib/preview-scene.mjs';

const pages = new Map(), actions = new Map(), storage = new Map(), pushes = [];
const video = { sourceId: 'one', currentTime: 12, seekRevision: 0, paused: false, seeking: false };
let notify;
await activate({
    pages: {
        register(id, options, open) { pages.set(id, {options, open}); },
        registerAction(id, run) {
            const method = 'page.action.' + id;
            actions.set(method, run);
            return method;
        },
    },
    storage: {
        get: async key => storage.get(key) ?? null,
        set: async (key, value) => { storage.set(key, value); },
    },
    mv: {
        getPlayback: async () => ({...video}),
        onPlayback(listener) { notify = listener; return () => { notify = null; }; },
        setOverlayData: async update => { pushes.push(update); return true; },
    },
});
const comments = pages.get('comments'), tools = pages.get('comment-tools');
assert.equal(comments.options.presentation, 'mv-overlay');
assert.equal(tools.options.presentation, 'mv-controls');
const page = await comments.open({mvPlayback:video});
assert.equal(page.overlay.mode, 'transparent');
assert.equal(page.overlay.sourceId, video.sourceId);
const [scene] = await previewScenes(page, 6, 1280);
assert.ok(scene.peakRecords > 0);
const send = type => notify({type, playback:{...video}});
await send('sourceChanged');
assert.equal(pushes.at(-1).requestAt, 20);
video.currentTime = 20;
await send('overlayDataNeeded');
assert.equal(pushes.at(-1).requestAt, 28);
video.paused = true;
await send('pause');
assert.equal(pushes.length, 2);
video.seekRevision++;
video.currentTime = 43.25;
await send('seeked');
assert.equal(pushes.at(-1).seekRevision, 1);
assert.equal(pushes.at(-1).requestAt, 51.25);
const form = await tools.open({mvPlayback:video});
const fields = Object.fromEntries(form.fields.map(f => [f.id, f.value]));
assert.equal(fields.handles, 'false');
fields.handles = 'true';
fields.opacity = '45';
await actions.get(form.fields[0].control.commit.method)({fields});
assert.equal(pushes.at(-1).data.style.opacity, 45);
assert.equal(pushes.at(-1).data.handles, true);
assert.ok(!Object.hasOwn(storage.get('comment-style'), 'handles'));
const withHints = await comments.open({mvPlayback:{...video, currentTime:12}});
const [hints] = await previewScenes(withHints, 2, 1280);
assert.ok(hints.peakRecords > scene.peakRecords);
assert.equal(hints.peakHits, scene.peakHits);
await actions.get(form.fields[0].control.commit.method)({fields, data:'reset'});
assert.equal(pushes.at(-1).data.handles, false);
assert.equal(pushes.at(-1).data.style.opacity, 96);
video.sourceId = 'two';
video.currentTime = 0;
await send('sourceChanged');
assert.equal(pushes.at(-1).sourceId, 'two');
console.log('MV overlay offline check passed', {frames:scene.frames, pushes:pushes.length, settings:form.fields.length});
