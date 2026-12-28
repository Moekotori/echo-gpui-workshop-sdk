export function activate({ podcasts, network }) {
    podcasts.registerDirectory('shows', { title: 'Apple Podcasts' }, async ({ query, limit, signal }) => {
        const url = new URL('https://itunes.apple.com/search');
        url.search = new URLSearchParams({ term: query, media: 'podcast', entity: 'podcast',
            country: /[一-鿿]/u.test(query) ? 'cn' : 'us', limit: String(limit) });
        const { status, body } = await network.request(url.href);
        signal.throwIfAborted();
        if (status !== 200) throw new Error('Podcast directory HTTP ' + status);
        return JSON.parse(body).results
            .filter(show => show.feedUrl && show.collectionName)
            .map(show => ({ title: show.collectionName, author: show.artistName ?? '', feedUrl: show.feedUrl }));
    });
}
