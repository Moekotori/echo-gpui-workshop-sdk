// Offline previews expose only fixture paths. Native confirmations simulate cancellation.
export function previewMaintenance({folderRoot,albumFolder,enrichment,find,changed}) {
    const policy = () => ({networkDisabled:true,privacyMode:false});
    const watch = () => ({running:false,added:0});
    const issues = [{kind:'cover',id:'1',title:'Demo Sessions',detail:'Missing cover',
        revision:'preview-1',releaseTrackId:null,state:'pending'}];
    const states = ['pending','ignored','done'];
    function folderHealth({root=folderRoot,filter='All',cursor,backwards=false,counts=cursor==null} = {}) {
        const data = root === folderRoot || root === albumFolder ? enrichment.map(track => ({
            id:track.id,title:track.title,artist:track.artist,album:track.album,
            path:albumFolder+'/'+track.id+'.flac',missingLyrics:track.missingLyrics,
            missingMetadata:!!track.missingTags.length,bpm:null,
        })) : [];
        const matches = {All:()=>true,Lyrics:row=>row.missingLyrics,Metadata:row=>row.missingMetadata,Bpm:row=>row.bpm===null};
        if (!Object.hasOwn(matches,filter)) throw Error('invalid-filter');
        const totals = Object.fromEntries(Object.entries(matches).map(([key,test])=>[key.toLowerCase(),data.filter(test).length]));
        const tracks = data.filter(matches[filter]).filter(row=>!cursor || (backwards ? row.path<cursor : row.path>cursor));
        return {tracks,counts:counts?totals:null,cursor:null,hasNext:false};
    }
    function list({kind,state='pending',after} = {}) {
        if (kind && !['cover','tags','duplicate','identity'].includes(kind)) throw Error('invalid-kind');
        if (!states.includes(state)) throw Error('invalid-state');
        const data = issues.filter(i=>!kind || i.kind===kind);
        const counts = Object.fromEntries(states.map(s=>[s,data.filter(i=>i.state===s).length]));
        const items = data.filter(i=>i.state===state && (!after || i.kind!==after.kind || +i.id>+after.id));
        return {items:structuredClone(items),counts,hasNext:false,initialized:true};
    }
    return {
        events:{'host.policyChanged':policy,'library.watchChanged':()=>({local:watch(),legacy:watch()})},
        commands:{
            'host.environment':() => ({...policy(),os:'preview',arch:'preview',independentCore:false,localReview:true,
                dsp:true,proDsp:false,laboratory:false,rhythm:false,lyricsFolders:false,vocalSeparation:false}),
            'library.folderSettings':({source='Local'}={}) => source!=='Local' ? [] : [{root:folderRoot,label:'Music',
                counts:{tracks:enrichment.length,albums:1},watchEnabled:false,importComplete:true,polling:false}],
            'library.folderHealth':folderHealth, 'library.lastScan':() => null,
            'library.getFolderWatch':({root,source='Local'}) => root===folderRoot && source==='Local' ? false : null,
            'library.getScanLoudness':() => false,
            'library.backupStatus':() => ({automatic:false,restorePending:false,snapshots:[]}),
            'library.playlistBackups':() => ({automatic:false,hasWarning:false,versions:[]}),
            'library.albumGrouping':() => 'Standard',
            'library.artistCreditRules':() => ({separators:{slash:false,semicolon:true,tightComma:false,
                spacedComma:false,fullwidthComma:true,enumerationComma:true,times:false,ampersand:false,
                plus:false,featWords:true,custom:[]},mergeStrategy:'standard',keep:[],aliases:[]}),
            'library.issues':list,
            'library.checkIssues':() => null, 'files.exportFolderLyrics':() => null,
            'files.exportPortablePlaylist':() => null,
            'library.reviewIssue':({issue,state},send) => {
                const match = issues.find(i=>i.kind===issue.kind && i.id===issue.id);
                if (!match || match.state!==issue.state || match.revision!==issue.revision) throw Error('issue-changed');
                if (!states.includes(state)) throw Error('invalid-state');
                match.state=state;
                return changed(send);
            },
            'metadata.reload':({id,source='Local'},send) => {
                if (source!=='Local') throw Error('Unknown preview track.');
                find(id);
                return changed(send);
            },
            'library.backup':() => false,'library.setAutomaticBackup':() => false,'library.setPlaylistBackup':() => false,
            'library.setFolderWatch':() => false,'library.setScanLoudness':() => false,
            'library.rescanFolder':() => null,'files.importFolder':() => null,
        },
    };
}
