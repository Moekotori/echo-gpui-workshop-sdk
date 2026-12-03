import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { applyProfile, validateProfile } from './profile.mjs';
import { launch, probe } from './session.mjs';

async function loadProfile(file) {
    return validateProfile(JSON.parse(await readFile(file, 'utf8')));
}

async function main(args) {
    const [command, target, ...flags] = args;
    if (!target) throw new TypeError('Usage: node mods/sdk.mjs check PROFILE | probe ECHO | inspect ECHO | run ECHO PROFILE');
    if (command === 'check' && !flags.length) {
        const profile = await loadProfile(target);
        console.log(JSON.stringify({ id: profile.id, views: profile.patches.map(patch => patch.view), settings: Object.keys(profile.settings) }, null, 2));
        return;
    }
    if (command === 'probe' && !flags.length) {
        console.log(JSON.stringify(await probe(target), null, 2));
        return;
    }
    if (!['inspect', 'run'].includes(command)) throw new TypeError('Expected check, probe, inspect or run.');
    const file = command === 'run' ? flags.shift() : undefined;
    if (command === 'run' && !file) throw new TypeError('Set the mod profile path.');
    const options = new Set();
    let database;
    while (flags.length) {
        const option = flags.shift();
        if (options.has(option)) throw new TypeError(`Duplicate option ${option}.`);
        options.add(option);
        if (option === '--db' && flags[0] && !flags[0].startsWith('--')) database = flags.shift();
        else if (option !== '--restore-settings' || command !== 'run') throw new TypeError(`Unknown option ${option}.`);
    }
    const profile = file ? await loadProfile(file) : null;
    const session = await launch({ executable: target, env: database ? { ...process.env, ECHO_GPUI_DB: database } : process.env });
    const controller = new AbortController();
    const signals = ['SIGINT', 'SIGTERM'];
    const stop = () => controller.abort();
    for (const signal of signals) process.once(signal, stop);
    session.closed.then(stop);
    try {
        if (!profile) {
            console.log(JSON.stringify({ host: session.host, views: await session.views(), settings: Object.keys(await session.settings()) }, null, 2));
            return;
        }
        const mod = await applyProfile(session, profile);
        console.log(JSON.stringify({ id: profile.id, pid: session.pid, views: mod.views }));
        try {
            if (Object.keys(profile.actions).length) {
                while (!controller.signal.aborted) {
                    for (const event of await session.events()) {
                        await mod.dispatch(event).catch(error => console.error(error.message));
                    }
                    await delay(120, undefined, { signal: controller.signal });
                }
            } else if (!controller.signal.aborted) {
                await once(controller.signal, 'abort');
            }
        } catch (error) {
            if (!controller.signal.aborted) throw error;
        } finally {
            await mod.close({ restoreSettings: options.has('--restore-settings') }).catch(error => console.error(error.message));
        }
    } finally {
        for (const signal of signals) process.removeListener(signal, stop);
        session.close();
    }
}

await main(process.argv.slice(2)).catch(error => {
    console.error(error.message);
    process.exitCode = 1;
});
