export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type Awaitable<T> = T | Promise<T>;
type Descriptor = { title: string };

export interface WorkshopRequest {
    method: string;
    input: Json;
    signal: AbortSignal;
}

export interface WorkshopAction {
    label: string;
    method: string;
    input?: Json;
}

/** A row menu item, available with pages.rowContextMenu. */
export type WorkshopRowMenuItem =
    | (WorkshopAction & { kind: 'action'; icon?: WorkshopGlyph })
    | { kind: 'copyText'; label: string; text: string };

export interface WorkshopFieldCommit {
    method: string;
    input?: Json;
}

export type WorkshopFieldControl =
    | { kind: 'toggle'; commit?: WorkshopFieldCommit }
    | { kind: 'range'; min: number; max: number; step: number; unit?: string; commit?: WorkshopFieldCommit;
        /** A native two-pixel track with a hover/drag thumb. Requires pages.rangeRail. */
        rail?: { fill: string; track: string; playbackSequence?: number };
        /** Override the keyboard step and optionally restrict navigation to arrow keys. Requires pages.rangeKeyboardStep. */
        keyboardStep?: number; keyboardArrows?: 'horizontal' | 'all' }
    /** With pages.choiceCommit, selecting a different option submits the current form. */
    | { kind: 'choice'; options: { label: string; value: string }[]; commit?: WorkshopFieldCommit };

export interface WorkshopField {
    id: string;
    label: string;
    placeholder?: string;
    value?: string;
    secret?: boolean;
    advanced?: boolean;
    control?: WorkshopFieldControl;
    /** Run an action when Enter submits a text field. */
    submit?: WorkshopFieldCommit;
    /** With pages.liveFields, also run `submit` shortly after committed text stops changing. The field keeps its focus during refreshes. */
    live?: boolean;
    /** With pages.searchField, style the page's one non-secret live search field and show a clear button. Find and Escape work in the main window's plugin page. */
    search?: boolean;
}

export interface WorkshopBoxStyle {
    gap?: number;
    padding?: number;
    paddingX?: number;
    paddingY?: number;
    minHeight?: number;
    grow?: boolean;
    surface?: boolean;
    radius?: number;
    width?: number;
    background?: string;
    tint?: string;
    nowrap?: boolean;
    border?: boolean;
    borderBottom?: boolean;
    align?: 'start' | 'center' | 'end' | 'stretch';
    justify?: 'start' | 'center' | 'end' | 'spaceBetween';
    /** 0–100; dims the box and its contents. */
    opacity?: number;
    /** Pulse gently as a loading placeholder. */
    skeleton?: boolean;
    /** Wash from the page accent at the top into the page background. */
    accentGradient?: boolean;
    /** Soft drop shadow. */
    shadow?: boolean;
    /** 1–12: share the row's free width in proportion with sibling weights. */
    flex?: number;
}
export type WorkshopGlyph =
    | 'search' | 'user' | 'folder' | 'list' | 'grid' | 'download' | 'check'
    | 'play' | 'pause' | 'refresh' | 'left' | 'right' | 'settings' | 'close' | 'music'
    | 'heart' | 'shuffle' | 'podcast' | 'phone' | 'shield' | 'sparkles' | 'mic' | 'album' | 'playlist' | 'clock'
    | 'chat' | 'plus' | 'up' | 'repeatOne';
export type CanvasCommand =
    | { type: 'rect'; x: number; y: number; width: number; height: number; color: string }
    | { type: 'polyline'; points: [number, number][]; color: string; width: number };

export interface LyricsStageRun {
    text: string;
    /** Milliseconds on the stage clock. Omit to keep the run in its base ink. */
    startMs?: number;
    /** Omit for a discrete highlight at startMs. */
    endMs?: number;
}
export interface LyricsStageKeyframe {
    atMs: number;
    /** Relative offset in stage widths or heights. */
    x?: number;
    y?: number;
    opacity?: number;
    scale?: number;
    blur?: number;
    /** Interpolation into this keyframe. */
    easing?: 'linear' | 'easeInOut' | 'easeOut' | 'spring';
}
/** Normalized coordinates, relative to the stage or (for lyricsReader) the whole window. */
export type LyricsStageRect = [x: number, y: number, width: number, height: number];
export type LyricsStageDrawing = { type: 'shape'; command: CanvasCommand }
    | { type: 'cover'; rect: LyricsStageRect; radius?: number; circle?: boolean; rpm?: number; hole?: number }
    | { type: 'gradient'; rect: LyricsStageRect; from: string; to: string; fromOpacity?: number; toOpacity?: number;
        angle?: number; radius?: number }
    | { type: 'spectrum'; rect: LyricsStageRect; bars: number; ink: string; endInk?: string;
        gain?: number; floor?: number; mirror?: boolean }
    | { type: 'progress'; rect: LyricsStageRect; startMs?: number; endMs: number; ink: string; track: string; thumb?: number }
    | { type: 'text'; x: number; y: number; size: number; ink: string; highlight: string;
        /** Width as a fraction of the stage. Use measure to identify the native layout result. */
        maxWidth?: number; minSize?: number; maxLines?: number; lineHeight?: number; measure?: string;
        wordLift?: number; wordGlow?: number;
        fontFamily?: string; weight?: 'regular' | 'medium' | 'semibold' | 'bold'; align?: 'start' | 'center' | 'end'; runs: LyricsStageRun[] };
export type LyricsStageEvent = {
    stageId: string; sequence: number; surfaceId: string; signal: AbortSignal;
} & ({
    kind: 'measure'; width: number; height: number;
    text: { id: string; width: number; height: number; fontSize: number; lines: number; clipped: boolean }[];
} | {
    kind: 'enter' | 'leave' | 'wheel' | 'dragStart' | 'drag' | 'dragEnd' | 'longPress';
    hotspot: string; x: number; y: number; dx: number; dy: number;
});
export type LyricsBackdrop =
    'current' | 'theme' | 'coverMonet' | 'coverTint' | 'coverGlass'
    | 'coverLineArt' | 'coverGlyph' | 'coverPond' | 'coverFlow' | 'coverMesh'
    | 'coverLatent' | 'coverDither' | 'flowingLight' | 'geometricAmbience' | 'geometricPolygons'
    | 'geometricCode' | 'liquidLight' | 'pulseRidge' | 'halftone' | 'contour'
    | 'sakura' | 'bfs' | 'coverLiquid' | 'coverPrism' | 'coverFrost'
    | 'coverHolo' | 'coverVinyl' | 'coverNeon' | 'coverTiltShift' | 'coverParticles'
    | 'particleSea' | 'coverRidges' | 'coverPixelCrt' | 'coverPixelWarp' | 'coverPixelTiles'
    | 'coverPixelShuffle' | 'coverPixelRain' | 'coverPixelSkyline';
export interface LyricsStageGestures { hover?: boolean; wheel?: boolean; drag?: boolean; longPress?: boolean }
export interface WorkshopLyricsStage {
    type: 'lyricsStage';
    /** Required for gesture and measurement events. Unique within the page. */
    id?: string;
    contextMenu?: WorkshopRowMenuItem[];
    sequence: number;
    height: number;
    offsetMs?: number;
    dragRegions?: LyricsStageRect[];
    layers: { draw: LyricsStageDrawing; keyframes?: LyricsStageKeyframe[]; clip?: LyricsStageRect; loopMs?: number;
        audio?: { band: number; scale?: number; lift?: number; opacity?: number } }[];
    hotspots?: ({ id: string; rect: LyricsStageRect; followLayer?: number } & (
        { action: WorkshopAction; gestures?: LyricsStageGestures } |
        { action?: never; gestures: LyricsStageGestures }
    ))[];
    click?: WorkshopAction;
}
export interface LyricsStageClick {
    sequence: number;
    hotspot: string | null;
    x: number;
    y: number;
    input: Json;
}

export type WorkshopLayoutMotion = { durationMs: number; delayMs?: number; offsetY?: number; scale?: number };

export type WorkshopTextNode = { type: 'text'; text: string; role?: 'title' | 'heading' | 'body' | 'muted' | 'accent';
    size?: number; color?: string; fontFamily?: string; truncate?: boolean;
    weight?: 'regular' | 'medium' | 'semibold' | 'bold';
    /** Wrap to at most 1–6 lines, ending in an ellipsis. */
    lines?: number; align?: 'start' | 'center' | 'end' };
export type WorkshopImageNode = { type: 'image'; image: string; height: number; width?: number; radius?: number;
    alt?: string; contain?: boolean; shadow?: boolean };

export interface ScenePath {
    moveTo(x:number,y:number):void;
    lineTo(x:number,y:number):void;
    quadraticTo(cx:number,cy:number,x:number,y:number):void;
    cubicTo(cx:number,cy:number,cx2:number,cy2:number,x:number,y:number):void;
    close():void;
}
export interface SceneSpring {
    readonly value:number;
    step(target:number, dt:number):number;
    reset(value?:number):number;
}
export interface SceneSliderInput<T = Json> {
    input:T;
    /** Normalized coordinates at release, clamped to [0,1]. */
    x:number; y:number;
}

/** Coordinates and dimensions in logical pixels. Color values are unsigned 0xRRGGBBAA. */
export interface SceneDraw {
    channel(index:0|1|2|3,x:number,y?:number,z?:number,w?:number):void;
    rect(x:number, y:number, w:number, h:number, color:number, radius?:number): void;
    gradient(x:number, y:number, w:number, h:number, from:number, to:number, degrees?:number, radius?:number): void;
    circle(x:number, y:number, r:number, color:number): void;
    line(x:number, y:number, x2:number, y2:number, color:number, width?:number): void;
    /** y is the vertical center. Use align 0, 0.5, 1 for left, center, right. */
    text(text:string, x:number, y:number, size:number, color:number, align?:number, bold?:boolean): void;
    /** Index into the scene's images. Positive angles rotate clockwise in radians. */
    image(index:number, x:number, y:number, w:number, h:number, opacity?:number, circle?:boolean, angle?:number): void;
    /** Source is a normalized rectangle in the atlas. Tint is 0xRRGGBB. */
    sprite(index:number,x:number,y:number,w:number,h:number,u?:number,v?:number,uw?:number,vh?:number,
        angle?:number,opacity?:number,tint?:number,additive?:boolean):void;
    /** Width 0 fills a path. Positive width strokes it. */
    path(color:number,width:number,trace:(path:ScenePath)=>void):void;
    clip(x:number,y:number,w:number,h:number,paint:()=>void):void;
    hit(actionIndex:number, x:number, y:number, w:number, h:number): void;
    /** Sends a SceneSliderInput to the action once per release. */
    slider(actionIndex:number,x:number,y:number,w:number,h:number):void;
}

export interface SceneFrame<T = Json> {
    width:number; height:number; time:number; dt:number; position:number;
    sequence:number; playing:boolean; reducedMotion:boolean;
    input:{ focused:boolean; pinch:number; touch:boolean; events:Array<{
        device:'keyboard'|'gamepad'; down:boolean;
        key:'left'|'right'|'up'|'down'|'confirm'|'space'|'menu'|'pageUp'|'pageDown'
    }> };
    pointer:{ x:number; y:number; inside:boolean; down:boolean; clicks:number;
        pressed:boolean; released:boolean; pressX:number; pressY:number;
        releaseX:number; releaseY:number; dx:number; dy:number; wheelX:number; wheelY:number };
    audio:{ bins: number[]; bass:number; mid:number; treble:number };
    draw:SceneDraw; data:T;
}
export interface SceneTransform {
    x:number; y:number; scale:number; rotation:number; opacity:number;
    pointerX:number; pointerY:number;
}
export type ScenePainter<T> = (frame:SceneFrame<T>, transform:SceneTransform) => void;
export interface SceneGroup<T = Json> {
    x:number; y:number; scale:number; rotation:number; opacity:number; visible:boolean;
    add(paint?:ScenePainter<T>): SceneGroup<T>;
    remove(): void;
}
export interface WorkshopScene<T = Json> {
    data:T; draw:SceneDraw;
    onUpdate(callback:(frame:SceneFrame<T>)=>void): void;
    /** Called before the first frame of a new snapshot on a keyed scene. */
    onData(callback:(next:T, previous:T)=>void):void;
    spring(initial:number, frequency?:number):SceneSpring;
    group(paint?:ScenePainter<T>): SceneGroup<T>;
    image(index:number, parent?:SceneGroup<T>): SceneGroup<T> & { width:number; height:number; mask:'rect'|'circle' };
}
export interface WorkshopSceneNode {
    /** maxFps 0 follows the display, 1–240 caps sampling. Omit for the default cadence. */
    type:'scene'; height:number; maxFps?:number; script:string; data?:Json; audio?:boolean;
    /** pages.scene.viewport: a single root scene in a headless page can fill the main content area.
     * A click on fullscreenAction (index in actions) toggles native fullscreen locally. */
    viewport?:boolean; fullscreenAction?:number;
    /** Unique within this page. Keep the same script and layout position to preserve state. */
    key?:string;
    /** Opt in to consuming scroll events inside this surface. */
    wheel?:boolean;
    interactive?:boolean;
    /** One to four WGSL functions, echoPass0 through echoPass3, 8192 bytes total. */
    gpu?:string[];
    /** Change to discard the prior GPU frame. An eighth vec3 argument opts a pass into feedback. */
    historyKey?:string;
    images?:string[]; actions?:WorkshopAction[];
}

