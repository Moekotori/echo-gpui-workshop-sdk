// A route is an ordinary native page. It can also be used without the application shell.
export function registerApplication(pages, { title, start, routes, player = true, intro = [], decorate }) {
    if (!Object.hasOwn(routes, start)) throw Error('Unknown start page');
    const links = Object.entries(routes).map(([page, route]) =>
        ({ type: 'pageLink', page, label: route.title, icon: route.icon }));
    pages.register('launch', { title }, () => ({
        title, layout: { body: { type: 'column', style: { gap: 18 }, children: [
            ...intro, { type: 'row', children: [{ type: 'appMount', page: start, player }] },
        ] } },
    }));
    for (const [id, route] of Object.entries(routes)) {
        const action = pages.registerAction(id, async request => {
            const input = request.data;
            const data = input && typeof input.input === 'object' && input.input !== null
                ? { ...input.input, x: input.x, y: input.y } : input;
            let notice;
            try {
                notice = await route.run({ ...request, data });
            } catch (error) {
                if (request.signal.aborted) return;
                notice = error.message;
            }
            if (!request.signal.aborted) return render(request, notice);
        });
        async function render({ signal }, notice) {
            const page = await route.render({ action, signal });
            page.title ??= route.title;
            if (decorate) await decorate({ page, action, signal, id, links, notice });
            return page;
        }
        pages.register(id, { title: title + '   /   ' + route.title, sidebar: false }, render);
    }
}
