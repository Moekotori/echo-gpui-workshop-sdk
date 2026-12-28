# ECHO 创意工坊接口索引 · Workshop API index

[音频工作台 · Audio workbench](audio-workbench/README.md) · `audio.workbench` 仅限桌面插件。离线预览模拟分析并取消文件对话框。Desktop only. Preview synthesizes analysis data and dismisses file dialogs.

按名称搜索命令和事件。参数、返回值及 JavaScript 包装方法见[类型声明](starter/echo-workshop.d.ts)，常用流程见[曲库工具指南](library-tools/README.md)。

Search by protocol ID. See the [type declarations](starter/echo-workshop.d.ts) for client methods and the [guide](README.en.md#library-and-playback-tools) for examples.

| 接口范围 / Scope | 数量 / Count |
| --- | ---: |
| 桌面命令 / Desktop commands | 405 |
| 独立 Core 命令 / Standalone commands | 333 |
| 页面动作 / Page actions | 47 |
| 离线预览 / Preview handlers | 377 |
| 桌面事件 / Desktop events | 42 |
| API 2 动作 / Actions | 338 |
| API 2 事件 / Events | 34 |

## 桌面命令 · Desktop commands

[artwork](#artwork) · [audio](#audio) · [commands](#commands) · [covers](#covers) · [credentials](#credentials) · [files](#files) · [history](#history) · [home](#home) · [host](#host) · [library](#library) · [lyrics](#lyrics) · [media](#media) · [metadata](#metadata) · [mv](#mv) · [network](#network) · [playback](#playback) · [podcasts](#podcasts) · [queue](#queue) · [radio](#radio) · [sleepTimer](#sleeptimer) · [sources](#sources) · [storage](#storage) · [ui](#ui) · [workspace](#workspace)

“页面”表示必须在桌面插件的 page.action 回调中执行。“预览”表示有离线处理程序，包括模拟数据、用户取消和不支持的操作提示。设备、授权、网络策略和连接目标仍会限制操作。调用前用 `await context.describe()` 确认。

Page marks commands restricted to a desktop page action. Preview includes fixture responses, simulated cancellation and explicit unsupported-operation errors. Check the connected host and its permissions before use.

### artwork

| 命令 / Command | Core | 页面 / Page | 预览 / Preview |
| --- | :---: | :---: | :---: |
| `artwork.album` | ✓ | — | ✓ |
| `artwork.artist` | ✓ | — | ✓ |
| `artwork.current` | ✓ | — | ✓ |
| `artwork.getPalette` | ✓ | — | ✓ |
| `artwork.paletteFor` | ✓ | — | ✓ |
| `artwork.playlist` | ✓ | — | ✓ |
| `artwork.previewUrl` | ✓ | — | ✓ |
| `artwork.track` | ✓ | — | ✓ |

### audio

| 命令 / Command | Core | 页面 / Page | 预览 / Preview |
| --- | :---: | :---: | :---: |
| `audio.canvas.analysisInput` | ✓ | — | ✓ |
| `audio.canvas.registerCachedAsset` | — | — | ✓ |
| `audio.canvas.release` | ✓ | — | ✓ |
| `audio.canvas.start` | ✓ | — | ✓ |
| `audio.canvas.status` | ✓ | — | ✓ |
| `audio.conversion.prepare` | ✓ | — | ✓ |
| `audio.dsp.applyGraph` | ✓ | — | — |
| `audio.dsp.applyScene` | ✓ | — | ✓ |
| `audio.dsp.deleteScene` | — | ✓ | ✓ |
| `audio.dsp.editEqualizer` | ✓ | — | ✓ |
| `audio.dsp.getControls` | ✓ | — | ✓ |
| `audio.dsp.getDynamics` | ✓ | — | ✓ |
| `audio.dsp.getEqualizer` | ✓ | — | ✓ |
| `audio.dsp.getGraph` | ✓ | — | — |
| `audio.dsp.getModule` | ✓ | — | — |
| `audio.dsp.getRackOrder` | ✓ | — | — |
| `audio.dsp.listModules` | ✓ | — | — |
| `audio.dsp.saveScene` | — | ✓ | ✓ |
| `audio.dsp.scenes` | ✓ | — | ✓ |
| `audio.dsp.setControl` | ✓ | — | ✓ |
| `audio.dsp.setModule` | ✓ | — | — |
| `audio.dsp.setRackOrder` | ✓ | — | — |
| `audio.getAnalysis` | ✓ | — | ✓ |
| `audio.getLevels` | ✓ | — | ✓ |
| `audio.getSignalPath` | ✓ | — | ✓ |
| `audio.getVocalSeparation` | ✓ | — | ✓ |
| `audio.output.getProcessing` | ✓ | — | ✓ |
| `audio.output.getStatus` | ✓ | — | ✓ |
| `audio.output.getVolumePolicy` | ✓ | — | ✓ |
| `audio.output.history` | ✓ | — | ✓ |
| `audio.output.listDevices` | ✓ | — | ✓ |
| `audio.output.resetEngine` | — | ✓ | ✓ |
| `audio.output.setComputeBackend` | ✓ | — | ✓ |
| `audio.output.setDefaultDeviceFallback` | ✓ | — | ✓ |
| `audio.output.setOutput` | ✓ | — | ✓ |
| `audio.output.setProcessing` | ✓ | — | ✓ |
| `audio.output.setSrcRate` | ✓ | — | ✓ |
| `audio.output.setVolumePolicy` | ✓ | — | ✓ |
| `audio.startVocalSeparation` | — | ✓ | ✓ |
| `audio.stopVocalSeparation` | ✓ | — | ✓ |
| `audio.visualization.close` | ✓ | — | ✓ |
| `audio.visualization.open` | ✓ | — | ✓ |
| `audio.visualization.read` | ✓ | — | ✓ |
| `audio.vst3.getStatus` | ✓ | — | ✓ |
| `audio.workbench.analyze` | — | — | ✓ |
| `audio.workbench.cancel` | — | — | ✓ |
| `audio.workbench.exportReport` | — | ✓ | ✓ |
| `audio.workbench.exportTracks` | — | ✓ | ✓ |
| `audio.workbench.formats` | — | — | ✓ |
| `audio.workbench.get` | — | — | ✓ |
| `audio.workbench.inspect` | — | ✓ | ✓ |
| `audio.workbench.list` | — | — | ✓ |
| `audio.workbench.openCue` | — | ✓ | ✓ |
| `audio.workbench.read` | — | — | ✓ |
| `audio.workbench.release` | — | — | ✓ |
| `audio.workbench.splitCue` | — | ✓ | ✓ |

### commands

| 命令 / Command | Core | 页面 / Page | 预览 / Preview |
| --- | :---: | :---: | :---: |
| `commands.core.invoke` | ✓ | — | ✓ |
| `commands.core.list` | ✓ | — | ✓ |
| `commands.invoke` | ✓ | — | — |
| `commands.list` | ✓ | — | ✓ |

### covers

| 命令 / Command | Core | 页面 / Page | 预览 / Preview |
| --- | :---: | :---: | :---: |
| `covers.providers` | ✓ | — | ✓ |
| `covers.search` | ✓ | — | ✓ |

### credentials

| 命令 / Command | Core | 页面 / Page | 预览 / Preview |
| --- | :---: | :---: | :---: |
| `credentials.get` | — | — | — |
| `credentials.remove` | — | — | — |
| `credentials.set` | — | — | — |

### files

| 命令 / Command | Core | 页面 / Page | 预览 / Preview |
| --- | :---: | :---: | :---: |
| `files.addPlaylistAudio` | — | ✓ | ✓ |
| `files.exportCsv` | — | ✓ | ✓ |
| `files.exportFolderLyrics` | — | ✓ | ✓ |
| `files.exportHistory` | — | ✓ | ✓ |
| `files.exportJson` | — | ✓ | ✓ |
| `files.exportLikedTracks` | — | ✓ | ✓ |
| `files.exportPlaylist` | — | ✓ | ✓ |
| `files.exportPortablePlaylist` | — | ✓ | ✓ |
| `files.exportStations` | — | ✓ | ✓ |
| `files.exportText` | — | ✓ | ✓ |
| `files.importAudio` | — | ✓ | ✓ |
| `files.importFolder` | — | ✓ | ✓ |
| `files.importJson` | — | ✓ | ✓ |
| `files.importPlaylist` | — | ✓ | ✓ |
| `files.importStations` | — | ✓ | ✓ |
| `files.importText` | — | ✓ | ✓ |
| `files.pickPath` | — | ✓ | ✓ |
| `files.setPlaylistCover` | — | ✓ | ✓ |

### history

| 命令 / Command | Core | 页面 / Page | 预览 / Preview |
| --- | :---: | :---: | :---: |
| `history.clock` | ✓ | — | ✓ |
| `history.list` | ✓ | — | ✓ |
| `history.maintain` | — | ✓ | ✓ |
| `history.playSelection` | ✓ | — | ✓ |
| `history.preferences` | ✓ | — | ✓ |
| `history.rank` | ✓ | — | ✓ |
| `history.replay` | ✓ | — | ✓ |
| `history.review` | ✓ | — | ✓ |
| `history.search` | ✓ | — | ✓ |
| `history.streak` | ✓ | — | ✓ |
| `history.tracks` | ✓ | — | ✓ |
| `history.week` | ✓ | — | ✓ |

### home

| 命令 / Command | Core | 页面 / Page | 预览 / Preview |
| --- | :---: | :---: | :---: |
| `home.activity` | ✓ | — | ✓ |
| `home.daily` | ✓ | — | ✓ |
| `home.excludeTrack` | ✓ | — | ✓ |
| `home.overview` | ✓ | — | ✓ |
| `home.recommendations` | ✓ | — | ✓ |
| `home.resume` | ✓ | — | ✓ |
| `home.sample` | ✓ | — | ✓ |
| `home.sections` | ✓ | — | ✓ |
| `home.year` | ✓ | — | ✓ |

### host

| 命令 / Command | Core | 页面 / Page | 预览 / Preview |
| --- | :---: | :---: | :---: |
| `host.describe` | ✓ | — | ✓ |
| `host.environment` | ✓ | — | ✓ |

### library

| 命令 / Command | Core | 页面 / Page | 预览 / Preview |
| --- | :---: | :---: | :---: |
| `library.album` | ✓ | — | ✓ |
| `library.albumCredits` | ✓ | — | ✓ |
| `library.albumDetails` | ✓ | — | ✓ |
| `library.albumFavoriteStates` | ✓ | — | ✓ |
| `library.albumForTrack` | ✓ | — | ✓ |
| `library.albumGrouping` | ✓ | — | ✓ |
| `library.albumTags` | ✓ | — | ✓ |
| `library.albumTracks` | ✓ | — | ✓ |
| `library.albumVersions` | ✓ | — | ✓ |
| `library.appendPlaylistTracks` | ✓ | — | ✓ |
| `library.archiveInbox` | ✓ | — | ✓ |
| `library.archivePlaylist` | ✓ | — | ✓ |
| `library.artist` | ✓ | — | ✓ |
| `library.artistAlbums` | ✓ | — | ✓ |
| `library.artistByName` | ✓ | — | ✓ |
| `library.artistCreditRules` | ✓ | — | ✓ |
| `library.artistCredits` | ✓ | — | ✓ |
| `library.artistDetails` | ✓ | — | ✓ |
| `library.artistTracks` | ✓ | — | ✓ |
| `library.backup` | — | ✓ | ✓ |
| `library.backupStatus` | ✓ | — | ✓ |
| `library.changes` | ✓ | — | ✓ |
| `library.checkIssues` | — | ✓ | ✓ |
| `library.collectionResume` | ✓ | — | ✓ |
| `library.compareAlbums` | ✓ | — | ✓ |
| `library.comparePlaylists` | ✓ | — | ✓ |
| `library.createPlaylist` | ✓ | — | ✓ |
| `library.createPlaylistWithDetails` | ✓ | — | ✓ |
| `library.createTextPlaylist` | ✓ | — | ✓ |
| `library.deduplicatePlaylist` | — | ✓ | ✓ |
| `library.editAlbumTag` | ✓ | — | ✓ |
| `library.editAlbumVersions` | ✓ | — | ✓ |
| `library.editLinkedTracks` | ✓ | — | ✓ |
| `library.editPlaylistGroup` | ✓ | — | ✓ |
| `library.editTrackVersions` | ✓ | — | — |
| `library.enrichment.fillTags` | ✓ | — | ✓ |
| `library.enrichment.scan` | ✓ | — | ✓ |
| `library.facets` | ✓ | — | ✓ |
| `library.findTrackInPlaylists` | ✓ | — | ✓ |
| `library.folderChildren` | ✓ | — | ✓ |
| `library.folderHealth` | ✓ | — | ✓ |
| `library.folderRoots` | ✓ | — | ✓ |
| `library.folderSettings` | ✓ | — | ✓ |
| `library.folderSummary` | ✓ | — | ✓ |
| `library.genreAlbums` | ✓ | — | ✓ |
| `library.genreTracks` | ✓ | — | ✓ |
| `library.genres` | ✓ | — | ✓ |
| `library.getFolderWatch` | ✓ | — | ✓ |
| `library.getPlaybackBan` | ✓ | — | ✓ |
| `library.getScanLoudness` | ✓ | — | ✓ |
| `library.hiddenContent` | ✓ | — | ✓ |
| `library.inbox` | ✓ | — | ✓ |
| `library.inspectPlaylist` | ✓ | — | ✓ |
| `library.issues` | ✓ | — | ✓ |
| `library.lastScan` | ✓ | — | ✓ |
| `library.linkedTracks` | ✓ | — | ✓ |
| `library.listeningMix` | ✓ | — | ✓ |
| `library.localAudioFile` | — | — | ✓ |
| `library.matchPlaylist` | ✓ | — | — |
| `library.migratePlaylist` | ✓ | — | — |
| `library.moveLikedTrack` | ✓ | — | ✓ |
| `library.movePlaylistItem` | ✓ | — | ✓ |
| `library.movePlaylistTrack` | ✓ | — | ✓ |
| `library.notes` | ✓ | — | ✓ |
| `library.pinPlaylist` | ✓ | — | ✓ |
| `library.playPlaylist` | ✓ | — | ✓ |
| `library.playQuery` | ✓ | — | ✓ |
| `library.playlistBackups` | ✓ | — | ✓ |
| `library.playlistDuplicates` | ✓ | — | ✓ |
| `library.playlistGroups` | ✓ | — | ✓ |
| `library.playlistItems` | ✓ | — | ✓ |
| `library.playlistRecovery` | ✓ | — | ✓ |
| `library.playlistRevisions` | ✓ | — | ✓ |
| `library.playlistSummaries` | ✓ | — | ✓ |
| `library.playlistSummary` | ✓ | — | ✓ |
| `library.playlistTracks` | ✓ | — | ✓ |
| `library.playlistsInGroup` | ✓ | — | ✓ |
| `library.prependPlaylistTracks` | ✓ | — | ✓ |
| `library.previewTextPlaylist` | ✓ | — | ✓ |
| `library.query` | ✓ | — | ✓ |
| `library.queuePlaylist` | ✓ | — | ✓ |
| `library.queueQuery` | ✓ | — | ✓ |
| `library.randomTrack` | ✓ | — | ✓ |
| `library.relatedAlbums` | ✓ | — | ✓ |
| `library.removePlaylistItems` | ✓ | — | ✓ |
| `library.renamePlaylist` | ✓ | — | ✓ |
| `library.reorderPlaylistItems` | ✓ | — | ✓ |
| `library.repairPlaylist` | ✓ | — | — |
| `library.rescanFolder` | — | ✓ | ✓ |
| `library.restorePlaylistRecovery` | ✓ | — | ✓ |
| `library.restorePlaylistRevision` | — | ✓ | ✓ |
| `library.reviewIssue` | ✓ | — | ✓ |
| `library.search` | ✓ | — | ✓ |
| `library.searchFolders` | ✓ | — | ✓ |
| `library.searchLyricLines` | ✓ | — | ✓ |
| `library.searchNavigation` | ✓ | — | ✓ |
| `library.searchTracks` | ✓ | — | — |
| `library.setAlbumHidden` | ✓ | — | ✓ |
| `library.setAlbumLiked` | ✓ | — | ✓ |
| `library.setAlbumRating` | ✓ | — | ✓ |
| `library.setArtistFavorite` | ✓ | — | ✓ |
| `library.setAutomaticBackup` | — | ✓ | ✓ |
| `library.setFolderWatch` | — | ✓ | ✓ |
| `library.setLiked` | ✓ | — | ✓ |
| `library.setPlaybackBan` | ✓ | — | ✓ |
| `library.setPlaylistBackup` | — | ✓ | ✓ |
| `library.setPlaylistSort` | ✓ | — | ✓ |
| `library.setPlaylistTracks` | ✓ | — | ✓ |
| `library.setScanLoudness` | — | ✓ | ✓ |
| `library.setTrackNote` | ✓ | — | ✓ |
| `library.setTrackRatings` | ✓ | — | ✓ |
| `library.setTracksHidden` | ✓ | — | ✓ |
| `library.setTracksLiked` | ✓ | — | ✓ |
| `library.setTracksVocal` | ✓ | — | ✓ |
| `library.shufflePlaylist` | ✓ | — | ✓ |
| `library.similarLocalTracks` | ✓ | — | ✓ |
| `library.smart.freeze` | ✓ | — | — |
| `library.smart.preview` | ✓ | — | — |
| `library.smart.previewSummary` | ✓ | — | — |
| `library.smart.rules` | ✓ | — | — |
| `library.smart.save` | ✓ | — | — |
| `library.songProfile` | ✓ | — | ✓ |
| `library.summary` | ✓ | — | ✓ |
| `library.tags.addTracks` | ✓ | — | ✓ |
| `library.tags.change` | ✓ | — | ✓ |
| `library.tags.colors` | ✓ | — | ✓ |
| `library.tags.items` | ✓ | — | ✓ |
| `library.tags.list` | ✓ | — | ✓ |
| `library.tags.merge` | — | ✓ | ✓ |
| `library.tags.mixedItems` | ✓ | — | ✓ |
| `library.tags.setColor` | ✓ | — | ✓ |
| `library.textRecordings` | ✓ | — | ✓ |
| `library.toggleAlbumLiked` | ✓ | — | ✓ |
| `library.toggleTrackLiked` | ✓ | — | ✓ |
| `library.track` | ✓ | — | ✓ |
| `library.trackArtistCredits` | ✓ | — | ✓ |
| `library.trackFavoriteStates` | ✓ | — | ✓ |
| `library.trackReviews` | ✓ | — | ✓ |
| `library.trackSkipStats` | ✓ | — | ✓ |
| `library.trackVersions` | ✓ | — | ✓ |
| `library.tracksByIds` | ✓ | — | ✓ |
| `library.transferPlaylistItems` | ✓ | — | ✓ |
| `library.updatePlaylist` | ✓ | — | ✓ |
| `library.versionGroups` | ✓ | — | ✓ |

### lyrics

| 命令 / Command | Core | 页面 / Page | 预览 / Preview |
| --- | :---: | :---: | :---: |
| `lyrics.applyCustom` | ✓ | — | ✓ |
| `lyrics.applyProvider` | ✓ | — | ✓ |
| `lyrics.clearOverride` | ✓ | — | ✓ |
| `lyrics.editCurrent` | ✓ | — | ✓ |
| `lyrics.fillMissing` | ✓ | — | ✓ |
| `lyrics.get` | ✓ | — | ✓ |
| `lyrics.getCurrent` | ✓ | — | ✓ |
| `lyrics.inspectCompletion` | ✓ | — | ✓ |
| `lyrics.markInstrumental` | ✓ | — | ✓ |
| `lyrics.matchCurrent` | ✓ | — | ✓ |
| `lyrics.providers` | ✓ | — | ✓ |
| `lyrics.readTrack` | ✓ | — | ✓ |
| `lyrics.revise` | ✓ | — | ✓ |
| `lyrics.search` | ✓ | — | ✓ |
| `lyrics.setCurrentOffset` | ✓ | — | ✓ |
| `lyrics.setOffset` | ✓ | — | ✓ |
| `lyrics.upgradeWordTiming` | ✓ | — | ✓ |

### media

| 命令 / Command | Core | 页面 / Page | 预览 / Preview |
| --- | :---: | :---: | :---: |
| `media.current` | ✓ | — | ✓ |
| `media.getBroadcast` | ✓ | — | ✓ |

### metadata

| 命令 / Command | Core | 页面 / Page | 预览 / Preview |
| --- | :---: | :---: | :---: |
| `metadata.pictures` | ✓ | — | ✓ |
| `metadata.preview` | ✓ | — | ✓ |
| `metadata.providers` | ✓ | — | ✓ |
| `metadata.read` | ✓ | — | ✓ |
| `metadata.reload` | ✓ | — | ✓ |
| `metadata.search` | ✓ | — | ✓ |
| `metadata.undo` | — | ✓ | ✓ |
| `metadata.write` | — | ✓ | ✓ |

### mv

| 命令 / Command | Core | 页面 / Page | 预览 / Preview |
| --- | :---: | :---: | :---: |
| `mv.getPlayback` | — | — | ✓ |
| `mv.setOverlayData` | — | — | ✓ |

### network

| 命令 / Command | Core | 页面 / Page | 预览 / Preview |
| --- | :---: | :---: | :---: |
| `network.request` | ✓ | — | ✓ |

### playback

| 命令 / Command | Core | 页面 / Page | 预览 / Preview |
| --- | :---: | :---: | :---: |
| `playback.adjustVolume` | ✓ | — | ✓ |
| `playback.bookmarks.edit` | ✓ | — | ✓ |
| `playback.bookmarks.list` | ✓ | — | ✓ |
| `playback.control` | ✓ | — | ✓ |
| `playback.controlTrack` | ✓ | — | ✓ |
| `playback.editSegmentLoop` | ✓ | — | ✓ |
| `playback.get` | ✓ | — | ✓ |
| `playback.getBehavior` | ✓ | — | ✓ |
| `playback.getClock` | ✓ | — | ✓ |
| `playback.getCurrentTrack` | ✓ | — | ✓ |
| `playback.getHighlights` | ✓ | — | ✓ |
| `playback.getMusicMetadata` | ✓ | — | ✓ |
| `playback.getPlaylistRule` | ✓ | — | ✓ |
| `playback.getPreferences` | ✓ | — | ✓ |
| `playback.getRate` | ✓ | — | ✓ |
| `playback.getRhythm` | ✓ | — | ✓ |
| `playback.getSegmentLoop` | ✓ | — | ✓ |
| `playback.getSmartRadio` | ✓ | — | ✓ |
| `playback.getSpeed` | ✓ | — | ✓ |
| `playback.getStopPlan` | ✓ | — | ✓ |
| `playback.getTransition` | ✓ | — | ✓ |
| `playback.getTransport` | ✓ | — | ✓ |
| `playback.getVolume` | ✓ | — | ✓ |
| `playback.publishExternal` | — | — | — |
| `playback.radioFeedback` | ✓ | — | ✓ |
| `playback.reduceRadioFrequency` | ✓ | — | ✓ |
| `playback.savedSegments.edit` | ✓ | — | ✓ |
| `playback.savedSegments.list` | ✓ | — | ✓ |
| `playback.savedSegments.play` | ✓ | — | ✓ |
| `playback.seekTrack` | ✓ | — | ✓ |
| `playback.setBehavior` | ✓ | — | ✓ |
| `playback.setPlaylistRule` | ✓ | — | ✓ |
| `playback.setPreference` | ✓ | — | ✓ |
| `playback.setRadioRules` | ✓ | — | ✓ |
| `playback.setRate` | ✓ | — | ✓ |
| `playback.setRhythm` | ✓ | — | ✓ |
| `playback.setSoftwareVolume` | ✓ | — | ✓ |
| `playback.setSpeed` | ✓ | — | ✓ |
| `playback.setStopPlan` | ✓ | — | ✓ |
| `playback.setVolumePreference` | ✓ | — | ✓ |

### podcasts

| 命令 / Command | Core | 页面 / Page | 预览 / Preview |
| --- | :---: | :---: | :---: |
| `podcasts.directories` | ✓ | — | ✓ |
| `podcasts.episode` | ✓ | — | ✓ |
| `podcasts.episodes` | ✓ | — | ✓ |
| `podcasts.get` | ✓ | — | ✓ |
| `podcasts.latest` | ✓ | — | ✓ |
| `podcasts.list` | ✓ | — | ✓ |
| `podcasts.markPlayed` | ✓ | — | ✓ |
| `podcasts.next` | ✓ | — | ✓ |
| `podcasts.play` | ✓ | — | ✓ |
| `podcasts.refresh` | ✓ | — | ✓ |
| `podcasts.search` | ✓ | — | ✓ |
| `podcasts.subscribe` | ✓ | — | ✓ |
| `podcasts.unsubscribe` | — | ✓ | ✓ |

### queue

| 命令 / Command | Core | 页面 / Page | 预览 / Preview |
| --- | :---: | :---: | :---: |
| `queue.cancelPrepared` | ✓ | — | ✓ |
| `queue.collection` | ✓ | — | ✓ |
| `queue.createPlaylist` | ✓ | — | ✓ |
| `queue.edit` | ✓ | — | ✓ |
| `queue.editItem` | ✓ | — | ✓ |
| `queue.get` | ✓ | — | ✓ |
| `queue.getLastEdit` | ✓ | — | ✓ |
| `queue.getState` | ✓ | — | ✓ |
| `queue.getStats` | ✓ | — | ✓ |
| `queue.getUpcoming` | ✓ | — | ✓ |
| `queue.getWindow` | ✓ | — | ✓ |
| `queue.insertAt` | ✓ | — | ✓ |
| `queue.insertFirst` | ✓ | — | ✓ |
| `queue.playAt` | ✓ | — | ✓ |
| `queue.playFrom` | ✓ | — | ✓ |
| `queue.playInterlude` | ✓ | — | ✓ |
| `queue.playItem` | ✓ | — | ✓ |
| `queue.prepareNext` | ✓ | — | ✓ |
| `queue.recommendationContext` | ✓ | — | ✓ |
| `queue.replaceWithHistory` | ✓ | — | ✓ |
| `queue.replaceWithSample` | ✓ | — | ✓ |
| `queue.saved.list` | ✓ | — | ✓ |
| `queue.saved.remove` | ✓ | — | ✓ |
| `queue.saved.restore` | ✓ | — | ✓ |
| `queue.saved.resume` | ✓ | — | ✓ |
| `queue.saved.save` | ✓ | — | ✓ |
| `queue.saved.undoRemove` | ✓ | — | ✓ |
| `queue.search` | ✓ | — | ✓ |
| `queue.selection` | ✓ | — | ✓ |
| `queue.submit` | ✓ | — | ✓ |
| `queue.toggleStop` | ✓ | — | ✓ |

### radio

| 命令 / Command | Core | 页面 / Page | 预览 / Preview |
| --- | :---: | :---: | :---: |
| `radio.add` | ✓ | — | ✓ |
| `radio.edit` | ✓ | — | ✓ |
| `radio.get` | ✓ | — | ✓ |
| `radio.history` | ✓ | — | ✓ |
| `radio.list` | ✓ | — | ✓ |
| `radio.play` | ✓ | — | ✓ |
| `radio.remove` | — | ✓ | ✓ |
| `radio.search` | ✓ | — | ✓ |

### sleepTimer

| 命令 / Command | Core | 页面 / Page | 预览 / Preview |
| --- | :---: | :---: | :---: |
| `sleepTimer.afterTrack` | ✓ | — | ✓ |
| `sleepTimer.cancel` | ✓ | — | ✓ |
| `sleepTimer.getStatus` | ✓ | — | ✓ |
| `sleepTimer.start` | ✓ | — | ✓ |

### sources

| 命令 / Command | Core | 页面 / Page | 预览 / Preview |
| --- | :---: | :---: | :---: |
| `sources.albumShelf` | ✓ | — | ✓ |
| `sources.browse` | ✓ | — | ✓ |
| `sources.cancelCollection` | — | — | — |
| `sources.collectionStatus` | — | — | — |
| `sources.detail` | ✓ | — | ✓ |
| `sources.getTrackLike` | ✓ | — | ✓ |
| `sources.list` | ✓ | — | ✓ |
| `sources.playCollection` | — | — | — |
| `sources.search` | ✓ | — | ✓ |

### storage

| 命令 / Command | Core | 页面 / Page | 预览 / Preview |
| --- | :---: | :---: | :---: |
| `storage.cache.get` | — | — | — |
| `storage.cache.remove` | — | — | — |
| `storage.cache.set` | — | — | — |
| `storage.records.get` | — | — | ✓ |
| `storage.records.list` | — | — | ✓ |
| `storage.records.remove` | — | — | ✓ |
| `storage.records.set` | — | — | ✓ |

### ui

| 命令 / Command | Core | 页面 / Page | 预览 / Preview |
| --- | :---: | :---: | :---: |
| `ui.confirm` | — | ✓ | ✓ |
| `ui.copyText` | — | ✓ | ✓ |
| `ui.notify` | — | ✓ | ✓ |
| `ui.openSourceLink` | — | ✓ | ✓ |

### workspace

| 命令 / Command | Core | 页面 / Page | 预览 / Preview |
| --- | :---: | :---: | :---: |
| `workspace.navigate` | — | ✓ | ✓ |

## 桌面事件 · Desktop events

| 事件 / Event | 预览 / Preview |
| --- | :---: |
| `artwork.artistChanged` | ✓ |
| `artwork.currentChanged` | ✓ |
| `artwork.paletteChanged` | ✓ |
| `audio.analysis` | ✓ |
| `audio.dsp.changed` | ✓ |
| `audio.levels` | ✓ |
| `audio.output.processingChanged` | ✓ |
| `audio.signalPathChanged` | ✓ |
| `audio.workbench.changed` | ✓ |
| `commands.changed` | ✓ |
| `covers.providersChanged` | ✓ |
| `history.changed` | ✓ |
| `host.policyChanged` | ✓ |
| `library.changed` | ✓ |
| `library.likedChanged` | ✓ |
| `library.playlistsChanged` | ✓ |
| `library.watchChanged` | ✓ |
| `lyrics.changed` | ✓ |
| `lyrics.providersChanged` | ✓ |
| `media.broadcastChanged` | ✓ |
| `metadata.providersChanged` | ✓ |
| `playback.behaviorChanged` | ✓ |
| `playback.changed` | ✓ |
| `playback.clock` | ✓ |
| `playback.highlightsChanged` | ✓ |
| `playback.preferencesChanged` | ✓ |
| `playback.rhythmChanged` | ✓ |
| `playback.segmentLoopChanged` | ✓ |
| `playback.smartRadioChanged` | ✓ |
| `playback.speedChanged` | ✓ |
| `playback.stopPlanChanged` | ✓ |
| `playback.trackChanged` | ✓ |
| `playback.transitionChanged` | ✓ |
| `playback.transportChanged` | ✓ |
| `playback.volumeChanged` | ✓ |
| `podcasts.changed` | ✓ |
| `podcasts.directoriesChanged` | ✓ |
| `queue.changed` | ✓ |
| `queue.saved.changed` | ✓ |
| `radio.changed` | ✓ |
| `sleepTimer.tick` | ✓ |
| `sources.changed` | ✓ |

## 原版包 · API 2

检查[原版包权限](original/README.md)和 `echo.host.getFeatureAvailability(id)` 的返回值。部分操作另有作品限制。

Individual packages may have additional restrictions. Check the current grant and availability at runtime.

### 宿主动作 · Host actions

| ID | 声明权限 / Permissions |
| --- | --- |
| `artwork:album` | `library:read` |
| `artwork:artist` | `library:read` |
| `artwork:current` | `playback:read` |
| `artwork:getPalette` | `playback:read` |
| `artwork:paletteFor` | `library:read` |
| `artwork:playlist` | `library:read` |
| `artwork:track` | `library:read` |
| `audio:dsp:applyGraph` | `audio:dsp-read` + `audio:dsp-graph-write` |
| `audio:dsp:applyScene` | `audio:dsp-read` + `audio:dsp-write` |
| `audio:dsp:editEqualizer` | `audio:dsp-read` + `audio:dsp-write` |
| `audio:dsp:getControls` | `audio:dsp-read` |
| `audio:dsp:getDynamics` | `audio:dsp-read` |
| `audio:dsp:getEqualizer` | `audio:dsp-read` |
| `audio:dsp:getGraph` | `audio:dsp-read` |
| `audio:dsp:getModule` | `audio:dsp-read` |
| `audio:dsp:getRackOrder` | `audio:dsp-read` |
| `audio:dsp:listModules` | `audio:dsp-read` |
| `audio:dsp:scenes` | `audio:dsp-read` |
| `audio:dsp:setControl` | `audio:dsp-read` + `audio:dsp-write` |
| `audio:dsp:setModule` | `audio:dsp-write` |
| `audio:dsp:setRackOrder` | `audio:dsp-write` |
| `audio:getLevels` | `audio:spectrum` |
| `audio:getSpectrum` | `audio:spectrum` |
| `audio:getVocalSeparation` | `playback:read` |
| `audio:output:getProcessing` | `audio:output-read` |
| `audio:output:getSignalPath` | `audio:output-read` |
| `audio:output:getStatus` | `audio:output-read` |
| `audio:output:history` | `audio:output-read` |
| `audio:output:listDevices` | `audio:output-read` |
| `audio:output:refreshDevices` | `audio:output-read` |
| `audio:output:setComputeBackend` | `audio:output-write` |
| `audio:output:setOutput` | `audio:output-write` |
| `audio:output:setProcessing` | `audio:output-read` + `audio:output-write` |
| `audio:output:setSrcRate` | `audio:output-read` + `audio:output-write` |
| `audio:stopVocalSeparation` | `playback:control` |
| `commands.invoke` | `system:full` |
| `commands.list` | `system:full` |
| `covers:providers:list` | `covers:read` |
| `history:clock` | `home:read` |
| `history:list` | `home:read` |
| `history:playSelection` | `home:read` + `library:read` + `queue:control` |
| `history:preferences` | `home:read` |
| `history:rank` | `home:read` |
| `history:review` | `home:read` |
| `history:search` | `home:read` |
| `history:streak` | `home:read` |
| `history:tracks` | `home:read` + `library:read` |
| `history:week` | `home:read` |
| `home:activity` | `home:read` |
| `home:daily` | `home:read` + `library:read` |
| `home:excludeTrack` | `library:control` |
| `home:getHistory` | `home:read` |
| `home:getHistorySummary` | `home:read` |
| `home:getStats` | `home:read` |
| `home:overview` | `home:read` + `library:read` |
| `home:recommendations` | `home:read` + `library:read` |
| `home:resume` | `home:read` + `library:read` + `queue:control` |
| `home:sample` | `home:read` + `library:read` |
| `home:sections` | `home:read` + `library:read` |
| `home:year` | `home:read` + `library:read` |
| `host:environment` | `playback:read` |
| `host:getCapabilities` | — |
| `host:getFeatureAvailability` | — |
| `library:addTracksToPlaylist` | `library:control` |
| `library:albumDetails` | `library:read` |
| `library:albumGrouping` | `library:read` |
| `library:albumTags` | `library:read` |
| `library:appendPlaylistTracks` | `library:control` |
| `library:archiveInbox` | `library:personal-write` |
| `library:artistCreditRules` | `library:read` |
| `library:backupStatus` | `library:read` |
| `library:changes` | `library:read` + `library:path` |
| `library:collectionResume` | `home:read` + `library:read` |
| `library:compareAlbums` | `library:read` |
| `library:comparePlaylists` | `library:read` |
| `library:createPlaylist` | `library:control` |
| `library:createTextPlaylist` | `library:control` |
| `library:editAlbumTag` | `library:personal-write` |
| `library:editAlbumVersions` | `library:control` |
| `library:editLinkedTracks` | `library:control` |
| `library:favorites:getAlbumStates` | `library:read` |
| `library:favorites:getAlbums` | `library:read` |
| `library:favorites:moveTrack` | `library:control` |
| `library:favorites:setAlbum` | `library:control` |
| `library:favorites:setTrack` | `library:control` |
| `library:findTrackInPlaylists` | `library:read` |
| `library:folderChildren` | `library:read` + `library:path` |
| `library:folderHealth` | `library:read` + `library:path` |
| `library:folderRoots` | `library:read` + `library:path` |
| `library:folderSettings` | `library:read` + `library:path` |
| `library:folderSummary` | `library:read` + `library:path` |
| `library:getAlbum` | `library:read` |
| `library:getAlbumForTrack` | `library:read` |
| `library:getAlbumTracks` | `library:read` |
| `library:getAlbums` | `library:read` |
| `library:getArtist` | `library:read` |
| `library:getArtistAlbums` | `library:read` |
| `library:getArtistArtwork` | `library:read` |
| `library:getArtistTracks` | `library:read` |
| `library:getArtists` | `library:read` |
| `library:getFolderWatch` | `library:read` + `library:path` |
| `library:getGenre` | `library:read` |
| `library:getGenreAlbums` | `library:read` |
| `library:getGenreTracks` | `library:read` |
| `library:getGenres` | `library:read` |
| `library:getLikedTrackIds` | `library:read` |
| `library:getLikedTracks` | `library:read` |
| `library:getLinkedTracks` | `library:read` |
| `library:getPlaybackBan` | `library:read` |
| `library:getPlaylistItems` | `library:read` |
| `library:getPlaylists` | `library:read` |
| `library:getScanLoudness` | `library:read` |
| `library:getSummary` | `library:read` |
| `library:getTrack` | `library:read` |
| `library:getTrackVersions` | `library:read` |
| `library:getTracks` | `library:read` |
| `library:getTracksByIds` | `library:read` |
| `library:hiddenContent` | `library:read` |
| `library:inbox` | `library:read` |
| `library:inspectPlaylist` | `library:read` |
| `library:issues` | `library:read` |
| `library:lastScan` | `library:read` + `library:path` |
| `library:listeningMix` | `home:read` + `library:read` |
| `library:lookupCharts` | `library:read` |
| `library:matchPlaylist` | `library:control` |
| `library:migratePlaylist` | `library:control` |
| `library:notes` | `library:read` |
| `library:pinPlaylist` | `library:control` |
| `library:playQuery` | `library:read` + `queue:control` |
| `library:playlistBackups` | `library:read` |
| `library:playlistDuplicates` | `library:read` |
| `library:playlistRevisions` | `library:read` |
| `library:playlistSummaries` | `library:read` |
| `library:playlistSummary` | `library:read` |
| `library:playlists:createSmart` | `library:control` |
| `library:playlists:delete` | `library:playlist-delete` |
| `library:playlists:freeze` | `library:control` |
| `library:playlists:get` | `library:read` |
| `library:playlists:getRules` | `library:read` |
| `library:playlists:list` | `library:read` |
| `library:playlists:moveItem` | `library:control` |
| `library:playlists:previewRules` | `library:read` |
| `library:playlists:updateRules` | `library:control` |
| `library:previewTextPlaylist` | `library:read` |
| `library:removePlaylistItems` | `library:control` |
| `library:reorderPlaylistItems` | `library:control` |
| `library:repairPlaylist` | `library:control` |
| `library:reviewIssue` | `library:personal-write` |
| `library:search` | `library:read` |
| `library:searchCharts` | `library:read` |
| `library:searchFolders` | `library:read` + `library:path` |
| `library:searchLyricLines` | `library:read` + `lyrics:read` |
| `library:searchNavigation` | `library:read` + `library:path` |
| `library:searchTracks` | `library:read` |
| `library:setAlbumHidden` | `library:personal-write` |
| `library:setAlbumRating` | `library:personal-write` |
| `library:setPlaybackBan` | `library:personal-write` |
| `library:setPlaylistSort` | `library:control` |
| `library:setTrackNote` | `library:personal-write` |
| `library:setTrackRatings` | `library:personal-write` |
| `library:setTracksHidden` | `library:personal-write` |
| `library:setTracksVocal` | `library:personal-write` |
| `library:shufflePlaylist` | `library:read` + `queue:control` |
| `library:songProfile` | `home:read` + `library:read` |
| `library:tags:addTracks` | `library:personal-write` |
| `library:tags:change` | `library:personal-write` |
| `library:tags:colors` | `library:read` |
| `library:tags:getItems` | `library:read` |
| `library:tags:list` | `library:read` |
| `library:tags:setColor` | `library:personal-write` |
| `library:textRecordings` | `library:read` |
| `library:toggleAlbumLiked` | `library:control` |
| `library:toggleTrackLiked` | `library:control` |
| `library:trackFavoriteStates` | `library:read` |
| `library:trackReviews` | `library:read` |
| `library:trackSkipStats` | `library:read` |
| `library:updatePlaylist` | `library:control` |
| `library:versionGroups` | `library:read` |
| `lyrics:applyCustom` | `lyrics:write` |
| `lyrics:applyProvider` | `lyrics:write` |
| `lyrics:clearCache` | `lyrics:write` |
| `lyrics:editCurrent` | `lyrics:write` |
| `lyrics:fillMissing` | `lyrics:write` |
| `lyrics:get` | `lyrics:read` |
| `lyrics:getCurrent` | `lyrics:read` |
| `lyrics:inspectCompletion` | `lyrics:read` |
| `lyrics:listProviders` | `lyrics:read` |
| `lyrics:markInstrumental` | `lyrics:write` |
| `lyrics:providers` | `lyrics:read` |
| `lyrics:providers:list` | `lyrics:read` |
| `lyrics:search` | `lyrics:read` + `network:request` |
| `lyrics:setCurrentOffset` | `lyrics:write` |
| `lyrics:setOffset` | `lyrics:write` |
| `lyrics:upgradeWordTiming` | `lyrics:write` |
| `media:current` | `playback:read` |
| `media:getBroadcast` | `playback:read` |
| `metadata:providers:list` | `metadata:read` |
| `metadata:reload` | `library:control` |
| `playback:controlTrack` | `playback:control` |
| `playback:cycleRepeat` | `playback:control` |
| `playback:editSegmentLoop` | `playback:control` |
| `playback:editSkips` | `playback:control` + `library:personal-write` |
| `playback:getBehavior` | `playback:read` |
| `playback:getClock` | `playback:read` |
| `playback:getHighlights` | `playback:read` |
| `playback:getPlaylistRule` | `playback:read` |
| `playback:getPreferences` | `playback:read` |
| `playback:getRate` | `playback:read` |
| `playback:getRhythm` | `playback:read` |
| `playback:getSegmentLoop` | `playback:read` |
| `playback:getSmartRadio` | `playback:read` |
| `playback:getSpeed` | `playback:read` |
| `playback:getStatus` | `playback:read` |
| `playback:getStopPlan` | `playback:read` |
| `playback:getTransition` | `playback:read` |
| `playback:getTransport` | `playback:read` |
| `playback:getVolume` | `playback:read` |
| `playback:next` | `playback:control` |
| `playback:pause` | `playback:control` |
| `playback:play` | `playback:control` |
| `playback:previous` | `playback:control` |
| `playback:radioFeedback` | `playback:control` + `library:personal-write` |
| `playback:reduceRadioFrequency` | `playback:control` + `library:personal-write` |
| `playback:seek` | `playback:control` |
| `playback:seekTrack` | `playback:control` |
| `playback:setBehavior` | `playback:control` + `library:personal-write` |
| `playback:setPlaylistRule` | `playback:control` + `library:personal-write` |
| `playback:setPreference` | `playback:control` + `library:personal-write` |
| `playback:setRadioRules` | `playback:control` + `library:personal-write` |
| `playback:setRate` | `playback:control` |
| `playback:setRepeat` | `playback:control` |
| `playback:setRhythm` | `playback:control` + `library:personal-write` |
| `playback:setShuffle` | `playback:control` |
| `playback:setSoftwareVolume` | `playback:control` |
| `playback:setSpeed` | `playback:control` |
| `playback:setStopPlan` | `playback:control` |
| `playback:setVolume` | `playback:control` |
| `playback:setVolumePreference` | `playback:control` + `library:personal-write` |
| `playback:stop` | `playback:control` |
| `playback:toggle` | `playback:control` |
| `playback:toggleShuffle` | `playback:control` |
| `podcasts:episode` | `library:read` |
| `podcasts:episodes` | `library:read` |
| `podcasts:get` | `library:read` |
| `podcasts:latest` | `library:read` |
| `podcasts:list` | `library:read` |
| `podcasts:markPlayed` | `library:personal-write` |
| `podcasts:next` | `library:read` |
| `presence:steam:clearTemporaryStatus` | `presence:control` |
| `presence:steam:getStatus` | `presence:control` |
| `presence:steam:setTemporaryStatus` | `presence:control` |
| `queue:cancelPrepared` | `queue:control` |
| `queue:clear` | `queue:control` |
| `queue:enqueueTrack` | `queue:control` |
| `queue:get` | `queue:read` |
| `queue:getLastEdit` | `queue:read` |
| `queue:getPage` | `queue:read` |
| `queue:getState` | `queue:read` |
| `queue:getStats` | `queue:read` |
| `queue:getUpcoming` | `queue:read` |
| `queue:moveItem` | `queue:control` |
| `queue:playAlbum` | `queue:control` |
| `queue:playArtist` | `queue:control` |
| `queue:playGenre` | `queue:control` |
| `queue:playItem` | `queue:control` |
| `queue:playLiked` | `queue:control` |
| `queue:playPlaylist` | `queue:control` |
| `queue:playTrack` | `queue:control` |
| `queue:prepareNext` | `queue:control` |
| `queue:recommendationContext` | `queue:read` |
| `queue:removeItem` | `queue:control` |
| `queue:reorder` | `queue:control` |
| `queue:replaceWithHistory` | `home:read` + `library:read` + `queue:control` |
| `queue:replaceWithSample` | `library:read` + `queue:control` |
| `queue:search` | `queue:read` |
| `queue:selection` | `queue:control` |
| `queue:submitTracks` | `queue:control` |
| `radio:get` | `library:read` |
| `radio:history` | `library:read` |
| `radio:list` | `library:read` |
| `sleep-timer:afterTrack` | `sleep-timer:control` |
| `sleep-timer:cancel` | `sleep-timer:control` |
| `sleep-timer:getStatus` | `sleep-timer:control` |
| `sleep-timer:start` | `sleep-timer:control` |
| `storage:cache:get` | `fs:plugin` |
| `storage:cache:remove` | `fs:plugin` |
| `storage:cache:set` | `fs:plugin` |
| `storage:file:cache:get` | `fs:plugin` |
| `storage:file:cache:remove` | `fs:plugin` |
| `storage:file:cache:set` | `fs:plugin` |
| `storage:file:get` | `fs:plugin` |
| `storage:file:records:get` | `fs:plugin` |
| `storage:file:records:list` | `fs:plugin` |
| `storage:file:records:remove` | `fs:plugin` |
| `storage:file:records:set` | `fs:plugin` |
| `storage:file:remove` | `fs:plugin` |
| `storage:file:set` | `fs:plugin` |
| `storage:records:get` | `fs:plugin` |
| `storage:records:list` | `fs:plugin` |
| `storage:records:remove` | `fs:plugin` |
| `storage:records:set` | `fs:plugin` |

### 运行器动作 · Runner actions

| ID | 声明权限 / Permissions |
| --- | --- |
| `agent:run` | `agent:runtime` |
| `artwork:watchPalette` | `playback:read` |
| `files:export` | `fs:export` |
| `files:exportPoster` | `fs:export` |
| `mediaImport.cancel` | `system:full` + `network:request` + `fs:plugin` |
| `mediaImport.chooseDirectory` | `system:full` + `network:request` + `fs:plugin` |
| `mediaImport.lookup` | `system:full` + `network:request` + `fs:plugin` |
| `mediaImport.start` | `system:full` + `network:request` + `fs:plugin` |
| `mediaImport.state` | `system:full` + `network:request` + `fs:plugin` |
| `network:cancel` | `network:request` |
| `network:get` | `network:request` |
| `network:request` | `network:request` |
| `sandbox.destroy` | `system:full` + `network:request` |
| `sandbox.evaluate` | `system:full` + `network:request` |
| `settings:get` | `fs:plugin` |
| `settings:set` | `fs:plugin` |
| `sources.cancelCollection` | `playback:control` |
| `sources.collectionStatus` | `playback:control` |
| `sources.playCollection` | `playback:control` |
| `sources:relay` | `sources:relay` |
| `storage:get` | `fs:plugin` |
| `storage:isSecure` | `fs:plugin` |
| `storage:remove` | `fs:plugin` |
| `storage:set` | `fs:plugin` |
| `trusted:invoke` | `system:full` |
| `ui:chooseRhythmSkin` | `system:full` + `network:request` + `fs:plugin` |
| `ui:notify` | — |
| `ui:openPanel` | — |
| `ui:openSourceLink` | — |
| `web.cancelRequests` | `system:full` + `network:request` + `fs:plugin` |
| `web.close` | `system:full` + `network:request` + `fs:plugin` |
| `web.configure` | `system:full` + `network:request` + `fs:plugin` |
| `web.fetchJson` | `system:full` + `network:request` + `fs:plugin` |
| `web.fetchText` | `system:full` + `network:request` + `fs:plugin` |
| `web.logout` | `system:full` + `network:request` + `fs:plugin` |
| `web.open` | `system:full` + `network:request` + `fs:plugin` |
| `web.state` | `system:full` + `network:request` + `fs:plugin` |

### 原版事件 · Events

| ID | 声明权限 / Permissions |
| --- | --- |
| `artwork:palette-changed` | `playback:read` |
| `audio:dsp:changed` | `audio:dsp-read` |
| `audio:levels` | `audio:spectrum` |
| `audio:output:processing-changed` | `audio:output-read` |
| `audio:signal-path:changed` | `audio:output-read` |
| `audio:spectrum` | `audio:spectrum` |
| `covers:providers-changed` | `covers:read` |
| `history:changed` | `home:read` |
| `host:policy-changed` | `playback:read` |
| `library:changed` | `library:read` |
| `library:liked-changed` | `library:read` |
| `library:playlists-changed` | `library:read` |
| `library:watch-changed` | `library:read` |
| `lyrics:changed` | `lyrics:read` |
| `lyrics:providers-changed` | `lyrics:read` |
| `media:broadcast-changed` | `playback:read` |
| `metadata:providers-changed` | `metadata:read` |
| `playback:behavior-changed` | `playback:read` |
| `playback:clock` | `playback:read` |
| `playback:highlights-changed` | `playback:read` |
| `playback:preferences-changed` | `playback:read` |
| `playback:rhythm-changed` | `playback:read` |
| `playback:segment-loop-changed` | `playback:read` |
| `playback:smart-radio-changed` | `playback:read` |
| `playback:speed-changed` | `playback:read` |
| `playback:status` | `playback:read` |
| `playback:stop-plan-changed` | `playback:read` |
| `playback:transition-changed` | `playback:read` |
| `playback:volume-changed` | `playback:read` |
| `podcasts:changed` | `library:read` |
| `queue:changed` | `queue:read` |
| `radio:changed` | `library:read` |
| `settings:changed` | `fs:plugin` |
| `sleep-timer:tick` | `sleep-timer:control` |