export type WorkshopNode =
    | WorkshopSceneNode
    /** Open an ordinary page as a main workspace. The host retains an exit control. */
    | { type:'appMount'; page:string; player?:boolean }
    | { type:'panelMount'; page:string; left?:boolean }
    | { type:'sceneMount'; slot:'overlay'|'player'|'ribbon'; page:string }
    | { type: 'row'; children: WorkshopNode[]; style?: WorkshopBoxStyle; contextMenu?: WorkshopRowMenuItem[] }
    | { type: 'column'; children: WorkshopNode[]; style?: WorkshopBoxStyle }
    | { type: 'canvas'; height: number; commands: CanvasCommand[] }
    /** A bounded WGSL echoColor(uv: vec2<f32>, time: f32) -> vec3<f32> function. */
    | { type: 'shader'; height: number; wgsl: string; time?: number }
    | WorkshopLyricsStage
    /** Root layout body for a main or desktop frame-rendered lyrics page. */
    | { type: 'lyricsFrames'; hostBackdrop?: boolean; alphaMode?: 'straight' | 'premultiplied'; liveViewport?: boolean }
    | { type: 'lyricsGpu'; wgsl: string; time?: number; playbackClock?: boolean; animationClock?: boolean; lightBackground?: boolean }
    /** Crossfade the previous text or image while the revision changes. Requires pages.keyedTransition. */
    | { type: 'keyedTransition'; id: string; revision: string; node: WorkshopTextNode | WorkshopImageNode;
        enter: WorkshopLayoutMotion; exit: WorkshopLayoutMotion; animateInitial?: boolean }
    /** Tween a subtree in logical pixels and opacity on the host frame clock. Requires pages.animatedTransform. */
    | { type: 'animatedTransform'; id: string; x: number; opacity: number; durationMs: number; node: WorkshopNode }
    /** Fade in a subtree once on mount. Requires pages.enterTransition. */
    | { type: 'enterTransition'; node: WorkshopNode; enter: Omit<WorkshopLayoutMotion, 'scale'> }
    /** Post-DSP spectrum for the local track clock, rendered by the native lyrics window. Requires pages.liveSpectrum. */
    | { type: 'liveSpectrum'; sequence: number | null; height: number; bars: number; ink: string; opacity: number;
        gain: number; gate: number; exponent: number; attackMs: number; releaseMs: number; minimumLevel: number;
        widthRatio: number; minimumWidth: number; maximumWidth: number }
    | WorkshopTextNode
    | WorkshopImageNode
    | { type: 'field'; id: string; compact?: boolean; hideLabel?: boolean; inline?: boolean }
    | { type: 'button'; action: WorkshopAction; appearance?: 'primary' | 'quiet' | 'outline' | 'tab'; icon?: WorkshopGlyph; iconOnly?: boolean; selected?: boolean; pill?: boolean; disabled?: boolean; size?: 'small' | 'regular' | 'large' }
    /** `hover: 'fade'` suits artwork tiles; the default surface highlight suits rows. */
    | { type: 'pressable'; action: WorkshopAction; children: WorkshopNode[]; style?: WorkshopBoxStyle; hover?: 'surface' | 'fade' | 'none';
        /** `track` follows the user's single/double-click-to-play setting; a click that does not play selects the row. */
        activation?: 'click' | 'track' }
    /** The library's now-playing bars; still while `playing` is false. */
    | { type: 'playingIndicator'; playing?: boolean }
    | { type: 'pageLink'; page: string; label: string; icon?: WorkshopGlyph }
    | { type: 'icon'; glyph: WorkshopGlyph; size?: number; color?: string; accent?: boolean }
    /** In a grid, takes a line of its own (e.g. a section heading); elsewhere renders `node`. */
    | { type: 'fullRow'; node: WorkshopNode }
    /** Stacks `layer` over `base`, e.g. a play button on artwork. */
    | { type: 'overlay'; base: WorkshopNode; layer: WorkshopNode; align?: 'center' | 'bottomEnd' | 'topEnd' | 'bottomStart'; inset?: number }
    /** A round secondary action inside a pressable, shown while it is hovered; its click does not open the pressable. */
    | { type: 'hoverAction'; action: WorkshopAction; icon: WorkshopGlyph; size?: number; appearance?: 'icon' | 'button' }
    /** Shows `hover` in place of `idle` while the enclosing pressable is hovered. */
    | { type: 'hoverSwap'; idle: WorkshopNode; hover: WorkshopNode }
    /** Indeterminate activity indicator, 8–64 logical pixels. */
    | { type: 'spinner'; size?: number }
    /** A thin bar in the page accent. `value` 0–1 eases between refreshes that keep the same `id`;
     * omit it to sweep while the amount of work is unknown. Requires pages.progress.
     * `color`, `marker` (a 0–1 tick across a bar) and `ring` (diameter 16–96, with a centered
     * `label` of up to 8 characters) require pages.progressStyles. */
    | { type: 'progress'; id: string; value?: number | null; color?: string; marker?: number; ring?: number; label?: string }
    | { type: 'rhythmStage' }
    | { type: 'divider' };
/** The native main-window lyric list. Settings are local to this view. */
export interface WorkshopLyricsReader {
    rect: LyricsStageRect;
    align?: 'left' | 'center' | 'right';
    size?: number;
    rowHeight?: number;
    ink?: string;
    contextOpacity?: number;
}
export interface WorkshopLayout {
    /** pages.windowShortcuts. Up to 8 plain a–z keys plus space in a focused plugin window or viewport scene outside text editors. */
    windowShortcuts?: Record<string,WorkshopAction>;
    /** pages.workspaceLayout. Dark palette includes native fields and their caret. */
    darkSurface?: boolean;
    /** Standalone page with a required header and host-provided back button. */
    immersive?: boolean;
    /** Up to 16 section buttons, arranged horizontally in narrow windows. */
    navigation?: Extract<WorkshopNode, {type:'button'}>[];
    lyricsReader?: WorkshopLyricsReader;
    /** Change the key to reset scrolling when switching detail, filter or page. */
    key?: string;
    body?: WorkshopNode;
    /** A bar fixed above the scrolling content. */
    header?: WorkshopNode;
    /** Replaces `header` once `body` has scrolled out of view. */
    /** With pages.sharedHeaderFields, a field can appear once in each header and share its editor. */
    scrolledHeader?: WorkshopNode;
    /** A bar fixed below the scrolling content. */
    footer?: WorkshopNode;
    /** Native controls or decoration over a lyrics frame or GPU surface. */
    frameOverlay?: WorkshopNode;
    /** An overlay aligned to the page edge. Width is 160–640, top is 0–240 logical pixels. */
    popover?: { width: number; top: number; atStart?: boolean; node: WorkshopNode };
    /** Stretch this image behind the page content. */
    backgroundImage?: string;
    /** `more` runs once the list nears its end; return the page with the next items appended. */
    grid?: {
        minItemWidth: number;
        maxColumns?: number;
        gap?: number;
        items: WorkshopNode[];
        more?: WorkshopAction;
        /** Fixed-height single-column slice. The host adds `index` to the request input. */
        window?: { offset: number; total: number; itemHeight: number; request: WorkshopAction };
    };
    maxWidth?: number;
    accent?: string;
    /** Keep images sent earlier for the same `key`; send only new ones. Unknown keys draw a placeholder. */
    retainImages?: boolean;
    /** Derive `accent` from one of `images` (ignored when `accent` is set). */
    accentImage?: string;
    /** Reference reusable PNG or JPEG data URLs by key. */
    images?: Record<string, string>;
}

export interface WorkshopPage {
    /** Optional playback-synchronized lane display. See original/README.md for the note encoding. */
    rhythmPreview?: {
        trackId: string;
        lanes: number;
        leadMs: number;
        notes: string;
    };
    layout?: WorkshopLayout;
    title: string;
    /** Hide the host's title row when the page is opened from the sidebar. */
    hideHeader?: boolean;
    /** Run on Escape or Back instead of leaving the page, e.g. to close a detail view. */
    escape?: WorkshopAction;
    /** For an `mv-overlay` page: `visible: false` hides the card; a new `revision` opens it again
     * even after the user closed it; `autoHideMs` (1000–60000) closes it unless the pointer rests on it.
     * The host draws the close and settings buttons in the top-right corner. Requires pages.mvOverlay. */
    overlay?: { visible?: boolean; revision?: string; autoHideMs?: number };
    description?: string;
    fields?: WorkshopField[];
    advancedFieldsLabel?: string;
    headerActions?: WorkshopAction[];
    actions?: WorkshopAction[];
    rows?: { title: string; detail?: string; actions?: WorkshopAction[] }[];
}

export interface WorkshopMvTrack {
    id: string;
    title: string;
    artist: string;
    durationSeconds: number;
}

export interface WorkshopMvCandidate {
    id: string;
    title: string;
    artist?: string;
    durationSeconds?: number;
}

export interface WorkshopMvProvider {
    search(request: { track: WorkshopMvTrack; query: string; automatic: boolean; signal: AbortSignal }):
        Awaitable<WorkshopMvCandidate[]>;
    /** Override the default unique title-and-artist match. Return null for a miss. */
    match?(request: { track: WorkshopMvTrack; signal: AbortSignal }): Awaitable<WorkshopMvCandidate | null>;
    resolve(request: { track: WorkshopMvTrack; candidate: WorkshopMvCandidate; signal: AbortSignal }):
        Awaitable<{ url: string; startSeconds?: number; quality?: string;
            headers?: Partial<Record<'Authorization' | 'Referer' | 'User-Agent', string>> }>;
}

export interface WorkshopMvObservation {
    track: WorkshopMvTrack | null;
    state: 'playing' | 'paused';
    enabled: boolean;
    active: boolean;
    matching: {
        durationTolerance: 'tight' | 'standard' | 'extended';
        allowUncredited: boolean;
        /** Search and match by the song title alone. */
        ignoreArtist: boolean;
        /** Rank the most watched first among candidates good enough to play. */
        preferPopular: boolean;
    };
}

export interface WorkshopMvSessionVideo {
    /** The URL returned by this provider's streams.publish. */
    url: string;
    trackId: string;
    title: string;
    sourceLabel: string;
    /** Stable recording identity for saved timing when candidate IDs distinguish pages. */
    timingSourceLabel?: string;
    quality: string;
    startSeconds: number;
    durationSeconds?: number;
    page?: number;
    /** Optional unscoped timing-offset key from an earlier release. */
    previousTimingKey?: string;
    canLowerQuality?: boolean;
    adapted?: boolean;
    recovered?: boolean;
    accessDenied?: boolean;
}

export interface WorkshopMvSessionStatus {
    automatic: { trackId: string | null; phase: string; message: string;
        preferredCandidateId?: string;
        candidates: (WorkshopMvCandidate & { score?: number; reasons?: string[] })[] };
    video?: WorkshopMvSessionVideo | null;
    loggedIn?: boolean;
    username?: string;
    qrUrl?: string;
    loginMessage?: string;
    credentialsError?: string;
    searchRestricted?: boolean;
}

type MvCallback<Input, Result = unknown> = (input: Input, request: {signal: AbortSignal}) => Awaitable<Result>;

export interface WorkshopMvSessionProvider {
    observe: MvCallback<WorkshopMvObservation>;
    deactivate: MvCallback<WorkshopMvObservation>;
    status: MvCallback<{probeAccount?: boolean}, WorkshopMvSessionStatus>;
    search: MvCallback<{trackId: string; query: string}>;
    select: MvCallback<{trackId: string; candidateId: string}>;
    retry: MvCallback<null>;
    clear: MvCallback<null>;
    /** Provide all three account handlers to show the native sign-in controls. */
    login?: MvCallback<null>;
    closeLogin?: MvCallback<null>;
    logout?: MvCallback<null>;
    quality?: MvCallback<{quality: string}>;
    lowerQuality?: MvCallback<{url: string}>;
    playbackFailed?: MvCallback<{url: string}>;
    skip?: MvCallback<{trackId: string; candidateId: string}>;
    load?: MvCallback<{trackId: string; video: string; startSeconds: number}>;
    searchUrl?: MvCallback<{query: string}, string>;
    /**
     * Matches the song after the current one ahead of time (`mv.alignment`). Answer at once:
     * `{pending: true}` while matching runs in the background, then the video's audio, or null
     * when there is nothing to align (no match, a user-set start, matching off). The host asks
     * again until it gets an answer. Must not change what plays now.
     */
    prepare?: MvCallback<{track: WorkshopMvTrack; enabled: boolean; matching: unknown},
        {pending: true} | WorkshopMvPrepared | null>;
}

/** An upcoming song's video: `sourceLabel` and `page` must match what `publish` reports once it plays. */
export interface WorkshopMvPrepared {
    sourceLabel: string;
    /** Stable recording identity for saved timing when candidate IDs distinguish pages. */
    timingSourceLabel?: string;
    page?: number;
    audio: {url: string; headers?: Partial<Record<'Authorization' | 'Referer' | 'User-Agent', string>>};
}

export interface WorkshopMvStreams {
    /**
     * `audio` is the same video's audio track (HTTPS, same headers). Hosts with `mv.alignment`
     * read its opening to line the video up with the song; it is never played.
     */
    publish(stream: {trackId: string; url: string; audio?: string;
        headers?: Partial<Record<'Authorization' | 'Referer' | 'User-Agent', string>>}): Promise<string>;
    clear(): void;
    accessDenied(): boolean;
}

export interface SourceKey { plugin: string; provider: string }
export interface SourceDescriptor extends SourceKey {
    title: string;
    browse: boolean;
    capabilities?: { session: boolean; stream: boolean; detail: boolean; albumShelf: boolean; trackLike: boolean };
}
export type SourceSessionAction =
    | { type: 'status' | 'restore' | 'signIn' | 'signOut' | 'refresh' }
    | { type: 'selectQuality'; quality: string };
export interface SourceSession {
    readonly state: 'guest' | 'signedOut' | 'signedIn' | 'pending';
    readonly accountId?: string;
    readonly qualities?: readonly { readonly id: string; readonly title: string }[];
    readonly quality?: string;
}
export interface SourceContext { session?: SourceSession; quality?: string }
export interface SourceStream {
    mime: string;
    /** Total encoded bytes. Omit for sequential streams without random access. */
    size?: number;
    /** Independent concurrent reads. Return up to length bytes, or null at sequential EOF. */
    read(request: { offset: number; length: number; signal: AbortSignal }): Awaitable<Uint8Array | null>;
    close?(): Awaitable<void>;
}
export type SourceStreamTrack = Omit<StreamTrack, 'url' | 'bearer'> & {
    stream: SourceStream; url?: never; bearer?: never;
};
export interface SourceCollection { id: string; title: string; kind: 'album' | 'playlist' | 'folder'; coverUrl?: string; itemCount?: number }
export interface SourceCatalogPage { tracks: TrackReference[]; collections: SourceCollection[]; hasMore: boolean }
export interface SourcePageOptions { page?: number; pageSize?: number }

export type SourceDetailKind = 'artist' | 'album';
export type SourceDetailCredit = { id: string; title: string };
export type SourceDetailLink = SourceDetailCredit & { providerId: string; kind: SourceDetailKind };
export type SourceDetailRequest =
    | { kind: SourceDetailKind; collectionId: string; section: 'overview'; signal: AbortSignal }
    | { kind: 'artist'; collectionId: string; section: 'albums'; page: number; pageSize: number; signal: AbortSignal };
