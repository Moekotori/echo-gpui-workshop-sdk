import { rmSync } from 'node:fs';
import { mkdir, mkdtemp, open, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const ENTRY_BYTES = 12;
const CACHE_PREFIX = 'echo-metadata-enrichment-';
const directories = new Set();

process.once('exit', () => {
    for (const directory of directories) {
        try { rmSync(directory, { recursive: true, force: true }); }
        catch { /* The next activation can remove caches left by a stopped runner. */ }
    }
});

export async function prepareResultRoot(dataRoot) {
    const root = dataRoot ? join(dataRoot, 'metadata-enrichment-cache') : tmpdir();
    await mkdir(root, { recursive: true });
    for (const entry of await readdir(root, { withFileTypes: true })) {
        if (!entry.isDirectory() || !entry.name.startsWith(CACHE_PREFIX)) continue;
        const owner = /^(\d+)-[a-zA-Z0-9]+$/.exec(entry.name.slice(CACHE_PREFIX.length));
        if (!owner || Number(owner[1]) <= 0) continue;
        try { process.kill(Number(owner[1]), 0); }
        catch (error) {
            if (error.code === 'ESRCH') await rm(join(root, entry.name), { recursive: true, force: true });
        }
    }
    return root;
}

export async function writeAt(file, data, position) {
    let written = 0;
    while (written < data.length) {
        const { bytesWritten } = await file.write(data, written, data.length - written, position + written);
        if (!bytesWritten) throw new Error('无法保存本次扫描的临时结果。');
        written += bytesWritten;
    }
}

export async function readAt(file, size, position) {
    const data = Buffer.allocUnsafe(size);
    let read = 0;
    while (read < size) {
        const { bytesRead } = await file.read(data, read, size - read, position + read);
        if (!bytesRead) throw new Error('临时结果读取不完整。');
        read += bytesRead;
    }
    return data;
}

export class ResultStore {
    static async create(root) {
        const directory = await mkdtemp(join(root, `${CACHE_PREFIX}${process.pid}-`));
        directories.add(directory);
        const store = new ResultStore(directory);
        try {
            store.records = await store.open('records');
            store.index = await store.open('index');
            return store;
        } catch (error) {
            await store.close();
            throw error;
        }
    }

    constructor(directory) {
        this.directory = directory;
        this.files = [];
        this.end = 0;
    }

    async open(name) {
        const file = await open(join(this.directory, name), 'wx+');
        this.files.push(file);
        return file;
    }

    async put(position, items) {
        if (!items.length) return;
        const records = items.map(item => Buffer.from(JSON.stringify(item)));
        const entries = Buffer.allocUnsafe(items.length * ENTRY_BYTES);
        // Reserve the record range before writing so overlapping puts never share an offset.
        const start = this.end;
        let end = start;
        records.forEach((data, index) => {
            entries.writeBigUInt64LE(BigInt(end), index * ENTRY_BYTES);
            entries.writeUInt32LE(data.length, index * ENTRY_BYTES + 8);
            end += data.length;
        });
        this.end = end;
        await writeAt(this.records, Buffer.concat(records, end - start), start);
        await writeAt(this.index, entries, position * ENTRY_BYTES);
    }

    async range(start, count) {
        if (!count) return [];
        const entries = await readAt(this.index, count * ENTRY_BYTES, start * ENTRY_BYTES);
        const runs = [];
        for (let index = 0; index < count; index++) {
            const offset = index * ENTRY_BYTES;
            const length = entries.readUInt32LE(offset + 8);
            const position = Number(entries.readBigUInt64LE(offset));
            const previous = runs.at(-1);
            if (previous && previous.position + previous.size === position) {
                previous.lengths.push(length);
                previous.size += length;
            } else runs.push({ position, size: length, lengths: [length] });
        }
        const rows = await Promise.all(runs.map(async ({ position, size, lengths }) => {
            const data = await readAt(this.records, size, position);
            let offset = 0;
            return lengths.map(length => {
                const item = JSON.parse(data.toString('utf8', offset, offset + length));
                offset += length;
                return item;
            });
        }));
        return rows.flat();
    }

    async positions(positions) {
        const runs = [];
        for (const position of positions) {
            const run = runs.at(-1);
            if (run && run.start + run.count === position) run.count++;
            else runs.push({ start: position, count: 1 });
        }
        return (await Promise.all(runs.map(({ start, count }) => this.range(start, count)))).flat();
    }

    async close() {
        await Promise.allSettled(this.files.map(file => file.close()));
        await rm(this.directory, { recursive: true, force: true });
        directories.delete(this.directory);
    }
}
