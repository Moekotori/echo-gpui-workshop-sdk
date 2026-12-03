import { LABELS, lookupKinds, reportScopes } from './inventory.mjs';
import { ResultStore, readAt, writeAt } from './store.mjs';

const REFERENCE_BYTES = 4;
const READ_SIZE = 24;

export class LibraryScan {
    static async create(root) {
        const store = await ResultStore.create(root);
        try {
            const scopes = Object.keys(LABELS);
            const files = await Promise.allSettled(scopes.map(scope => store.open(scope)));
            const failure = files.find(file => file.status === 'rejected');
            if (failure) throw failure.reason;
            return new LibraryScan(store, Object.fromEntries(scopes.map((scope, index) => [scope, {
                file: files[index].value, indexed: 0, count: 0, eligible: 0,
            }])));
        } catch (error) {
            await store.close();
            throw error;
        }
    }

    constructor(store, scopes) {
        this.store = store;
        this.scopes = scopes;
        this.scanned = 0;
        this.stored = 0;
        this.after = null;
        this.complete = false;
    }

    async append({ tracks, next }) {
        const entries = {};
        const gaps = [];
        for (const track of tracks) {
            const scopes = reportScopes(track);
            if (!scopes.length) continue;
            const position = this.stored + gaps.length;
            gaps.push(track);
            for (const scope of scopes) {
                (entries[scope] ??= []).push({ position, eligible: lookupKinds(track, scope).length > 0 });
            }
        }
        await this.store.put(this.stored, gaps);
        const scopes = Object.entries(entries);
        const writes = await Promise.allSettled(scopes.map(([scope, members]) => {
            const data = Buffer.allocUnsafe(members.length * REFERENCE_BYTES);
            members.forEach((member, index) => data.writeUInt32LE(member.position, index * REFERENCE_BYTES));
            const { file, indexed } = this.scopes[scope];
            return writeAt(file, data, indexed * REFERENCE_BYTES);
        }));
        const failure = writes.find(write => write.status === 'rejected');
        if (failure) throw failure.reason;
        for (const [scope, members] of scopes) {
            this.scopes[scope].indexed += members.length;
            this.scopes[scope].count += members.length;
            this.scopes[scope].eligible += members.filter(member => member.eligible).length;
        }
        this.scanned += tracks.length;
        this.stored += gaps.length;
        this.after = next;
        this.complete = next === null;
    }

    async page(scope, start, limit, { eligible = false, cancelled = () => false } = {}) {
        const { file, indexed } = this.scopes[scope];
        const rows = [];
        for (let offset = start; offset < indexed && !cancelled();) {
            const length = Math.min(READ_SIZE, indexed - offset, Math.max(8, limit + 1 - rows.length));
            const references = await readAt(file, length * REFERENCE_BYTES, offset * REFERENCE_BYTES);
            const positions = Array.from({ length }, (_, index) => references.readUInt32LE(index * REFERENCE_BYTES));
            const tracks = await this.store.positions(positions);
            for (const [index, track] of tracks.entries()) {
                const row = { position: positions[index], track, after: offset + index + 1 };
                if (!reportScopes(row.track).includes(scope) || (eligible && !lookupKinds(row.track, scope).length)) continue;
                if (rows.length === limit) return { rows, next: row.after - 1 };
                rows.push(row);
            }
            offset += length;
        }
        return { rows, next: null };
    }

    // A confirmed fill can only remove memberships. Scan order and page anchors remain valid.
    async update(position, previous, track) {
        await this.store.put(position, [track]);
        const remaining = reportScopes(track);
        for (const scope of reportScopes(previous)) {
            const stat = this.scopes[scope];
            if (!remaining.includes(scope)) stat.count--;
            if (lookupKinds(previous, scope).length && !lookupKinds(track, scope).length) stat.eligible--;
        }
    }

    close() {
        return this.store.close();
    }
}