export interface SourceDetailOverview {
    title: string;
    coverUrl?: string | null;
    artists?: SourceDetailCredit[];
    description?: string;
    year?: number;
    trackCount?: number;
    albumCount?: number;
}
export interface SourceDetailAlbums {
    albums: Array<SourceDetailCredit & { coverUrl?: string | null; year?: number; trackCount?: number }>;
    hasMore?: boolean;
}

export interface SourceAlbumShelfRequest {
    query: { artist: string; album: string | null; year: number | null };
    limit: number;
    signal: AbortSignal;
}
export interface SourceAlbumShelf {
    albums: SourceDetailAlbums['albums'];
    artist?: SourceDetailCredit;
}

export interface TrackReference {
    coverUrl?: string;
    providerTrackId: string;
    title: string;
    artist?: string;
    album?: string;
    duration?: number;
    /** Keep an unavailable row in the collection's pagination and skip it in playback. */
    unavailable?: boolean;
    trackNumber?: number;
    discNumber?: number;
    artistLinks?: SourceDetailCredit[];
    albumLink?: SourceDetailCredit;
}

export interface StreamTrack {
    /** Follow the source sample rate when negotiating ASIO output. */
    followStreamRate?: boolean;
    /** Uses ordinary playback at boundaries involving spoken audio. */
    spokenWord?: boolean;
    /** Exact lookup through a lyrics provider registered by this plugin. */
    lyricsProvider?: string;
    /** Public artwork URL to try if the primary artwork is unavailable. */
    fallbackCover?: string;
    title: string;
    url: string;
    artist?: string;
    album?: string;
    duration?: number;
    cover?: string;
    /** Optional public HTTPS cover, without credentials or a query, for native presence cards. */
    presenceCoverUrl?: string;
    lyrics?: string;
    bearer?: string;
}

export type SourceCollectionPlayback =
    | { state: 'idle' | 'preparing' | 'started' | 'queued' | 'cancelled' }
    | { state: 'error'; error: string };

export interface SearchSource {
    session?(request: SourceSessionAction & { signal: AbortSignal }): Awaitable<SourceSession>;
    search(request: SourceContext & { query: string; page: number; pageSize: number; signal: AbortSignal }):
        Awaitable<{ tracks: TrackReference[]; hasMore?: boolean }>;
    browse?(request: SourceContext & { collectionId: string | null; page: number; pageSize: number; signal: AbortSignal }):
        Awaitable<{ tracks: TrackReference[]; collections?: SourceCollection[]; hasMore?: boolean }>;
    /** Serve the native detail header and artist albums. Browse the same collectionId for tracks. */
    detail?(request: SourceContext & SourceDetailRequest): Awaitable<SourceDetailOverview | SourceDetailAlbums>;
    /** Match the local detail metadata and provide a small set of source releases. Requires detail and browse. */
    albumShelf?(request: SourceContext & SourceAlbumShelfRequest): Awaitable<SourceAlbumShelf>;
    /** Read when liked is omitted. Resolve writes after the remote service confirms them. */
    trackLike?(request: SourceContext & { providerTrackId: string; liked?: boolean; signal: AbortSignal }):
        Awaitable<{ liked: boolean } | null>;
    resolve(request: SourceContext & { providerTrackId: string; needArtwork?: boolean; signal: AbortSignal }): Awaitable<StreamTrack | SourceStreamTrack>;
}

interface TagLookup {
    track: { id: string; title: string; artist: string; album: string; albumArtist: string; duration: number };
    provider: { pluginId: string; providerId: string };
    signal: AbortSignal;
}

interface TagCandidate {
    title?: string;
    artist?: string;
    album?: string;
    albumArtist?: string;
    genre?: string;
    source?: string;
    description?: string;
    imageUrl?: string;
    year?: number;
    trackNo?: number;
    discNo?: number;
    bpm?: number;
    confidence?: number;
}

type TagProvider = (request: TagLookup) => Awaitable<{ candidates: TagCandidate[] }>;

interface TagRegistry {
    registerProvider(id: string, handler: TagProvider): () => void;
    registerProvider(id: string, descriptor: Descriptor, handler: TagProvider): () => void;
}

interface HostDescription {
    workspaceComponents?: WorkspaceComponent[];
    workspaceShortcuts?: WorkspaceShortcut[];
    features: string[];
    protocol: number;
    commands: string[];
    events: string[];
    /** Maximum number of tracks per queue.submit call. */
    maxQueueItems: number;
    queueCapacity: number;
    /** network.request calls the host runs at once across all plugins. Absent on hosts that allow 4. */
    maxNetworkRequests?: number;
}

interface CommandDescriptor extends Descriptor {
    pluginId: string;
    commandId: string;
}

export type CatalogSource = 'Local' | 'Legacy';
export type CatalogCategory = 'Songs' | 'Albums' | 'Artists' | 'Playlists' | 'Liked' | 'LikedAlbums';
export type CatalogKind = 'Track' | 'Album' | 'Artist' | 'Playlist';
export interface CatalogQuery {
    source?: CatalogSource;
    page?: number;
    search?: string;
    category?: CatalogCategory;
    parent?: { id: string; kind: CatalogKind; title: string };
    options?: { [key: string]: Json };
}
export type CatalogPageOptions = Pick<CatalogQuery, 'source' | 'page' | 'search'>;
export interface CatalogEntry {
    id: string;
    title: string;
    subtitle: string;
    kind: CatalogKind;
    duration: number;
    playable: boolean;
    liked: boolean;
    count: number;
    album: string | null;
    album_artist: string | null;
}
export interface CatalogPage {
    entries: CatalogEntry[];
    page: number;
    hasNext: boolean;
    total: number | null;
}
export type PlaylistPatch =
    | { title: string; description?: string }
    | { title?: string; description: string };
export type PlaylistRecoveryEntry = {
    id: string;
    title: string;
    count: number;
    createdAt: string;
} & (
    | { kind: 'playlist'; action: 'delete' }
    | { kind: 'items'; action: 'remove' | 'move' | 'clean' | 'relink' }
    | { kind: 'cloud'; action: 'cloud-overwrite' | 'cloud-delete' }
);
export interface PlaylistItemTrack {
    id: string;
    mediaType: 'local' | 'remote';
    title: string;
    artist: string;
    album: string;
    albumArtist: string;
    trackNo: number | null;
    discNo: number | null;
    year: number | null;
    genre: string | null;
    durationSeconds: number;
    codec: string | null;
    sampleRate: number | null;
    bitDepth: number | null;
    bitrate: number | null;
    coverUrl: string | null;
    unavailable: boolean;
}
export interface PlaylistItem {
    id: string;
    playlistId: string;
    /** Zero-based position in the playlist's stored order. */
    position: number;
    title: string;
    artist: string;
    unavailable: boolean;
    track: PlaylistItemTrack | null;
}
export interface PlaylistItemPage {
    items: PlaylistItem[];
    page: number;
    pageSize: number;
    total: number;
    hasMore: boolean;
}
export interface PlaylistSummary {
    id: string;
    title: string;
    description: string;
    itemCount: number;
    smart: boolean;
    sort: { key: string; descending: boolean } | null;
}
export interface PlaylistSummaryPage {
    items: PlaylistSummary[];
    page: number;
    pageSize: number;
    total: number;
    hasMore: boolean;
}
export interface PlaylistMembershipPage {
    items: { playlistId: string; playlistTitle: string; itemId: string }[];
    page: number;
    hasMore: boolean;
}
export type PlaylistAppendPolicy = 'ask' | 'onlyNew' | 'keepAll';
export type PlaylistAppendResult =
    | { kind: 'appended'; added: number }
    | { kind: 'duplicates'; newCount: number; duplicateCount: number };
export interface PlaylistGroupPage {
    items: { id: string; title: string; assigned: boolean }[];
    page: number;
    hasMore: boolean;
}
export type PlaylistGroupEdit =
    | { action: 'create'; title: string; playlistId?: string }
    | { action: 'rename'; groupId: string; title: string }
    | { action: 'assign'; playlistId: string; groupId: string | null };
export interface GenreQuery extends CatalogPageOptions {
    parent?: string;
    pageSize?: number;
    chinese?: boolean;
    sort?: 'most_tracks' | 'fewest_tracks' | 'name_ascending' | 'name_descending';
}
export interface GenreEntry {
    id: string;
    name: string;
    trackCount: number;
    albumCount: number;
}
export interface GenrePage extends WorkshopPageResult<GenreEntry> {
    total: number;
    summary: GenreEntry | null;
}
export type BrowseFacet = 'year' | 'decade' | 'genre' | 'composer' | 'conductor' | 'performer';
export type CatalogCollection = { kind: 'album' | 'artist' | 'genre'; id: string } | { kind: 'liked' };
export interface FolderChildren {
    folders: { path: string; trackCount: number; bytes: number | null }[];
    next: string | null;
    summary: { tracks: number; duration: number; bytes: number; children: number } | null;
}
export interface AlbumDetails {
    trackCount: number;
    duration: number;
    likedCount: number;
    discs: number[];
    discTitles: Record<number, string>;
    year: number | null;
    addedAt: string | null;
    liked: boolean;
    rating: number | null;
    genres: string[];
    unplayed: number | null;
    quality: string | null;
    withLyrics: number | null;
}
export interface AlbumVersions {
    primaryAlbumId: string | null;
    /** Linked editions. The Local catalog includes the queried edition in this list when grouped. */
    members: CatalogEntry[];
    /** Catalog matches for an edition that has no version group. */
    suggestions: CatalogEntry[];
    /** Measured loudness range in LU, keyed by album ID. Unmeasured albums are omitted. */
    loudnessRangeByAlbum: Record<string, number>;
}
export interface MusicCreditRelation {
    kind: 'Work' | 'Movement' | 'Composer' | 'Conductor' | 'Performer' | 'Contributor';
    id: string;
    title: string;
    trackCount: number;
    /** Parent work ID when the catalog links this movement to a work. */
    parent: string | null;
}
export interface AlbumCredits {
    /** Catalog relations for credited people, works and movements. */
    relations: MusicCreditRelation[];
    /** Additional role and name pairs from available legacy credit data. */
    namedCredits: { role: string; name: string }[];
}
export interface TrackArtistCredits {
    /** Artist credit as stored by the catalog. */
    artist: string;
    /** Resolved artist names using the catalog rules and any manual override. */
    names: string[];
    /** Suggested names for a manual split. */
    split: string[];
    overridden: boolean;
}
export interface ArtistDetails {
    trackCount: number;
    albumCount: number;
    duration: number;
    firstYear: number | null;
    lastYear: number | null;
    genres: string[];
    plays: number;
    listened: number;
    lastPlayed: string | null;
    topTracks: { track: CatalogEntry; plays: number }[];
    relatedArtists: CatalogEntry[];
}
export interface WorkshopPageResult<T> {
    entries: T[];
    page: number;
    hasNext: boolean;
}
export type HistorySnapshot = [number, number];
export interface HistoryQuery extends CatalogPageOptions {
    snapshot?: HistorySnapshot;
    category?: 'Tracks' | 'Playlists' | 'Albums' | 'Radio' | 'Podcasts';
    sort?: 'Recent' | 'Plays' | 'Duration' | 'Title' | 'Artist';
    ascending?: boolean;
    sessions?: boolean;
    counted?: boolean;
    range?: 'All' | 'Today' | 'Week' | 'Month' | 'Year' | 'Day' | 'Custom';
    from?: string;
    to?: string;
}
export interface HistoryEntry {
    id: string;
    trackId: string | null;
    title: string;
    artist: string;
    album: string;
    started: string;
    ended: string | null;
    day: string;
    played: number;
    duration: number;
    counted: boolean;
    origin: string;
    originId: string | null;
    label: string;
    plays: number;
    tracks: number;
}
export interface HistoryPage extends WorkshopPageResult<HistoryEntry> {
    pages: number;
    total: number;
    snapshot: HistorySnapshot;
}
export type HistoryReviewQuery = Pick<HistoryQuery, 'source' | 'snapshot' | 'range' | 'from' | 'to' | 'search' | 'counted'>;
export interface HistoryTotals {
    plays: number;
    tracks: number;
    artists: number;
    counted: number;
    seconds: number;
    latest: string | null;
}
export interface HistoryReview {
    snapshot: HistorySnapshot;
    totals: HistoryTotals;
    previous: HistoryTotals;
    activity: { date: string; plays: number; seconds: number }[];
    topTracks: HistoryEntry[];
    topArtists: HistoryEntry[];
    topAlbums: HistoryEntry[];
}
export type PersonalTagKind = 'track' | 'album' | 'artist';
export interface PersonalTagTarget {
    kind: PersonalTagKind;
    id: string;
}
export interface PersonalTag {
    id: string;
    name: string;
    itemCount: number;
    assigned: boolean | null;
}
export interface PersonalTagItem extends PersonalTagTarget {
    title: string;
    subtitle: string;
    available: boolean;
}
export type PersonalTagEdit = { action: 'create'; name: string }
    | { action: 'rename'; id: string; name: string }
    | { action: 'delete'; id: string }
    | { action: 'assign'; id: string; target: PersonalTagTarget; assigned: boolean };
export interface SmartFilters {
    liked?: boolean | null;
    excludeNeverRecommend?: boolean | null;
    unplayed?: boolean;
    genre?: string | null;
    codec?: string | null;
    folderId?: string | null;
    yearFrom?: number | null;
    yearTo?: number | null;
    bpmFrom?: number | null;
    bpmTo?: number | null;
    minPlayCount?: number | null;
    maxPlayCount?: number | null;
    minSkipCount?: number | null;
    minSampleRate?: number | null;
    addedWithinDays?: number | null;
    playedWithinDays?: number | null;
}
export type SmartField = 'title' | 'artist' | 'album' | 'albumArtist' | 'genre' | 'codec' | 'path'
    | 'year' | 'bpm' | 'duration' | 'playCount' | 'skipCount' | 'sampleRate' | 'bitDepth' | 'bitrate'
    | 'dateAdded' | 'lastPlayed' | 'lastSkipped' | 'liked' | 'instrumental' | 'replayGainStatus';
export type SmartOperator = 'is' | 'isNot' | 'contains' | 'notContains' | 'startsWith' | 'endsWith'
    | 'greaterThan' | 'atLeast' | 'lessThan' | 'atMost' | 'between' | 'isEmpty' | 'isNotEmpty'
    | 'withinLastDays' | 'notWithinLastDays';
