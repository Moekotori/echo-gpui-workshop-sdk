// ECHO's per-launch Shinawase v1 frame codec. The launcher is the local controller.
import { createCipheriv, createDecipheriv, createHash } from 'node:crypto';

const MAX_FRAME = 4 * 1024 * 1024;
const TAG_SIZE = 16;
const AAD = Buffer.from('shinawase/1');

export function createCipher(secret, direction) {
    const key = createHash('sha256').update(secret).update(direction).digest();
    let next = 0n;
    function nonce() {
        const bytes = Buffer.alloc(12);
        bytes.writeBigUInt64BE(next++, 4);
        return bytes;
    }
    return {
        seal(bytes) {
            const cipher = createCipheriv('aes-256-gcm', key, nonce()).setAAD(AAD);
            return Buffer.concat([cipher.update(bytes), cipher.final(), cipher.getAuthTag()]);
        },
        open(bytes) {
            const tag = bytes.subarray(bytes.length - TAG_SIZE);
            const content = bytes.subarray(0, bytes.length - TAG_SIZE);
            const decipher = createDecipheriv('aes-256-gcm', key, nonce()).setAAD(AAD).setAuthTag(tag);
            return Buffer.concat([decipher.update(content), decipher.final()]);
        },
    };
}

export function createWire(socket, secret, from = 'loader') {
    const send = createCipher(secret, from);
    const receive = createCipher(secret, from === 'loader' ? 'host' : 'loader');
    const chunks = socket[Symbol.asyncIterator]();
    let remainder = Buffer.alloc(0);

    async function readExactly(size) {
        const bytes = Buffer.allocUnsafe(size);
        let offset = 0;
        while (offset < size) {
            if (!remainder.length) {
                const chunk = await chunks.next();
                if (chunk.done) throw new Error('ECHO closed the mod session.');
                remainder = chunk.value;
            }
            const count = Math.min(size - offset, remainder.length);
            remainder.copy(bytes, offset, 0, count);
            remainder = remainder.subarray(count);
            offset += count;
        }
        return bytes;
    }

    return {
        send(value) {
            const bytes = Buffer.from(JSON.stringify(value));
            if (bytes.length > MAX_FRAME - TAG_SIZE) throw new RangeError('ECHO mod frame exceeds 4 MiB.');
            const encrypted = send.seal(bytes);
            const header = Buffer.allocUnsafe(4);
            header.writeUInt32BE(encrypted.length);
            return new Promise((resolve, reject) => {
                socket.write(Buffer.concat([header, encrypted]), error => error ? reject(error) : resolve());
            });
        },
        async receive() {
            const size = (await readExactly(4)).readUInt32BE();
            if (size < TAG_SIZE || size > MAX_FRAME) throw new Error('Invalid ECHO mod frame size.');
            return JSON.parse(receive.open(await readExactly(size)));
        },
    };
}
