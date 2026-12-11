/** @param {import('../starter/echo-workshop').WorkshopContext} ctx */
export async function activate({ actions, hostInvoke, playerBar }) {
    actions.registerPlayerBar('now-playing', {
        title: 'Show now playing',
        icon: 'star',
        layoutOnly: true,
    }, ({ track }) => ({
        notice: track ? [track.title, track.artist].filter(Boolean).join(' · ').slice(0, 160) : 'Nothing is playing.',
    }));

    playerBar.registerLayout('studio', {
        title: 'Studio',
        items: [
            { type: 'previous' },
            { type: 'playPause' },
            { type: 'next' },
            { type: 'track' },
            { type: 'seek' },
            { type: 'action', id: 'now-playing' },
            { type: 'lyrics' },
            { type: 'queue' },
            { type: 'volume' },
        ],
    });

    const { features } = await hostInvoke('host.describe');
    /** @type {import('../starter/echo-workshop').PlayerBarGroups} */
    const groups = {
        left: [{ type: 'track' }],
        center: [{ type: 'previous' }, { type: 'playPause' }, { type: 'next' }, { type: 'seek' }],
        right: [{ type: 'lyrics' }, { type: 'queue' }, { type: 'volume' }],
    };
    if (features.includes('playerBar.layout.multipleSpacers')) {
        playerBar.registerLayout('spaced', {
            title: 'Spaced Studio',
            items: [...groups.left, { type: 'spacer' }, ...groups.center, { type: 'spacer' }, ...groups.right],
        });
    }
    if (features.includes('playerBar.layout.groups')) {
        playerBar.registerLayout('centered', { title: 'Centered Studio', groups });
    }
}