export type SmartCondition = { type: 'group'; match: 'all' | 'any'; children: SmartCondition[] }
    | { type: 'rule'; field: SmartField; operator: SmartOperator; value?: Json; valueTo?: Json };
export interface SmartRules {
    version?: 1 | 2;
    match?: 'all' | 'any';
    limit?: number;
    sort?: 'recentlyAdded' | 'recentlyPlayed' | 'mostPlayed' | 'leastPlayed' | 'title' | 'random';
    filters?: SmartFilters;
    condition?: SmartCondition | null;
    sorts?: { field: SmartField; direction: 'asc' | 'desc' }[] | null;
    albumSource?: Json;
}
export interface SmartPreviewSummary {
    items: CatalogEntry[];
    candidateCount: number;
    includedCount: number;
    requestedLimit: number;
    hasMore: boolean;
}
export type PlaybackMode = 'Sequential' | 'Shuffle' | 'RepeatOne' | 'RepeatAll' | 'SmartRadio';
export type RepeatMode = 'off' | 'one' | 'all';
export interface PlaybackSnapshot {
    status: 'idle' | 'starting' | 'playing' | 'paused' | 'stopped' | 'ended';
    title: string;
    artist: string;
    position: number;
    duration: number;
    volume: number;
    rate: number;
    mode: PlaybackMode;
    queueId: number;
    queuePosition: number;
    queueLength: number;
}
export interface PlaybackClock {
    trackSequence: number | null;
    /** Seek generation. Reset local interpolation on a generation or track change. */
    generation: number;
    status: PlaybackSnapshot['status'];
    positionSeconds: number;
    durationSeconds: number;
    playbackRate: number;
    /** Unix timestamp in milliseconds, taken when positionSeconds was sampled. */
    sampledAtMs: number;
}
export interface PlaybackTransport {
    trackSequence: number | null;
    /** Seek generation, shared with PlaybackClock. */
    generation: number;
    title: string;
    artist: string;
    status: PlaybackSnapshot['status'];
    showPause: boolean;
    canToggle: boolean;
    canSeek: boolean;
    canPrevious: boolean;
    canNext: boolean;
    mode: PlaybackMode;
    volume: number;
    fixedVolume: boolean;
    queueId: number;
    /** One-based queue position, or zero. */
    queuePosition: number;
    queueLength: number;
    /** Playback-order indices are zero-based and may be outside the visible window. */
    previousIndex: number | null;
    nextIndex: number | null;
}
export interface MusicMetadata {
    sequence: number;
    bpm: number | null;
    bpmEstimated: boolean;
    beatOffsetMs: number | null;
    genre: string | null;
}

export interface CanvasProfile {
    durationSeconds: number;
    sampleRate: number;
    peak: number[];
    rms: number[];
    leftMin: number[];
    leftMax: number[];
    rightMin: number[];
    rightMax: number[];
}
export interface CanvasSpectrogram {
    columns: number;
    bins: number;
    /** Columns of unsigned bytes with ascending frequencies within each column. */
    leftBase64: string;
    rightBase64: string;
}
export type CanvasStatus = { state: 'pending'; progress: number }
    | { state: 'failed'; error: string }
    | { state: 'ready'; data: { profile: CanvasProfile; spectrogram: CanvasSpectrogram | null } };

export interface AudioVisualizationOptions {
    intervalMs?: number;
    waveformSamples?: number;
    spectrum?: boolean;
    stereo?: boolean;
    fftSize?: number;
    bands?: number;
    measurements?: boolean;
    loudness?: boolean;
}
export interface AudioVisualizationFrame {
    status: 'ready' | 'pending' | 'stale' | 'unavailable';
    reason?: string | null;
    source: 'native_post_dsp';
    trackSequence: number;
    sampleRate?: number;
    channelOrder?: string[];
    stereo?: { balance: number | null; phaseCorrelation: number | null } | null;
    waveform?: { values: number[][]; samples: number; unit: 'linear-amplitude' } | null;
    spectrum?: { values: number[][]; frequenciesHz: number[]; frequencyRangesHz: number[][]; unit: string } | null;
    channels?: { samplePeakDbFS: number; rmsDbFS: number; peakHoldDbFS: number }[];
    loudness?: { [key: string]: number | string | boolean | null } | null;
}
export interface LibraryChange {
    source: CatalogSource;
    revision: number;
}
export interface HomeActivity {
    days: { date: string; month: number; future: boolean; plays: number; seconds: number }[];
    week_plays: number;
    week_seconds: number;
}
export interface HomeOverview {
    tracks: number; albums: number; artists: number; folders: number | null;
    recent_added: CatalogEntry[]; recent_played: CatalogEntry[];
    played_albums: CatalogEntry[]; played_album_dates: string[]; recommended: CatalogEntry[];
    featured: CatalogEntry | null; featured_album: CatalogEntry | null;
    resume_seconds: number | null; activity: HomeActivity | null;
}
export interface DailyTrack { entry: CatalogEntry; reason: 'Liked' | 'Familiar' | 'Unplayed' }
export interface HomeRankedEntry { entry: CatalogEntry; plays: number; seconds: number; date: string | null; rediscover: boolean }
export interface HomeSections {
    tracks: HomeRankedEntry[]; albums: HomeRankedEntry[];
    artists: { name: string; plays: number; completed: number; seconds: number; tracks: number }[];
    quality: [string, number][]; repeat_rate: number; average_seconds: number;
    current_streak: number; longest_streak: number; daily: DailyTrack[];
    unplayed: CatalogEntry[]; featured: CatalogEntry | null; year: number | null;
    year_albums: CatalogEntry[]; shortcuts: CatalogEntry[];
}
export interface CurrentMedia extends CurrentTrack {
    durationSeconds: number; album: string | null; mvTrack: WorkshopMvTrack | null;
}
export interface LyricsSearchTrack {
    title: string; artist: string; trackId?: string | null; album?: string | null; durationSeconds?: number | null;
}
export interface ProviderLyricsMatch {
    title: string; artist: string; provider: string; sourceId: string | null; album: string; durationSeconds: number | null;
    instrumental: boolean; plainLyrics: string | null; syncedLyrics: string | null; karaokeLyrics: string | null;
    translationLyrics: string | null; romanizationLyrics: string | null;
}
export type CurrentLyricsEdit = { operation: 'offset'; offsetMs: number } | { operation: 'clear' | 'instrumental' };

export interface CurrentTrack {
    /** Replayable identity when provided by the host and Core. */
    reference?: QueueReference | null;
    sequence: number;
    title: string;
    artist: string;
    catalog: { source: CatalogSource; id: string } | null;
}
export interface QueueChange {
    queueId: number;
    position: number;
    total: number;
}
export interface AudioAnalysisFrame {
    /** Matches CurrentTrack.sequence. */
    sequence: number;
    /** Host visualization bands in [0, 1], from lowest to highest. May be empty. */
    spectrum: number[];
    /** Loudest channel sample peak in dBFS, when available. */
    peakDbfs: number | null;
    /** Loudest channel RMS in dBFS, when available. */
    rmsDbfs: number | null;
}
export type AudioOutputMode = 'shared' | 'exclusive' | 'asio' | 'ks' | 'directsound' | 'waveout';
export interface AudioOutputDevice {
    id: string;
    name: string;
    isDefault: boolean;
    dedicatedMode: AudioOutputMode | null;
}
export interface ConfiguredAudioOutput {
    computeBackends: Record<'pcm' | 'sdm', 'cpu' | 'cuda'>;
    mode: AudioOutputMode;
    automatic: boolean;
    device: AudioOutputDevice | null;
    latencyProfile: 'lowLatency' | 'balanced' | 'stable';
}
export type AudioOutputChange =
    | { target: { kind: 'automatic' }; mode?: never; latencyProfile?: never }
    | {
        target?: { kind: 'systemDefault' } | { kind: 'device'; id: string };
        mode?: AudioOutputMode;
        latencyProfile?: ConfiguredAudioOutput['latencyProfile'];
    };
export interface AudioOutputStatus {
    status: PlaybackSnapshot['status'];
    route: 'local' | 'dlna' | 'hqplayer';
    configured: ConfiguredAudioOutput;
    /** Local Audio Host report when available. Remote routes and an unopened output return null. */
    active: {
        mode: AudioOutputMode;
        name: string;
        backend: string;
        sampleRate: number;
        hardwareSampleRate: number;
        sampleRateReadbackValid: boolean | null;
        channels: number;
        bufferFrames: number;
        format: string | null;
    } | null;
}
export interface AudioSignalPath {
    status: PlaybackSnapshot['status'];
    trackSequence: number | null;
    input: 'local' | 'remoteLibrary' | 'online' | 'airPlay' | 'dlna' | 'listeningRoom' | null;
    route: AudioOutputStatus['route'];
    source: { codec: string | null; sampleRate: number | null; bitDepth: number | null; channels: number | null;
        bitrateKbps?: number; bpm?: number };
    output: {
        name: string;
        backend: string;
        mode: AudioOutputMode | null;
        sampleRate: number | null;
        hardwareSampleRate: number | null;
        sampleRateReadbackValid: boolean | null;
        channels: number | null;
        bufferFrames: number | null;
        format: string | null;
    } | null;
    processing: {
        dspActive: boolean;
        preampDb: number | null;
        replayGainDb: number | null;
        pcmResampleRate: number | null;
        nativeDsdRate: number | null;
        pcmFirBackend: string | null;
        sdmFirBackend: string | null;
        sdmTerminalBackend: string | null;
    };
    bufferMs: number | null;
    underruns: number | null;
}
export type PlaybackCommand =
    | { action: 'toggle' | 'pause' | 'resume' | 'previous' | 'next' | 'stop' | 'toggleShuffle' | 'cycleRepeat' }
    | { action: 'seek' | 'seekBy'; seconds: number }
    | { action: 'setVolume'; volume: number }
    | { action: 'setMode'; mode: PlaybackMode }
    | { action: 'setShuffle'; enabled: boolean }
    | { action: 'setRepeat'; mode: RepeatMode };
export type QueueReference =
    | { kind: 'catalog'; source: CatalogSource; id: string }
    | { kind: 'source'; source: SourceKey; track: TrackReference };
export type QueueItem = QueueReference
    | ({ kind: 'stream'; id: string } & StreamTrack);
export type QueueEdit =
    | { action: 'clear' | 'undo' }
    | { action: 'remove' | 'moveAfterCurrent'; input: number[] }
    | { action: 'move'; input: { from: number; to: number } }
    | { action: 'reorder'; input: number[] }
    | { action: 'moveTo'; input: { indices: number[]; offset: number } }
    | { action: 'setRemoveAfterPlay'; input: { indices: number[]; enabled: boolean } };
export interface WorkshopArtwork {
    width: number;
    height: number;
    /** Assign to a named entry in layout.images. */
    dataUrl: string;
}
export interface QueueSearchHit {
    queueId: number;
    /** Zero-based, valid for this queueId. */
    index: number;
    title: string;
    artist: string;
}
export interface SavedQueueSummary { id: string; name: string; tracks: number }
export interface QueuePage {
    queueId: number;
    /** One-based current position, or zero for no current item. */
    position: number;
    offset: number;
    total: number;
    hasNext: boolean;
    items: { title: string; artist: string; occurrenceId?: string | null; reference?: QueueReference | null; catalog: { source: CatalogSource; id: string } | null }[];
}
export interface QueueWindow extends QueuePage {
    trackSequence: number | null;
    /** Indices in the queue, not in this window. */
    currentIndex: number | null;
    previousIndex: number | null;
    nextIndex: number | null;
}
export interface QueueWindowOptions {
    queueId?: number;
    sequence?: number;
    /** 0–16. Defaults to 2. */
    before?: number;
    /** 0–16. Defaults to 5. */
    after?: number;
}
export type QueueItemEdit = { action: 'remove' | 'playNext' };
export interface LyricLine {
    timeMs: number | null;
    endMs: number | null;
    text: string;
    translation: string | null;
    romanization: string | null;
    id?: string;
    songPart?: string;
    kana?: string | null;
    agentId?: string;
    alternateTexts?: { role: string; text: string; language: string | null }[];
    backgroundVocals?: Pick<LyricLine, 'timeMs' | 'endMs' | 'text' | 'translation' | 'words' | 'agentId'>[];
    words: { text: string; startMs: number; endMs: number | null }[];
}

export type SleepTimerAction = 'pause' | 'stop' | 'quit';

export interface SleepTimerStart {
    durationMinutes: number;
    action: SleepTimerAction;
    fadeOut: boolean;
}

export interface SleepTimerStatus {
    isActive: boolean;
    remainingMs: number;
    durationMinutes: number;
    action: SleepTimerAction;
    fadeOutEnabled: boolean;
}

export interface LocalCatalogSummary {
    trackCount: number;
    albumCount: number;
    artistCount: number;
    totalDurationSeconds: number;
}

export interface LocalCatalogAlbum {
    id: string;
    title: string;
    albumArtist: string;
    trackCount: number;
    durationSeconds: number;
    year: number | null;
    addedAt: string | null;
    rating: number | null;
}

export interface LocalCatalogArtist {
    id: string;
    name: string;
    role: 'trackArtist' | 'albumArtist';
    trackCount: number;
    albumCount: number;
}

export interface TrackSearchPage {
    items: CatalogEntry[];
    page: number;
    pageSize: number;
    total: number;
    hasMore: boolean;
}

export type PlaybackSpeedMode = 'Speed' | 'Nightcore' | 'Daycore';

export interface PlaybackSpeed {
    rate: number;
    mode: PlaybackSpeedMode;
}

export interface SegmentLoopStatus {
    trackInstance: string | null;
    available: boolean;
    start: number | null;
    end: number | null;
    enabled: boolean;
}

export type SegmentLoopEdit = { action: 'mark'; point: 'Start' | 'End' }
    | { action: 'move'; point: 'Start' | 'End'; seconds: number }
    | { action: 'toggle' | 'jumpToStart' | 'clear' };

export interface DspGraph {
    /** Supply this revision when applying edits to reject stale graph changes. */
    revision: string;
    filters: { [key: string]: Json }[];
    sequence: string[];
    procedural: { [key: string]: Json };
}

export interface StorageBudget {
    maxEntries: number;
    maxBytes: number;
}

