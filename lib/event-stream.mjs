const eventLimit = 1024 * 1024;

/** Read the JSON payloads carried by the data fields of an ECHO event stream. */
export async function* readEvents(stream) {
    let pending = '';
    let data = [];
    let eventSize = 0;
    for await (const chunk of stream) {
        pending += chunk;
        let start = 0;
        let end;
        while ((end = pending.indexOf('\n', start)) !== -1) {
            const line = pending.slice(start, end).replace(/\r$/, '');
            start = end + 1;
            if (line === '') {
                if (data.length) yield JSON.parse(data.join('\n'));
                data = [];
                eventSize = 0;
            } else if (line.startsWith('data:')) {
                eventSize += Buffer.byteLength(line);
                if (eventSize > eventLimit) throw new RangeError('ECHO event exceeds 1 MiB.');
                data.push(line.slice(5).replace(/^ /, ''));
            }
        }
        pending = pending.slice(start);
        if (Buffer.byteLength(pending) > eventLimit) throw new RangeError('ECHO event line exceeds 1 MiB.');
    }
}
