import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { mkdir, readFile, readdir, rename, stat, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const digestToken = token => createHash('sha256').update(token).digest('hex');
const roles = ['read', 'control', 'owner', 'provider'];
const grantId = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const appId = /^[A-Za-z0-9._-]{1,80}$/;
const maxGrants = 128;

function validate(grant) {
    if (!grantId.test(grant?.id ?? '') || typeof grant.appId !== 'string' || !appId.test(grant.appId) || !roles.includes(grant.access)
        || !/^[a-f0-9]{64}$/.test(grant.tokenHash)
        || ![null, 1, 2].includes(grant.zone)
        || (grant.access === 'provider' && grant.zone !== null)
        || (grant.expiresAt !== null && !Number.isFinite(Date.parse(grant.expiresAt)))) {
        throw new TypeError('Invalid SDK grant record.');
    }
    return grant;
}

async function load(directory, { skipInvalid = false } = {}) {
    const files = await readdir(directory, { withFileTypes: true });
    const records = files.filter(file => file.isFile() && file.name.endsWith('.json') && grantId.test(file.name.slice(0, -5)));
    const grants = await Promise.all(records.map(async file => {
        try {
            const path = join(directory, file.name);
            if ((await stat(path)).size > 4096) throw new RangeError('SDK grant record is too large.');
            const grant = validate(JSON.parse(await readFile(path, 'utf8')));
            if (file.name !== `${grant.id}.json`) throw new TypeError('SDK grant filename does not match its ID.');
            return grant;
        } catch (error) {
            if (error.code === 'ENOENT' || skipInvalid) return null;
            throw error;
        }
    }));
    return grants.filter(Boolean);
}

export async function issueGrant(directory, { appId: application, access, zone = null, hours } = {}) {
    if (access === 'provider' && zone !== null) throw new TypeError('Provider registrations are shared across playback zones.');
    if (hours !== undefined && (!Number.isInteger(hours) || hours < 1 || hours > 8760)) {
        throw new RangeError('Expiration must be between 1 and 8760 hours.');
    }
    const token = randomBytes(32).toString('base64url');
    const expiresAt = hours === undefined ? null : new Date(Date.now() + hours * 3600000).toISOString();
    const grant = validate({ id: randomUUID(), appId: application, access, zone, expiresAt, tokenHash: digestToken(token) });
    await mkdir(directory, { recursive: true, mode: 0o700 });
    if ((await load(directory)).length >= maxGrants) throw new RangeError('Revoke an existing SDK grant first.');
    const temporary = join(directory, `${grant.id}.tmp`);
    await writeFile(temporary, JSON.stringify(grant) + '\n', { flag: 'wx', mode: 0o600 });
    try {
        await rename(temporary, join(directory, `${grant.id}.json`));
    } catch (error) {
        await unlink(temporary).catch(() => {});
        throw error;
    }
    const { tokenHash, ...publicFields } = grant;
    return { ...publicFields, token };
}

export async function listGrants(directory) {
    return (await load(directory)).map(({ tokenHash, ...grant }) => grant);
}

export function revokeGrant(directory, id) {
    if (!grantId.test(id)) throw new TypeError('Expected an SDK grant ID.');
    return unlink(join(directory, `${id}.json`));
}

export function createGrantSource(directory) {
    let stamp;
    let entries = new Map();
    return {
        async refresh() {
            try {
                const info = await stat(directory, { bigint: true });
                const nextStamp = `${info.ino}:${info.mtimeNs}:${info.ctimeNs}`;
                if (nextStamp === stamp) return;
                entries = new Map((await load(directory, { skipInvalid: true })).map(grant => [grant.tokenHash, grant]));
                stamp = nextStamp;
            } catch (error) {
                entries = new Map();
                stamp = undefined;
                throw error;
            }
        },
        lookup(hash) {
            const grant = entries.get(hash);
            return grant && (grant.expiresAt === null || Date.parse(grant.expiresAt) > Date.now()) ? grant : undefined;
        },
    };
}

async function main(args) {
    const [command, directory, input, access, ...flags] = args;
    if (command === 'list' && args.length === 2) return listGrants(directory);
    if (command === 'revoke' && args.length === 3) return revokeGrant(directory, input).then(() => ({ revoked: input }));
    if (command === 'issue' && directory && input && access && flags.length % 2 === 0) {
        let hours;
        let zone = null;
        for (let i = 0; i < flags.length; i += 2) {
            if (flags[i] === '--hours' && hours === undefined) hours = Number(flags[i + 1]);
            else if (flags[i] === '--zone' && zone === null) zone = Number(flags[i + 1]);
            else throw new TypeError('Use --hours and --zone at most once.');
        }
        return issueGrant(directory, { appId: input, access, zone, hours });
    }
    throw new TypeError('Usage: grants.mjs issue DIR APP ACCESS [--hours N] [--zone 1|2] | list DIR | revoke DIR ID');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    main(process.argv.slice(2)).then(result => console.log(JSON.stringify(result))).catch(error => {
        console.error(error.message);
        process.exitCode = 1;
    });
}