export interface WorkshopRecord {
    value: Json;
    summary: Json;
    revision: number;
}

export interface RecordStorage {
    get(bucket: string, key: string): Promise<WorkshopRecord | null>;
    list(bucket: string, options: { limit: number; before?: number }): Promise<{
        items: { key: string; summary: Json; revision: number }[];
        nextCursor: number | null;
    }>;
    /** Pass null to create only, or an existing revision to conditionally replace it. */
    set(bucket: string, key: string, value: Json, summary: Json, budget: StorageBudget, expectedRevision?: number | null): Promise<{ revision: number }>;
    remove(bucket: string, key: string, expectedRevision?: number | null): Promise<null>;
}

export interface CacheStorage {
    get(bucket: string, key: string): Promise<Json>;
    /** expiresAt is an absolute Unix timestamp in milliseconds. */
    set(bucket: string, key: string, value: Json, budget: StorageBudget & { expiresAt: number; ifAbsent?: boolean }): Promise<boolean>;
    remove(bucket: string, key: string): Promise<null>;
}

export interface WorkshopLyricsCandidate {
    title: string;
    artist: string;
    album?: string;
    durationSeconds?: number;
    /** The provider may recommend one candidate for automatic use. */
    recommended?: boolean;
    review?: {
        score: number;
        reason?: 'similarSearch' | 'incompleteTags' | 'ambiguous' | 'versionConflict' | 'durationMismatch' | null;
        previewLines?: string[];
        durationDeltaSeconds?: number;
        titleScore?: number;
        artistScore?: number;
        versionScore?: number;
        hasWordTiming?: boolean;
    };
    syncedLyrics?: string;
    plainLyrics?: string;
    karaokeLyrics?: string;
    translationLyrics?: string;
    romanizationLyrics?: string;
    instrumental?: boolean;
}

export type LyricsDocumentFormat = 'lrc' | 'ttml' | 'txt';

export interface WorkshopTrackLyrics {
    /** An explicit removal or other protected empty document is not missing. */
    missingLyrics?: boolean;
    canUpgradeWordTiming?: boolean;
    kind: 'empty' | 'plain' | 'synced' | 'instrumental';
    title: string;
    artist: string;
    album: string | null;
    durationSeconds: number | null;
    offsetMs: number;
    provider: 'none' | 'local' | 'manual' | 'remote';
    plainText: string | null;
    syncedText: string | null;
    lines: (Omit<LyricLine, 'timeMs' | 'endMs'> & {
        timeMs: number;
        endMs?: number;
        agentId?: string;
        kana: string | null;
        backgroundVocals?: {
            text: string; timeMs: number; endMs: number | null; agentId?: string;
            translation: string | null; words: LyricLine['words'];
        }[];
    })[];
}

export interface CurrentLyricsState {
    sequence: number | null;
    revision: number;
    /** Whether the current playback session has a lyrics source. The document can still be empty. */
    available: boolean;
}
export interface CurrentLyricsDocument {
    state: CurrentLyricsState;
    document: WorkshopTrackLyrics | null;
}

export interface LyricsTimeline {
    /** Timed, nonblank lines in stable time order, retaining the original line objects. */
    readonly lines: ReadonlyArray<WorkshopTrackLyrics['lines'][number]>;
    readonly offsetMs: number;
    /** Last line started at this playback position, or -1 before the first line. */
    indexAt(positionSeconds: number): number;
    /** Last started line plus bounded neighbours, including simultaneous vocals. */
    windowAt(positionSeconds: number, options?: { before?: number; after?: number }): {
        timeMs: number; index: number; nextInMs: number | null;
        rows: { line: WorkshopTrackLyrics['lines'][number]; index: number; distance: number;
            active: boolean; progress: number; wordIndex: number; wordProgress: number }[];
    };
    /** Playback position with the offset removed, or null for an invalid index. */
    seekSeconds(index: number): number | null;
    /** Relative to a shared anchor. Pass the timeline offset to the stage once. */
    scrollFrames(index: number, options?: { radius?: number; spacing?: number; durationMs?: number;
        inactiveScale?: number; inactiveOpacity?: number; blur?: number;
        easing?: LyricsStageKeyframe['easing'] }): LyricsStageKeyframe[];
}

export type LyricsViewRect = [x: number, y: number, width: number, height: number];

export interface LyricsViewLayout {
    /** Stable across updates to this mounted view. A reopened view gets a new ID. */
    surfaceId?: string;
    target: 'main' | 'desktop' | 'companion' | 'settings';
    /** True when the settings page is mounted in the main lyrics style gallery. */
    inStyleGallery?: true;
    externalPlayback: {
        title: string; artist: string; album: string; playing: boolean; durationMs: number; line: LyricLine | null;
    } | null;
    /** Logical content size. In renderFrames, the full surface size includes the insets. */
    width: number;
    height: number;
    scaleFactor?: number;
    pixelWidth?: number;
    pixelHeight?: number;
    insetTop: number;
    insetBottom: number;
    /** Main surface only. Stable full-window logical coordinates, even while buttons hide. */
    safeArea?: {
        top: number;
        bottom: number;
        backButton: LyricsViewRect;
        cornerControls: LyricsViewRect;
        /** Blank space here can move the window. Null in fullscreen. */
        dragRegion: LyricsViewRect | null;
    };
    /** Whether this contribution requested a background that spans the entire lyrics surface. */
    fullBleed?: boolean;
    fullscreen: boolean;
    focused: boolean;
    /** Coalescing interval for plugin-initiated page invalidation. */
    minRefreshIntervalMs: number;
    visible: boolean;
    reducedMotion: boolean;
    /** Minimum time between frame publications, including fractional milliseconds for rates such as 90 Hz. */
    frameIntervalMs: number | null;
    /** True when the main lyrics background is painted by ECHO. */
    hostBackdrop?: boolean;
    preferences: {
        fontSize: number | null; secondaryFontSize: number | null; romanizationFontSize: number | null;
        lineSpacingPercent: number | null;
        translation: boolean; romanization: boolean; globalOffsetMs: number; correctionEnabled: boolean;
        wordHighlight: boolean; fontFamily: string | null;
    } | null;
    appearance: { accent: number; text: number; muted: number; panel: number; appBg: number; lyricsInk?: number } | null;
    /** Set only for pages declaring ui:system-fonts. Contains family names, not paths. */
    systemFonts: string[] | null;
    bundledFonts: string[];
}

export type LyricsViewPermission = 'clipboard:write' | 'window:fullscreen' | 'audio:dsp-ui' | 'lyrics:import'
    | 'ui:system-fonts' | 'audio:canvas' | 'audio:stereo-telemetry' | 'lyrics:match' | 'audio:analysis-input';

export interface LyricsFrameRequest {
    lyricsView: LyricsViewLayout;
    signal: AbortSignal;
    /** Available when liveViewport is enabled. Subscribe without restarting the renderer. */
    onViewportChanged?(listener: (viewport: LyricsViewLayout) => Awaitable<void>): () => void;
    /** Await each tightly packed top-down BGRA frame before reusing the buffer. Default alphaMode is straight. */
    publish(width: number, height: number, bgra: Uint8Array): Promise<void>;
}

export interface WorkshopLyricsPreset {
    /** Return portable style parameters only. The result is limited to 16 KiB. */
    capture(): Awaitable<Json>;
    apply(request: { settings: Json; signal: AbortSignal }): Awaitable<void>;
}

export interface CoverPalette {
    average: [number, number, number];
    /** Up to four #RRGGBB swatches extracted from the artwork. */
    colors: string[];
}

export type EnrichmentTag = 'Title' | 'Artist' | 'Album' | 'AlbumArtist' | 'Genre' | 'Year' | 'Track' | 'Disc';

export type EnrichmentKind = 'tags' | 'cover' | 'lyrics' | 'lyricsTiming';

export interface EnrichmentTrack {
    id: string;
    title: string;
    artist: string;
    album: string;
    duration: number;
    missingCover: boolean;
    missingLyrics: boolean;
    /** With lyricsTiming, ordinary lyrics eligible for a guarded timing upgrade. */
    canUpgradeWordTiming?: boolean;
    /** Opaque identity for guarded lyrics edits. Available on accessible local lyrics scans. */
    identity?: string;
    instrumental?: boolean;
    missingTags: EnrichmentTag[];
    fileTagsWritable: boolean;
    accessible: boolean;
}

export interface EnrichmentPage {
    tracks: EnrichmentTrack[];
    next: string | null;
    revision?: string;
    removed?: string[];
}

export interface EnrichmentTagChange {
    tags?: [EnrichmentTag, string[]][];
    /** Requires library.enrichment.embeddedLyrics. Writes a missing embedded lyric tag in the same file transaction. */
    lyrics?: WorkshopProviderLyrics;
    coverUrl?: string;
}

export interface EnrichmentTagOutcome {
    fields: (EnrichmentTag | 'Lyrics')[];
    cover: boolean;
    queued: boolean;
    originalSyncError: string | null;
}

export type WorkshopProviderLyrics = Omit<WorkshopLyricsCandidate, 'title' | 'artist' | 'album' | 'durationSeconds' | 'review' | 'recommended'>;

export interface WorkshopNetworkOptions {
    /** Accept, Accept-Language, Content-Type, Referer, Origin and User-Agent. */
    headers?: Record<string, string>;
    /** A UTF-8 body selects POST. Omit to send GET. */
    body?: string;
}

export interface WorkshopNetworkResponse {
    status: number;
    url: string;
    body: string;
}

export interface VersionTrack {
    id: string;
    title: string;
    artist: string;
    album: string | null;
    durationSeconds: number;
    playable: boolean;
    codec: string | null;
    sampleRate: number | null;
    bitDepth: number | null;
    bitrate: number | null;
}

export interface TrackVersions {
    members: { track: VersionTrack; sourceName: string | null }[];
    preferred: string | null;
    suggestions: VersionTrack[];
    manual: boolean;
    preferencePinned: boolean;
    sharedRecording: boolean;
    family: { preferredGroup: string | null; versions: { groupId: string; label: string; track: VersionTrack }[] } | null;
    /** Opaque version used to reject edits to a changed group. */
    revision: string;
}

export type TrackVersionEdit =
    | { action: 'add' | 'remove' | 'prefer'; trackId: string }
    | { action: 'useBestQuality' };

export interface PlaybackBookmark {
    id: string;
    label: string;
    /** Seconds within the track. */
    position: number;
}

export interface SavedSegment {
    id: string;
    track: string;
    name: string;
    title: string;
    artist: string;
    start: number;
    end: number;
    available: boolean;
}

export type SavedSegmentEdit =
    | { action: 'save'; trackId: string; name: string; start: number; end: number }
    | { action: 'rename'; id: string; name: string }
    | { action: 'relink'; id: string; trackId: string }
    | { action: 'remove'; id: string };

export interface TrackMenuTarget {
    id: string;
    source: CatalogSource;
    title: string;
    artist: string;
    album: string | null;
    durationSeconds: number;
}

export type PlayerBarIcon = 'listMusic' | 'bookmark' | 'heart' | 'radio' | 'clock' | 'star';

export type PlayerBarItem =
    | { type: 'track' | 'previous' | 'playPause' | 'next' | 'seek' | 'like'
        | 'lyrics' | 'queue' | 'volume' | 'connect' | 'spacer' }
    | { type: 'action'; id: string };

export interface PlayerBarGroups {
    left: readonly PlayerBarItem[];
    /** Anchored to the center of the available main player bar. */
    center: readonly PlayerBarItem[];
    right: readonly PlayerBarItem[];
}

export type LyricsPlayerBarItem =
    | { type: 'track' | 'previous' | 'playPause' | 'next' | 'seek' | 'like' | 'queue'
        | 'spacer' | 'playbackMode' | 'time' | 'volumeSlider' | 'desktopLyrics' | 'lyricsSettings' }
    | { type: 'action'; id: string };

export interface LyricsBarGroups {
    left: readonly LyricsPlayerBarItem[];
    /** Anchored to the window center, independently of the side groups' widths. */
    center: readonly LyricsPlayerBarItem[];
    right: readonly LyricsPlayerBarItem[];
}

export interface LyricsBarSliderStyle {
    /** Track thickness in logical pixels, 1–8. Defaults to 3. */
    thickness?: number;
    /** Hover/drag thumb diameter in logical pixels, 0–16. Defaults to 9. */
    thumbSize?: number;
    /** RGB integers in 0xRRGGBB format. */
    track?: number;
    fill?: number;
    thumb?: number;
}

export interface LyricsBarAppearance {
    /** Use 'cover' for live colors. It replaces the background, foreground and slider colors. */
    colorSource?: 'fixed' | 'cover';
    /** 'hoverFocus' adds an expandable, keyboard-accessible mute/restore button and volume slider. */
    volumeBehavior?: 'inline' | 'hoverFocus';
    /** Expanded height in logical pixels, 36–160. Defaults to 56. */
    height?: number;
    /** Shared slide duration, 0–1000 ms. Defaults to 220. */
    durationMs?: number;
    /** Wait after pointer exit, 0–5000 ms. Defaults to 280. */
    hideDelayMs?: number;
    /** Bottom approach distance in logical pixels, 12–160. Defaults to 48. */
    approach?: number;
    /** Background in 0xRRGGBBAA format. */
    background?: number;
    /** Control ink and optional shadow in 0xRRGGBB format. */
    foreground?: number;
    shadow?: number;
    seek?: LyricsBarSliderStyle;
    volume?: LyricsBarSliderStyle;
}

export interface SurfaceActionResult {
    /** Page registered by this plugin. */
    page?: string;
    /** Message of up to 512 UTF-8 bytes. */
    notice?: string;
}

export type WorkshopEventName = 'playback.changed'|'playback.trackChanged'|'queue.changed'|'library.changed'
    |'audio.analysis'|'library.likedChanged'|'sleepTimer.tick'|'queue.saved.changed'|'artwork.artistChanged'
    |'audio.signalPathChanged'|'lyrics.changed'|'playback.clock'|'artwork.paletteChanged'
    |'playback.transportChanged'|'artwork.currentChanged';
