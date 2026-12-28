// Only the sign-in hint is ordinary storage. The manifest routes the API record
// to the system credential store, and web cookies never enter the page.
const marker = 'osu.signed-in', apiKey = 'osu-api-session', apiDisabled = 'osu.api-logged-out';
const delays = [2000, 10000, 45000];

export function createSessions(storage, invoke, state, changed) {
    const web = { version: 0 }, api = { version: 0 };
    let active = false, disposed = false;
    let official = state.source === 'official';
    if (official) state.source = 'sayobot';
    state.login = { connected: false };
    state.api = { connected: false };
    let markerWrite = Promise.resolve(), apiWrite = Promise.resolve();
    function mark(value) {
        const result = markerWrite.then(() => storage.set(marker, value));
        markerWrite = result.catch(() => {});
        return result;
    }
    function persistApi(value) {
        const result = apiWrite.then(async () => {
            if (value) {
                await storage.set(apiKey, value);
                await storage.remove(apiDisabled);
            } else {
                // A failed credential removal must not sign the user back in after restart.
                await storage.set(apiDisabled, true);
                await storage.remove(apiKey);
            }
        });
        apiWrite = result.catch(() => {});
        return result;
    }

    function reset(slot) {
        ready(slot);
        slot.pending = false;
        return ++slot.version;
    }
    function valid(slot, version) {
        return !disposed && slot.version === version;
    }
    function retry(slot, action) {
        slot.retry = action;
        if (!active || slot.timer || slot.attempts >= delays.length) return;
        slot.timer = setTimeout(() => {
            slot.timer = undefined;
            if (active) void action();
        }, delays[slot.attempts++]);
        slot.timer.unref?.();
    }
    function ready(slot) {
        slot.retry = null;
        slot.attempts = 0;
        clearTimeout(slot.timer);
        slot.timer = undefined;
    }
    function disconnect() {
        state.login = { connected: false };
        state.friends = null;
        if (state.data) {
            state.data.connected = false;
            if (!state.api.connected) state.data.isOwnProfile = false;
        }
        if (state.source === 'official') state.source = 'sayobot';
    }
    async function signOut(expired = false) {
        const version = reset(web);
        disconnect();
        // Record an explicit logout even if the OS keychain is temporarily unavailable.
        const warning = '已退出网页登录，暂时无法清除全部登录信息，将重试';
        async function remove() {
            if (!valid(web, version)) return;
            const results = await Promise.allSettled([mark(false), invoke('webLogout')]);
            if (!valid(web, version)) return;
            if (results.some(result => result.status === 'rejected')) {
                state.notice = warning;
                retry(web, remove);
            } else {
                ready(web);
                if (state.notice === warning || expired) state.notice = expired ? '网页登录已过期，请重新登录' : '';
            }
            if (active) changed();
        }
        await remove();
    }
    async function confirm(version, automatic) {
        let next;
        try { next = await invoke('loginState'); }
        catch (error) {
            if (!valid(web, version)) return;
            if (['osu-session-expired', 'web-http-401'].includes(error.message) && !state.login.loginOpen) {
                await signOut(true);
                return;
            }
            throw error;
        }
        if (!valid(web, version)) return;
        if (!next.connected) {
            if (next.credentialsError) throw new Error('web-credentials-unavailable');
            if (next.loginOpen || (!automatic && !state.login.connected)) {
                state.login = { ...state.login, loginOpen: next.loginOpen };
                state.notice = '尚未登录 osu!，完成网页登录后再确认';
            } else await signOut(true);
            return;
        }
        state.login = next;
        if (official) state.source = 'official';
        await mark(true);
        if (!valid(web, version)) return;
        if (next.credentialsError) throw new Error('web-credentials-unavailable');
        ready(web);
        return true;
    }
    async function restoreWeb() {
        if (web.pending || disposed) return;
        web.pending = true;
        const version = web.version;
        try {
            const hint = await storage.get(marker);
            if (!valid(web, version)) return;
            if (hint === false && !state.login.connected && !state.login.loginOpen) {
                ready(web);
                return;
            }
            const local = await invoke('sessionState', { checkSaved: true });
            if (!valid(web, version)) return;
            if (local.credentialsError) throw new Error('web-credentials-unavailable');
            if (local.loginOpen || (!hint && !local.hasSession && !state.login.connected)) {
                state.login = { ...state.login, loginOpen: local.loginOpen, restoring: false, retry: false };
                ready(web);
                return;
            }
            state.login = { ...state.login, restoring: true };
            await confirm(version, true);
        } catch {
            if (!valid(web, version)) return;
            state.login = { ...state.login, restoring: false, retry: true };
            retry(web, restoreWeb);
        } finally {
            if (valid(web, version)) {
                web.pending = false;
                if (active) changed();
            }
        }
    }
    async function restoreApi() {
        if (api.pending || disposed) return;
        api.pending = true;
        const version = api.version;
        try {
            let status = await invoke('apiState');
            if (!valid(api, version)) return;
            if (!status.connected) {
                if (await storage.get(apiDisabled)) {
                    if (valid(api, version)) ready(api);
                    return;
                }
                if (!valid(api, version)) return;
                const saved = await storage.get(apiKey);
                if (!valid(api, version)) return;
                if (saved) status = await invoke('apiRestore', JSON.parse(saved));
            }
            if (!valid(api, version)) return;
            state.api = status;
            ready(api);
        } catch {
            if (!valid(api, version)) return;
            state.api = { ...state.api, retry: true };
            retry(api, restoreApi);
        } finally {
            if (valid(api, version)) {
                api.pending = false;
                if (active) changed();
            }
        }
    }
    web.attempts = api.attempts = 0;
    web.retry = restoreWeb;
    api.retry = restoreApi;
    function pause() {
        active = false;
        for (const slot of [web, api]) {
            clearTimeout(slot.timer);
            slot.timer = undefined;
            slot.attempts = 0;
        }
    }
    return {
        get webVersion() { return web.version; },
        resume() {
            if (disposed || active) return;
            active = true;
            void web.retry?.();
            void api.retry?.();
        },
        pause,
        setSource(source) { official = source === 'official'; state.source = source; },
        async openLogin() {
            const version = reset(web);
            try {
                const opened = await invoke('login');
                if (valid(web, version)) state.login = { ...state.login, ...opened, restoring: false, retry: false };
            } catch (error) {
                if (valid(web, version)) retry(web, restoreWeb);
                throw error;
            }
        },
        async identify() {
            const version = reset(web);
            try { return await confirm(version, false); }
            catch {
                if (!valid(web, version)) return;
                state.login = { ...state.login, restoring: false, retry: true };
                retry(web, restoreWeb);
                return state.login.connected;
            }
        },
        signOut,
        async connectApi(user, key) {
            const version = reset(api);
            if (storage.isSecure && !await storage.isSecure(apiKey)) throw new Error('系统凭据存储不可用');
            if (!valid(api, version)) return;
            const connected = await invoke('apiLogin', { user, key });
            if (!valid(api, version)) return;
            try {
                await persistApi(JSON.stringify({ key, user: connected.userId, username: connected.username }));
            } catch {
                if (valid(api, version)) await invoke('apiLogout');
                throw new Error('无法安全保存 API 登录信息，请稍后重试');
            }
            if (valid(api, version)) state.api = connected;
            return valid(api, version);
        },
        async disconnectApi() {
            const version = reset(api);
            state.api = { connected: false };
            const warning = '暂时无法清除 API 登录信息，请稍后重试';
            const remove = async () => {
                if (!valid(api, version)) return;
                try {
                    await Promise.all([invoke('apiLogout'), persistApi(null)]);
                    if (valid(api, version)) {
                        ready(api);
                        if (state.notice === warning) state.notice = '';
                    }
                } catch {
                    if (!valid(api, version)) return;
                    state.notice = warning;
                    retry(api, remove);
                }
            };
            await remove();
        },
        dispose() { disposed = true; pause(); reset(web); reset(api); },
    };
}
