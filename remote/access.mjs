// Keep the internet-facing routine API limited to reviewed ECHO operations.
const reads = new Set([
    'sources.list', 'sources.search', 'sources.browse',
    'library.query', 'library.summary', 'library.track', 'library.tracksByIds',
    'library.searchTracks', 'library.album', 'library.albumForTrack', 'library.albumDetails',
    'library.albumTracks', 'library.albumVersions', 'library.relatedAlbums', 'library.artist',
    'library.artistByName', 'library.artistDetails', 'library.artistTracks', 'library.artistAlbums',
    'library.artistCredits', 'library.albumCredits', 'library.trackArtistCredits',
    'library.genres', 'library.genreAlbums', 'library.genreTracks', 'library.facets',
    'library.trackFavoriteStates', 'library.albumFavoriteStates',
    'library.playlistTracks', 'library.playlistItems', 'library.playlistSummary',
    'library.playlistSummaries', 'library.playlistGroups', 'library.playlistsInGroup',
    'library.findTrackInPlaylists', 'library.smart.rules', 'library.smart.preview',
    'library.smart.previewSummary', 'library.tags.list', 'library.tags.items',
    'playback.get', 'playback.getClock', 'playback.getTransport', 'playback.getCurrentTrack',
    'playback.getMusicMetadata', 'playback.getRate', 'playback.getSpeed', 'playback.getSegmentLoop',
    'playback.bookmarks.list', 'playback.savedSegments.list',
    'queue.get', 'queue.getWindow', 'queue.search', 'queue.saved.list',
    'audio.getAnalysis', 'audio.getSignalPath', 'audio.dsp.getGraph', 'audio.dsp.getRackOrder',
    'audio.output.getStatus', 'audio.output.listDevices',
    'artwork.track', 'artwork.album', 'artwork.artist', 'artwork.current', 'artwork.getPalette',
    'lyrics.get', 'lyrics.getCurrent', 'lyrics.readTrack', 'sleepTimer.getStatus',
]);

const controls = new Set([
    'library.playPlaylist', 'library.queuePlaylist', 'library.createPlaylist', 'library.renamePlaylist',
    'library.updatePlaylist', 'library.movePlaylistTrack', 'library.movePlaylistItem',
    'library.appendPlaylistTracks', 'library.prependPlaylistTracks', 'library.removePlaylistItems',
    'library.setPlaylistTracks', 'library.transferPlaylistItems', 'library.setLiked',
    'library.setAlbumLiked', 'library.toggleTrackLiked', 'library.toggleAlbumLiked',
    'library.setTracksLiked', 'library.setArtistFavorite',
    'playback.control', 'playback.seekTrack', 'playback.setRate', 'playback.setSpeed',
    'playback.editSegmentLoop', 'playback.bookmarks.edit', 'playback.savedSegments.play',
    'queue.submit', 'queue.edit', 'queue.editItem', 'queue.playAt', 'queue.playItem',
    'queue.saved.save', 'queue.saved.restore', 'audio.output.setOutput',
    'audio.output.setComputeBackend',
    'audio.dsp.applyGraph', 'audio.dsp.setRackOrder',
    'lyrics.setOffset', 'lyrics.setCurrentOffset', 'sleepTimer.start', 'sleepTimer.cancel',
]);

export function permits(level, method) {
    return level === 'owner' || (level === 'read' && reads.has(method))
        || (level === 'control' && (reads.has(method) || controls.has(method)));
}