export interface WorkshopJobOptions {
    needs?:string[]; runOnStart?:boolean; intervalMs?:number; timeoutMs?:number; retries?:number;
}
export type WorkshopCalendarOptions = Omit<WorkshopJobOptions,'intervalMs'|'runOnStart'> & {
    /** Bump to discard the previous schedule and checkpoints. */
    revision?:number;
} & ({at:number;daily?:never;weekdays?:never} | {daily:string;weekdays?:number[];at?:never});
export interface WorkshopScheduledTrigger extends WorkshopJobTrigger {
    /** Epoch milliseconds of the due occurrence, null for a manual run. */
    scheduledFor:number|null;
    /** Await sequentially. Keep results JSON serializable and writes idempotent. */
    step<T extends Json>(name:string, run:()=>Awaitable<T>):Promise<T>;
}
export interface WorkshopMessageTrigger extends WorkshopJobTrigger {
    topic:string; callerPluginId:string; reason:'event'; value:Json;
}
export interface WorkshopJobTrigger {
    reason:'start'|'manual'|'event'|'timer'; signal:AbortSignal; attempt:number; event?:WorkshopEventName; value?:Json;
}
export interface WorkshopJobStatus {
    id:string; status:'idle'|'running'|'queued'|'paused'|'failed'|'cancelling'|'blocked';
    runs:number; failures:number; skipped:number; pending:boolean; lastMs?:number; error?:string|null;
    calendar?:{nextAt:number|null;failed:boolean;completedSteps:string[]};
    topic?:string;
    needs:string[]; reason?:WorkshopJobTrigger['reason']; intervalMs?:number; event?:WorkshopEventName;
}
export interface WorkshopDependency {
    id:string; service:string; major:number; provider?:string; optional:boolean;
    status:'unknown'|'ready'|'missing'|'ambiguous'; target:string|null;
}
export interface WorkshopRuntimeReport {
    hooks:{name:string;count:number}[];
    pluginId:string; events:string[]; pending:number; pages:string[]; commands:string[]; activeInvocations:number;
    tasks:WorkshopJobStatus[]; dependencies:WorkshopDependency[]; trace:{at:number;kind:string;id:string}[];
}
type WorkshopChild = WorkshopNode | WorkshopNode[] | null | undefined | false;
type WorkshopNodeOptions<T extends WorkshopNode['type'], K extends string = never> =
    Partial<Omit<Extract<WorkshopNode,{type:T}>,'type'|K>>;
export interface WorkshopUI {
    text(value:string|number,role?:WorkshopTextNode['role'],options?:WorkshopNodeOptions<'text','text'|'role'>):WorkshopTextNode;
    button(label:string,method:string,input?:Json,options?:WorkshopNodeOptions<'button','action'>):WorkshopNode;
    field(id:string,options?:WorkshopNodeOptions<'field','id'>):WorkshopNode;
    icon(glyph:WorkshopGlyph,options?:WorkshopNodeOptions<'icon','glyph'>):WorkshopNode;
    image(image:string,height:number,options?:WorkshopNodeOptions<'image','height'|'image'>):WorkshopImageNode;
    row(style:WorkshopBoxStyle,...nodes:WorkshopChild[]):WorkshopNode;
    column(style:WorkshopBoxStyle,...nodes:WorkshopChild[]):WorkshopNode;
    toolbar(...nodes:WorkshopChild[]):WorkshopNode;
    group(title:string,...nodes:WorkshopChild[]):WorkshopNode;
    stat(label:string,value:string|number):WorkshopNode;
    line(title:string,detail?:string|null,...actions:WorkshopChild[]):WorkshopNode;
    link(page:string,label:string,icon?:WorkshopGlyph):WorkshopNode;
    app(page:string,player?:boolean):WorkshopNode;
    panel(page:string,left?:boolean):WorkshopNode;
    page(title:string,key:string,layout:WorkshopLayout,fields?:WorkshopField[]):WorkshopPage;
    list<T>(items:T[],render:(item:T,index:number)=>WorkshopNode):NonNullable<WorkshopLayout['grid']>;
    component<P>(render:(props:P,children:WorkshopNode[])=>WorkshopNode):(props:P,...nodes:WorkshopChild[])=>WorkshopNode;
}

export type WorkspaceRoute = 'home'|'history'|'library'|'folders'|'bands'|'genres'|'mv'|'queue'|'dsp'|'listen'|'online'|'workshop'|'settings'|'other';
export type WorkspaceTarget = 'home'|'history'|'songs'|'albums'|'artists'|'playlists'|'folders'|'bands'|'genres'|'queue';
export type WorkspaceShortcut = 'key.queue'|'key.home'|'key.library'|'key.albums'|'key.artists'|'key.playlists'|'key.folders'|'key.history'|'key.genres'|'key.search'|'key.liked'|'key.online'|'key.radio'|'key.locate'|'key.filter'|'key.sort';
export type WorkspaceComponent = 'artist.hero'|'artist.tabs'|'album.hero'|'album.toolbar'|'playlist.hero'|'playlist.toolbar'|'track.hero'|'genre.hero'|'folder.hero'|'folder.toolbar'|'library.header'|'library.results'|'home'|'history'|'queue'|'folders'|'genres'|'bands'|'library'|'listen'|'mv'|'online'|'home.hero'|'home.overview'|'home.recent'|'home.discovery'|'home.insights'|'home.progress'|'home.explore'|'history.header'|'history.stats'|'history.ranks'|'artist.intro'|'artist.listening'|'artist.relationships'|'artist.collaborations'|'artist.tracks'|'artist.concerts'|'album.actions'|'genre.details'|'track.details'|'track'|'radio.history';
export type WorkspaceNavigation = Readonly<{route:WorkspaceRoute;reason:'ready'|'navigation'|'redirect';target:WorkspaceTarget|WorkspaceShortcut|null}>;
export type WorkspaceToolOptions = {title:string;routes?:WorkspaceRoute[]} & (
    {mode:'page'|'app';page:string} | {mode:'panel';page:string;left?:boolean}
    | {mode:'decorate';target:WorkspaceComponent;routes?:never;decoration:
        {hidden:true} | {hidden?:false;padding?:number;radius?:number;border?:number;background?:number}}
    | {mode:'component';target:WorkspaceComponent;edge:'before'|'after'|'replace'|'overlay';page:string;height?:number;routes?:never}
    | {mode:'header'|'footer';page:string;height?:number}
    | {mode:'shortcut';page:string;target:WorkspaceShortcut;routes?:never}
    | {mode:'replace';page:string;target:WorkspaceTarget;routes?:never});
export interface WorkshopWorkspace {
    components(): readonly WorkspaceComponent[];
    shortcuts(): readonly WorkspaceShortcut[];
    register(id:string,options:{title:string;mode:'handler';target:WorkspaceShortcut},
        run:(ctx:{target:WorkspaceShortcut;route:WorkspaceRoute;signal:AbortSignal})=>Awaitable<string|void>):void;
    register(id:string,options:WorkspaceToolOptions):void;
    register(id:string,options:{title:string;mode:'action';routes?:WorkspaceRoute[]},
        run:(ctx:{route:WorkspaceRoute;signal:AbortSignal})=>Awaitable<string|void>):void;
    onNavigate(callback:(event:WorkspaceNavigation)=>Awaitable<void>):()=>void;
    current():WorkspaceNavigation|null;
}
export type WorkshopHookKind='host'|'command'|'action'|'filter';
export type WorkshopHookDecision={op:'pass'}|{op:'replace'|'return';value:Json};
export type WorkshopHookRequest=Readonly<{kind:WorkshopHookKind;name:string;input:Json|undefined;signal?:AbortSignal;callerPluginId?:string}>;
export interface WorkshopContext {
    readonly workspace:WorkshopWorkspace;
    readonly hooks:{
        provide(name:string,major:number,options:{from:string},handler:(input:Json,meta:{callerPluginId:string;signal:AbortSignal})=>Awaitable<WorkshopHookDecision>):void;
        connect(kind:WorkshopHookKind,name:string,endpoint:{provider:string;hook:string;major:number}):void;
        filter(name:string,input:Json,signal?:AbortSignal):Promise<Json>;
        use(kind:WorkshopHookKind,name:string,handler:(request:WorkshopHookRequest,next:(replacement?:Json)=>Promise<unknown>)=>unknown):void;
    };
    readonly ui:WorkshopUI;
    readonly tasks:{
        register(id:string,options:WorkshopJobOptions,run:(trigger:WorkshopJobTrigger)=>Awaitable<void>):void;
        schedule(id:string,options:WorkshopCalendarOptions,run:(trigger:WorkshopScheduledTrigger)=>Awaitable<void>):void;
        flush():Promise<void>;
        onChanged(listener:(jobs:WorkshopJobStatus[])=>Awaitable<void>):()=>void;
        list():WorkshopJobStatus[];
        run(id:string):void;
        pause(id:string):void;
        resume(id:string):void;
        cancel(id:string):void;
    };
    readonly automation:{
        onMessage(topic:string,major:number,id:string,options:Omit<WorkshopJobOptions,'intervalMs'|'runOnStart'> & {
            from:string; debounceMs?:number; when?:(value:Json)=>boolean;
        },run:(trigger:WorkshopMessageTrigger)=>Awaitable<void>):void;
        on(event:WorkshopEventName,id:string,options:WorkshopJobOptions & {
            initial?:boolean; debounceMs?:number; when?:(value:Json)=>boolean;
        },run:(trigger:WorkshopJobTrigger)=>Awaitable<void>):void;
    };
    readonly dependencies:{
        declare(id:string,options:{service:string;major:number;provider?:string;optional?:boolean}):void;
        list():WorkshopDependency[];
        refresh():Promise<WorkshopDependency[]>;
        call(id:string,input:Json):Promise<Json>;
    };
    readonly bus:{
        on(topic:string,major:number,handler:(value:Json,meta:{callerPluginId:string;signal:AbortSignal})=>Awaitable<void>):void;
        publish(topic:string,major:number,value:Json):Promise<{pluginId:string;delivered:boolean}[]>;
    };
    readonly inspector:{
        snapshot():WorkshopRuntimeReport;
        register(pageId?:string):void;
    };
    readonly compute: {
        /** Runs echo_process(float* data, unsigned count) in a separate CUDA worker process. */
        getCudaStatus(options?: { signal?: AbortSignal }): Promise<{
            available: boolean; deviceName: string | null; reason: string | null;
        }>;
        runCuda(ptx: string, input: Float32Array, options?: { signal?: AbortSignal }): Promise<Float32Array>;
        convertAudio<F extends 'pcm' | 'dsf'>(request: { format: F; sourceRate: number; factor: number; channels: 1 | 2 },
            input: Float32Array, options?: { signal?: AbortSignal }): Promise<{
            data: F extends 'pcm' ? Float32Array : Uint8Array; firBackend: 'cuda' | 'cpu'; fallbackReason: string | null;
        }>;
    };
    readonly pluginId: string;
    readonly contentRoot: string;
    readonly dataRoot: string;
    hostInvoke(method: 'host.describe'): Promise<HostDescription>;
    /** Local Workshop page actions only. Index a user-picked song in place. Null on cancel. */
    hostInvoke(method: 'files.importAudio'): Promise<CatalogEntry | null>;
    /** Page actions only. The user chooses a JSON destination. */
    hostInvoke(method:'files.exportJson', input:{suggestedName:string;data:Record<string,Json>}):Promise<{saved:boolean}>;
    /** From a page action, offer a UTF-8 CSV in dataRoot named .export-<UUID> to the native save dialog. */
    hostInvoke(method:'files.exportCsv', input:{suggestedName:string;temporary:string}):Promise<{saved:boolean}>;
    /** Opens a native picker from a page action. Reads one JSON object up to 2 MiB. Null on cancel. */
    hostInvoke(method: 'files.importJson'): Promise<Record<string, Json> | null>;
    hostInvoke(method: string, input?: Json): Promise<Json>;
    onEvent(listener: (event: string, value: Json) => Awaitable<void>): () => void;
    readonly storage: {
        readonly records: RecordStorage;
        readonly cache: CacheStorage;
        get(key: string): Promise<Json>;
        set(key: string, value: Json): Promise<void>;
        remove(key: string): Promise<void>;
    };
    readonly credentials: {
        get(key: string): Promise<string | null>;
        set(key: string, value: string): Promise<null>;
        remove(key: string): Promise<null>;
    };
    readonly network: {
        /** Public HTTPS, same-host redirects, ECHO proxy and offline policy. */
        request(url: string, options?: WorkshopNetworkOptions): Promise<WorkshopNetworkResponse>;
    };
    readonly podcasts: {
        registerDirectory(id: string, descriptor: Descriptor, search: (request: {
            query: string; limit: number; signal: AbortSignal;
        }) => Awaitable<{ title: string; author?: string; feedUrl: string }[]>): void;
    };
    readonly lyrics: {
        providers(): Promise<{ plugin: string; provider: string; title: string }[]>;
        /** Requires lyrics:match. The default lookup selects another enabled provider. */
        search(track: LyricsSearchTrack, source?: { plugin: string; provider: string }): Promise<ProviderLyricsMatch[]>;
        applyProvider(target: { trackId: string }, lyrics: WorkshopProviderLyrics | ProviderLyricsMatch): Promise<WorkshopTrackLyrics>;
        applyProvider(target: { expectedSequence: number }, lyrics: WorkshopProviderLyrics | ProviderLyricsMatch): Promise<null>;
        editCurrent(expectedSequence: number, edit: CurrentLyricsEdit): Promise<null>;
        /** Converts document text to stage runs while preserving spaces and punctuation. */
        stageRuns(line: Pick<LyricLine, 'text'> & Partial<Pick<LyricLine, 'words' | 'timeMs' | 'endMs'>>): LyricsStageRun[];
        /** Available with lyrics.timeline. Rebuild when the document or offset changes. */
        createTimeline(document: WorkshopTrackLyrics | null, options?: { extraOffsetMs?: number }): LyricsTimeline;
        /** Enable title and artist matching. Defaults to false for plugins with audio sources. */
        registerProvider(id: string, descriptor: Descriptor & { matching?: boolean; ranked?: boolean }, lookup: (request: {
            track: { trackId: string | null; title: string; artist: string; album: string | null; durationSeconds: number | null };
            signal: AbortSignal;
            automatic: boolean;
            /** Source requested a lookup by its stable track ID. */
            exact: boolean;
            threshold?: number;
            preview?: (lines: LyricLine[]) => void;
        }) => Awaitable<WorkshopLyricsCandidate[]>): void;
        get(trackId?: string): Promise<WorkshopTrackLyrics | null>;
        /** Read the current document, optionally rejecting a stale sequence or revision. */
        getCurrent(expected?: { sequence?: number; revision?: number }): Promise<CurrentLyricsDocument>;
        matchCurrent(sequence: number, source: { plugin: string; provider: string }): Promise<{ matched: boolean }>;
        onChanged(listener: (state: CurrentLyricsState) => Awaitable<void>): () => void;
        /** Saves a provider result only while the track has no lyrics or explicit edit. */
        fillMissing(trackId: string, lyrics: WorkshopProviderLyrics): Promise<null>;
        /** Requires lyrics.upgradeWordTiming. Rechecks both documents before saving. */
        upgradeWordTiming(trackId: string, lyrics: WorkshopProviderLyrics): Promise<null>;
        /** Local track identity and permission to fill or upgrade. An inconclusive read rejects. */
        inspectCompletion(trackId: string, upgrade?: boolean): Promise<{
            identity: string; title: string; artist: string; album: string | null; duration: number; allowed: boolean;
        }>;
        /** Reuse the same token on retry. Undo only if the saved document is still current. */
        revise(request: { trackId: string; token: string; identity: string } & (
            { undo: true } | { lyrics: WorkshopProviderLyrics; upgrade?: boolean; manual?: boolean; requireWords?: boolean }
        )): Promise<null>;
        applyCustom(trackId: string, text: string, format?: LyricsDocumentFormat): Promise<WorkshopTrackLyrics>;
        setOffset(trackId: string, offsetMs: number): Promise<WorkshopTrackLyrics>;
        setCurrentOffset(offsetMs: number): Promise<WorkshopTrackLyrics>;
        markInstrumental(trackId: string): Promise<WorkshopTrackLyrics>;
        clearOverride(trackId: string): Promise<null>;
    };
    readonly sleepTimer: {
        getStatus(): Promise<SleepTimerStatus>;
        /** Duration is a whole number of minutes from 1 to 720. */
        start(input: SleepTimerStart): Promise<SleepTimerStatus>;
        cancel(): Promise<SleepTimerStatus>;
        onTick(listener: (event: { remainingMs: number }) => Awaitable<void>): () => void;
    };
    readonly media: { current(): Promise<CurrentMedia | null> };
    readonly home: {
        overview(source?: CatalogSource): Promise<HomeOverview>;
        activity(source?: CatalogSource): Promise<HomeActivity>;
        sections(options?: { source?: CatalogSource; year?: number; refresh?: boolean }): Promise<HomeSections>;
        daily(source?: CatalogSource): Promise<DailyTrack[]>;
        year(year: number, source?: CatalogSource): Promise<CatalogEntry[]>;
        sample(source?: CatalogSource): Promise<CatalogEntry[]>;
        recommendations(source?: CatalogSource): Promise<CatalogEntry[]>;
        excludeTrack(id: string, source?: CatalogSource): Promise<null>;
    };
    readonly library: {
        listeningMix(recipe: 'Balanced' | 'Favorites' | 'Discovery', exclude?: string): Promise<CatalogEntry[]>;
        searchLyricLines(query: string, after?: number): Promise<{
            hits: { entry: CatalogEntry; line: string; timeMs: number | null; trackOffsetMs: number }[]; next: number | null;
        }>;
        readonly enrichment: {
            /**
             * Checks up to 128 local tracks from an exclusive cursor. With library.enrichment.scanKinds,
             * `kinds` limits the checks; kinds left out are reported as not missing.
             */
            scan(after?: string | null, options?: { kinds?: EnrichmentKind[]; changesSince?: string }): Promise<EnrichmentPage>;
            /** Fills empty file tags, or embeds a cover if the track lacks one. */
            fillTags(trackId: string, change: EnrichmentTagChange): Promise<EnrichmentTagOutcome>;
        };
        onChanged(listener: (event: LibraryChange) => Awaitable<void>): () => void;
        onFavoritesChanged(listener: (event: LibraryChange) => Awaitable<void>): () => void;
        query(options?: CatalogQuery): Promise<CatalogPage>;
        track(id: string, source?: CatalogSource): Promise<CatalogEntry>;
        /** Native local Workshop only. No single file for CUE tracks or offline fixtures. */
        localAudioFile(id: string, source?: CatalogSource): Promise<string | null>;
        summary(): Promise<LocalCatalogSummary>;
        album(id: string): Promise<LocalCatalogAlbum | null>;
        albumForTrack(trackId: string): Promise<LocalCatalogAlbum | null>;
        /** Up to 12 other catalog albums by the album artist. */
        relatedAlbums(id: string, source?: CatalogSource): Promise<CatalogEntry[]>;
        albumVersions(id: string, source?: CatalogSource): Promise<AlbumVersions>;
        /** Up to 24 similar tracks, ranked using the Local catalog. */
        similarLocalTracks(id: string): Promise<CatalogEntry[]>;
        artist(id: string): Promise<LocalCatalogArtist | null>;
        /** Resolves a name using the catalog's artist identity rules. */
        artistByName(name: string, source?: CatalogSource): Promise<CatalogEntry | null>;
        /** Looks up roles by the credited name. */
        artistCredits(name: string, source?: CatalogSource): Promise<MusicCreditRelation[]>;
        albumCredits(id: string, source?: CatalogSource): Promise<AlbumCredits>;
        /** Reads the artist names of a local track. */
        trackArtistCredits(id: string): Promise<TrackArtistCredits>;
        albumFavoriteStates(ids: string[]): Promise<Record<string, boolean>>;
        /** Searches all candidates. A smart playlist's saved result limit does not cap search pages. */
        searchTracks(rules: SmartRules, page?: { page?: number; pageSize?: number }): Promise<TrackSearchPage>;
        /** Returns found local tracks in input order, with duplicates removed. */
        tracksByIds(ids: string[]): Promise<CatalogEntry[]>;
        /** Recorded local catalog skips and the latest skip's UTC timestamp. */
        trackSkipStats(id: string): Promise<{ skipCount: number; lastSkippedAt: string | null }>;
        trackVersions(id: string, source?: CatalogSource): Promise<TrackVersions>;
        /** Edit the current version group of a local track. */
        editTrackVersions(id: string, revision: string, edit: TrackVersionEdit): Promise<null>;
        /** Tracks in the order used for linked playback. */
        linkedTracks(id: string, source?: CatalogSource): Promise<VersionTrack[]>;
        albums(options?: CatalogPageOptions): Promise<CatalogPage>;
        albumTracks(id: string, options?: CatalogPageOptions): Promise<CatalogPage>;
        artists(options?: CatalogPageOptions): Promise<CatalogPage>;
        artistTracks(id: string, options?: CatalogPageOptions): Promise<CatalogPage>;
        artistAlbums(id: string, options?: CatalogPageOptions): Promise<CatalogPage>;
        folderRoots(source?: CatalogSource): Promise<{ value: string; label: string }[]>;
        folderChildren(root: string, options?: { source?: CatalogSource; parent?: string; after?: string | null; includeSummary?: boolean }): Promise<FolderChildren>;
        setAlbumRating(id: string, rating: 1 | 2 | 3 | 4 | 5 | null): Promise<null>;
        albumDetails(id: string, source?: CatalogSource): Promise<AlbumDetails>;
        artistDetails(id: string, source?: CatalogSource): Promise<ArtistDetails>;
        genres(options?: GenreQuery): Promise<GenrePage>;
        genreAlbums(id: string, options?: CatalogPageOptions): Promise<CatalogPage>;
        genreTracks(id: string, options?: CatalogPageOptions): Promise<CatalogPage>;
        facets(facet: BrowseFacet, source?: CatalogSource): Promise<{ value: string; label: string }[]>;
        likedTracks(options?: CatalogPageOptions): Promise<CatalogPage>;
        likedAlbums(options?: CatalogPageOptions): Promise<CatalogPage>;
        playlists(options?: CatalogPageOptions): Promise<CatalogPage>;
        playlistTracks(id: string, options?: { source?: CatalogSource; page?: number }): Promise<CatalogPage>;
        playlistItems(id: string, options?: { page?: number; pageSize?: number }): Promise<PlaylistItemPage>;
        playlistSummary(id: string): Promise<PlaylistSummary>;
        playlistSummaries(options?: { page?: number; pageSize?: number; search?: string }): Promise<PlaylistSummaryPage>;
        /** Returns up to four stored occurrences per page, starting at page 1. */
        findTrackInPlaylists(trackId: string, options?: { page?: number; groupId?: string }): Promise<PlaylistMembershipPage>;
        /** The default duplicate policy reports conflicts before writing. */
        appendPlaylistTracks(id: string, trackIds: string[], duplicates?: PlaylistAppendPolicy): Promise<PlaylistAppendResult>;
        /** Transfers matched occurrence IDs between local manual playlists. A move returns an ID for recovery. */
        transferPlaylistItems(id: string, targetId: string, itemIds: string[], mode?: 'copy' | 'move'): Promise<{ recoveryId: string | null }>;
        playlistGroups(options?: { page?: number; playlistId?: string }): Promise<PlaylistGroupPage>;
        /** A null group ID lists ungrouped playlists. */
        playlistsInGroup(groupId: string | null, options?: { page?: number; search?: string }): Promise<CatalogPage>;
        editPlaylistGroup(change: PlaylistGroupEdit): Promise<null>;
        createPlaylistWithDetails(details: { title: string; description?: string }): Promise<PlaylistSummary>;
        prependPlaylistTracks(id: string, trackIds: string[]): Promise<PlaylistItem[]>;
        removePlaylistItems(id: string, itemIds: string[]): Promise<{ affectedCount: number; recoveryId: string }>;
        playPlaylist(id: string, options?: { source?: CatalogSource; trackId?: string }): Promise<null>;
        queuePlaylist(id: string, options?: { source?: CatalogSource }): Promise<null>;
        createPlaylist(title: string, tracks?: string[]): Promise<{ id: string }>;
        renamePlaylist(id: string, title: string): Promise<null>;
        updatePlaylist(id: string, change: PlaylistPatch): Promise<null>;
        /** Move a song to a one-based position in a manually ordered local playlist. */
        movePlaylistTrack(id: string, trackId: string, position: number): Promise<null>;
        /** Move a playlist item to a zero-based position in the stored order. */
        movePlaylistItem(id: string, itemId: string, position: number): Promise<null>;
        /** Archive a local playlist so the user can recover it later. */
        archivePlaylist(id: string): Promise<null>;
        playlistRecovery(page?: number): Promise<WorkshopPageResult<PlaylistRecoveryEntry>>;
        restorePlaylistRecovery(entry: Pick<PlaylistRecoveryEntry, 'kind' | 'id'>): Promise<null>;
        setPlaylistTracks(id: string, tracks: string[], present: boolean): Promise<null>;
        setLiked(id: string, liked: boolean): Promise<null>;
        toggleTrackLiked(id: string): Promise<{ trackId: string; liked: boolean }>;
        toggleAlbumLiked(id: string): Promise<{ albumId: string; liked: boolean }>;
        /** Move a favorite track to a zero-based position in the stored order. */
        moveLikedTrack(id: string, position: number): Promise<null>;
        /** Update a batch of up to 256 track IDs together. */
        setTracksLiked(ids: string[], liked: boolean): Promise<null>;
        /** Return a Boolean for each of up to 200 track IDs. */
        trackFavoriteStates(ids: string[]): Promise<Record<string, boolean>>;
        setArtistFavorite(id: string, favorite: boolean): Promise<null>;
        setAlbumLiked(id: string, liked: boolean, source?: CatalogSource): Promise<null>;
        readonly tags: {
            list(options?: { page?: number; target?: PersonalTagTarget }): Promise<WorkshopPageResult<PersonalTag>>;
            items(id: string, kind: PersonalTagKind, page?: number): Promise<WorkshopPageResult<PersonalTagItem>>;
            mixedItems(id: string, page?: number): Promise<{
                items: PersonalTagItem[];
                page: number;
                pageSize: number;
                total: number;
                hasMore: boolean;
            }>;
            change(edit: PersonalTagEdit): Promise<{ id: string } | null>;
        };
        readonly smart: {
            rules(id: string, source?: CatalogSource): Promise<SmartRules>;
            preview(rules: SmartRules, page?: number): Promise<CatalogPage>;
            previewSummary(rules: SmartRules): Promise<SmartPreviewSummary>;
            create(title: string, rules: SmartRules): Promise<{ id: string }>;
            update(id: string, title: string, rules: SmartRules): Promise<{ id: string }>;
            freeze(id: string, options?: { title?: string }): Promise<{ id: string; title: string; count: number }>;
        };
    };
    readonly artwork: {
        previewUrl(url: string): Promise<WorkshopArtwork | null>;
        track(id: string, source?: CatalogSource): Promise<WorkshopArtwork | null>;
        album(id: string, source?: CatalogSource): Promise<WorkshopArtwork | null>;
        /** Returns a saved artist portrait, or null if the artist has none. */
        artist(id: string, source?: CatalogSource): Promise<WorkshopArtwork | null>;
        onArtistChanged(listener: (change: { revision: string }) => Awaitable<void>): () => void;
        /** Register during activate. The host requests portraits for artists missing one. */
        registerArtistProvider(id: string, options: { title: string }, lookup: (input: {
            artist: { id: string; name: string; source: CatalogSource };
            signal: AbortSignal;
        }) => Awaitable<({ artistName: string } & (
            { imageUrl: string; dataUrl?: never } | { dataUrl: string; imageUrl?: never }
        )) | null>): void;
        /** Pass CurrentTrack.sequence to reject a result after a track change. */
        current(sequence?: number): Promise<WorkshopArtwork | null>;
        /** Returns the current cover's average RGB without transferring the artwork image. */
        getPalette(sequence?: number): Promise<CoverPalette | null>;
        onPaletteChanged(listener: (event: { sequence: number | null; palette: CoverPalette | null }) => Awaitable<void>): () => void;
        /** Runs when the current cover source changes, including while paused. Query artwork.current with the supplied sequence. */
        onCurrentChanged(listener: (event: { sequence: number | null; available: boolean }) => Awaitable<void>): () => void;
    };
    readonly history: {
        list(options?: HistoryQuery): Promise<HistoryPage>;
        review(options?: HistoryReviewQuery): Promise<HistoryReview>;
    };
    readonly playback: {
        readonly bookmarks: {
            list(id: string, source?: CatalogSource): Promise<PlaybackBookmark[]>;
            add(sequence: number): Promise<PlaybackBookmark[]>;
            jump(sequence: number, bookmarkId: string): Promise<PlaybackBookmark[]>;
            rename(track: { id: string; source?: CatalogSource }, bookmarkId: string, label: string): Promise<PlaybackBookmark[]>;
            remove(track: { id: string; source?: CatalogSource }, bookmarkId: string): Promise<PlaybackBookmark[]>;
        };
        readonly savedSegments: {
            list(options?: { page?: number; search?: string }): Promise<{ items: SavedSegment[]; page: number; total: number }>;
            edit(edit: SavedSegmentEdit): Promise<null>;
            play(id: string): Promise<null>;
        };
        onChanged(listener: (state: PlaybackSnapshot) => Awaitable<void>): () => void;
        onTrackChanged(listener: (track: CurrentTrack | null) => Awaitable<void>): () => void;
        /** Initial clock sample and changed samples at up to 20 Hz. Keep the callback lightweight. */
        onClock(listener: (clock: PlaybackClock) => Awaitable<void>): () => void;
        /** Initial state followed by transport changes. Position ticks use onClock. */
        onTransportChanged(listener: (state: PlaybackTransport) => Awaitable<void>): () => void;
        get(): Promise<PlaybackSnapshot>;
        getClock(): Promise<PlaybackClock>;
        getTransport(): Promise<{ state: PlaybackTransport; clock: PlaybackClock }>;
        /** Seeks only while sequence still identifies the current, seekable track. */
        seekTrack(sequence: number, seconds: number): Promise<null>;
        seekTrackBy(sequence: number, seconds: number): Promise<null>;
        getMusicMetadata(sequence: number): Promise<MusicMetadata | null>;
        getCurrentTrack(): Promise<CurrentTrack | null>;
        getRate(): Promise<number>;
        getSpeed(): Promise<PlaybackSpeed>;
        setSpeed(rate: number, mode: PlaybackSpeedMode): Promise<PlaybackSpeed>;
        getSegmentLoop(): Promise<SegmentLoopStatus>;
        editSegmentLoop(trackInstance: string, edit: SegmentLoopEdit): Promise<SegmentLoopStatus>;
        setRate(rate: number): Promise<number>;
        control(command: PlaybackCommand): Promise<null>;
        toggle(): Promise<null>;
        pause(): Promise<null>;
        resume(): Promise<null>;
        stop(): Promise<null>;
        previous(): Promise<null>;
        next(): Promise<null>;
        seek(seconds: number): Promise<null>;
        setVolume(volume: number): Promise<null>;
        setMode(mode: PlaybackMode): Promise<null>;
        seekBy(seconds: number): Promise<null>;
        setShuffle(enabled: boolean): Promise<null>;
        toggleShuffle(): Promise<null>;
        setRepeat(mode: RepeatMode): Promise<null>;
        cycleRepeat(): Promise<null>;
        getLyrics(): Promise<{ lines: LyricLine[]; trackOffsetMs: number }>;
    };
    readonly audio: {
        readonly vst3: {
            getStatus(): Promise<{
                available: boolean;
                name: string | null;
                bypassed: boolean;
                formatReady: boolean;
                editorOpen: boolean;
                sampleRate?: number;
                effects?: Array<{
                    id: number;
                    classId: string;
                    name: string;
                    bypassed: boolean;
                    formatReady: boolean;
                    editorOpen: boolean;
                    latencySamples: number;
                    error: string | null;
                }>;
            }>;
        };
        readonly canvas: {
            /** Start current-track analysis for up to 4096 buckets. Release the handle when done. */
            start(options: { sequence: number; buckets?: number; spectrogram?: boolean }): Promise<{ id: string }>;
            /** Requires audio:analysis-input. Provides the current local or authorized cached file and its source range. */
            analysisInput(sequence: number): Promise<{
                file: string; decoder: string | null; startSeconds: number; endSeconds: number | null;
            } | null>;
            /** Current source provider only. Register a complete file relative to the plugin's data directory. */
            registerCachedAsset(sequence: number, relativePath: string): Promise<null>;
            status(id: string): Promise<CanvasStatus>;
            release(id: string): Promise<null>;
        };
        readonly visualization: {
            /** Open a native subscription. Poll no faster than the returned intervalMs. */
            open(options?: AudioVisualizationOptions): Promise<{ id: string; intervalMs: number; sequence: number }>;
            read(id: string): Promise<AudioVisualizationFrame>;
            close(id: string): Promise<null>;
        };
        getSignalPath(): Promise<AudioSignalPath>;
        /** Receives the latest snapshot when subscribed, then only on changes. */
        onSignalPathChanged(listener: (path: AudioSignalPath) => Awaitable<void>): () => void;
        /** Latest local playback analysis, or null while no current frame is available. */
        onAnalysis(listener: (frame: AudioAnalysisFrame | null) => Awaitable<void>): () => void;
        getAnalysis(): Promise<AudioAnalysisFrame | null>;
        /** Requires ECHO Pro DSP. Use getGraph to obtain the current revision. */
        readonly dsp: {
            getGraph(): Promise<DspGraph>;
            applyGraph(graph: DspGraph): Promise<DspGraph>;
            getRackOrder(): Promise<string[]>;
            setRackOrder(order: string[]): Promise<string[]>;
        };
        readonly output: {
            getStatus(): Promise<AudioOutputStatus>;
            listDevices(): Promise<AudioOutputDevice[]>;
            /** Apply a local route change and return the accepted configuration. */
            setOutput(change: AudioOutputChange): Promise<ConfiguredAudioOutput>;
            setComputeBackend(stage: 'pcm' | 'sdm', backend: 'cpu' | 'cuda'): Promise<ConfiguredAudioOutput>;
        };
    };
    readonly queue: {
        onChanged(listener: (event: QueueChange) => Awaitable<void>): () => void;
        /** limit is 1–256 and defaults to 256. Supply queueId when continuing a previous page. */
        get(options?: { offset?: number; queueId?: number; limit?: number }): Promise<QueuePage>;
        getWindow(options?: QueueWindowOptions): Promise<QueueWindow>;
        search(query: string, options?: { source?: CatalogSource; remoteId?: string }): Promise<QueueSearchHit[]>;
        playAt(queueId: number, index: number): Promise<null>;
        readonly saved: {
            onChanged(listener: (event: { snapshots: SavedQueueSummary[]; undoRemoveId: string | null }) => Awaitable<void>): () => void;
            list(): Promise<SavedQueueSummary[]>;
            save(queueId: number): Promise<null>;
            restore(queueId: number, snapshotId: string): Promise<null>;
            remove(snapshotId: string): Promise<null>;
            undoRemove(snapshotId: string): Promise<null>;
        };
        playItem(queueId: number, occurrenceId: string): Promise<null>;
        edit(queueId: number, edit: QueueEdit): Promise<null>;
        editItem(queueId: number, occurrenceId: string, edit: QueueItemEdit): Promise<null>;
        playTrack(id: string, source?: CatalogSource): Promise<null>;
        appendTrack(id: string, source?: CatalogSource): Promise<null>;
        playNextTrack(id: string, source?: CatalogSource): Promise<null>;
        playCollection(collection: CatalogCollection, source?: CatalogSource): Promise<null>;
        appendCollection(collection: CatalogCollection, source?: CatalogSource): Promise<null>;
        submit(request: { mode: 'play' | 'append' | 'playNext'; tracks: QueueItem[]; index?: number }): Promise<null>;
    };
    readonly pages: {
        /** Returns the method to use on a button, row action or range commit. */
        registerAction(id: string, run: (request: {
            fields: Readonly<Record<string, string>>; data: Json; signal: AbortSignal; windowId: string | null;
            lyricsView: LyricsViewLayout | null;
        }) => Awaitable<WorkshopPage | void | null>): string;
        invalidate(pageId?: string): void;
        register(id: string, descriptor: Descriptor & {
            /** Overrides sidebar visibility. Defaults to true for ordinary pages and false for lyrics pages. */
            sidebar?: boolean;
        } & (
            { presentation: 'lyrics-view'; window?: never; permissions?: LyricsViewPermission[]; settingsPage?: string;
                /** List this page in the style gallery. Requires pages.lyricsStyles. */
                lyricsStyle?: boolean;
                /** Package-relative PNG at most 1 MiB and 1920 × 1080. Requires pages.lyricsStyles.preview. */
                lyricsStylePreview?: string;
                lyricsPreset?: WorkshopLyricsPreset;
                renderFrames?: (request: LyricsFrameRequest) => Awaitable<void>;
                onStageEvent?: (event: LyricsStageEvent) => Awaitable<void>;
                transparent?: boolean; lyricsBackdrop?: LyricsBackdrop } & (
                { lyricsControls?: string; fullBleed?: { background: string; ownsTransport?: false } } |
                { lyricsControls?: never; fullBleed: { background: string; ownsTransport?: boolean } }
            ) |
            { presentation: 'desktop-lyrics'; window?: never; transparent?: boolean;
                onStageEvent?: (event: LyricsStageEvent) => Awaitable<void>; permissions?: LyricsViewPermission[]; settingsPage?: string;
                lyricsStyle?: boolean; lyricsStylePreview?: string;
                renderFrames?: (request: LyricsFrameRequest) => Awaitable<void> } |
            { presentation: 'companion-lyrics'; window?: never; transparent?: boolean; permissions?: LyricsViewPermission[]; settingsPage?: string;
                lyricsStyle?: boolean; lyricsStylePreview?: string;
                renderFrames?: (request: LyricsFrameRequest) => Awaitable<void> } |
            { presentation: 'lyrics-settings'; window?: never; permissions?: LyricsViewPermission[] } |
            /** A card floating over the MV stage while this plugin's MV source plays. One per plugin.
             * Control it with `WorkshopPage.overlay`. Requires pages.mvOverlay. */
            { presentation: 'mv-overlay'; window?: never } |
            { presentation?: never; window?: { width?: number; height?: number } }
        ), open: (request: { signal: AbortSignal; windowId: string | null; lyricsView: LyricsViewLayout | null }) => Awaitable<WorkshopPage>): void;
    };
    readonly mv: {
        registerSessionProvider(id: string, descriptor: Descriptor & {
            matchPreferences?: boolean; qualities?: {value: string; label: string}[];
            /** Selection becomes the saved preference for the current track. */
            rememberSelection?: boolean;
        }, handlers: WorkshopMvSessionProvider): WorkshopMvStreams;
        registerProvider(id: string, descriptor: Descriptor, handlers: WorkshopMvProvider): void;
    };
    readonly sources: {
        readonly detailAvailable?: true;
        /** Admit playback of this plugin’s own paginated collection. Resolution continues after the action returns. */
        playCollection(providerId: string, collectionId: string, options?: { startTrackId?: string }): Promise<SourceCollectionPlayback>;
        queueCollectionTrack(providerId: string, collectionId: string, trackId: string, mode: 'playNext' | 'append'): Promise<SourceCollectionPlayback>;
        cancelCollection(): Promise<SourceCollectionPlayback>;
        collectionStatus(): Promise<SourceCollectionPlayback>;
        list(): Promise<SourceDescriptor[]>;
        search(source: SourceKey, query: string, options?: SourcePageOptions): Promise<SourceCatalogPage>;
        browse(source: SourceKey, collectionId?: string | null, options?: SourcePageOptions): Promise<SourceCatalogPage>;
        /** Local providers only. Never include credentials in the returned snapshot. */
        session(id: string, action?: SourceSessionAction, signal?: AbortSignal): Promise<SourceSession>;
        registerProvider(id: string, descriptor: Descriptor & { placement?: 'playlists'; albumShelfTitle?: string; stream?: boolean }, handlers: SearchSource): void;
    };
    readonly services: {
        register(name:string, major:number, descriptor:Descriptor, run:(input:Json, context:{
            callerPluginId:string; signal:AbortSignal;
        }) => Awaitable<Json>):void;
        providers(name:string, major:number):Promise<{pluginId:string; title:string}[]>;
        invoke(pluginId:string, name:string, major:number, input?:Json):Promise<Json>;
    };
    readonly commands: {
        /** Commands registered in the connected Core, or this host in single-process mode. */
        readonly core: {
            list(): Promise<CommandDescriptor[]>;
            invoke(pluginId: string, commandId: string, input?: Json): Promise<Json>;
        };
        register(id: string, descriptor: Descriptor, run: (input: Json, context: {
            callerPluginId: string;
            signal: AbortSignal;
        }) => Awaitable<Json>): void;
        list(): Promise<CommandDescriptor[]>;
        invoke(pluginId: string, commandId: string, input?: Json): Promise<Json>;
    };
    readonly actions: {
        registerPlayerBar(id: string, descriptor: Descriptor & {
            icon?: PlayerBarIcon;
            /** Show this action only when a layout explicitly places it. */
            layoutOnly?: boolean;
        },
            run: (input: { track: CurrentTrack | null; signal: AbortSignal }) => Awaitable<SurfaceActionResult | void>): void;
        registerTrackMenu(id: string, descriptor: Descriptor & { localOnly?: boolean },
            run: (input: { track: TrackMenuTarget; signal: AbortSignal }) => Awaitable<SurfaceActionResult | void>): void;
    };
    readonly playerBar: {
        /**
         * Register during activate. Include one playPause and up to 12 items across the layout.
         * Declare playerBar.layout.groups for independent alignment, or
         * playerBar.layout.multipleSpacers when using repeated spacers.
         */
        registerLayout(id: string, descriptor: Descriptor & (
            | { items: readonly PlayerBarItem[]; groups?: never }
            | { groups: PlayerBarGroups; items?: never }
        )): void;
        /**
         * Requires playerBar.lyricsLayout. Include exactly one playPause and one seek.
         * ECHO GPUI 26.12.03 introduced playerBar.lyricsLayout.multipleSpacers and
         * playerBar.lyricsLayout.groups. Groups keep the center group at the window center.
         * With playerBar.lyricsLayout.multipleSpacers, each spacer takes an equal share
         * of the remaining flexible space and counts toward the 12-item limit.
         */
        registerLyricsLayout(id: string, descriptor: Descriptor & {
            appearance?: LyricsBarAppearance;
        } & (
            | { items: readonly LyricsPlayerBarItem[]; groups?: never }
            | { groups: LyricsBarGroups; items?: never }
        )): void;
    };
    readonly metadata: TagRegistry;
    readonly covers: TagRegistry;
}
