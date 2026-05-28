import { Show, createSignal, createEffect, For } from 'solid-js';
import db from '../db';
import { getAlbumDetails, extractStreamingLinks, fetchOdesliLinks, extractGenres } from '../api';

export default function AlbumDetail(props) {
  const [links, setLinks] = createSignal({});
  const [genres, setGenres] = createSignal([]);
  const [artistMbid, setArtistMbid] = createSignal('');
  const [loadingLinks, setLoadingLinks] = createSignal(false);

  const handleDelete = async () => {
    const album = props.album();
    if (!album) return;

    if (confirm(`Are you sure you want to remove "${album.title}" from your crate?`)) {
      try {
        await db.albums.delete(album.id);
        props.onDelete(); // Notify parent to deselect
      } catch (err) {
        console.error('Failed to delete album:', err);
      }
    }
  };

  // Watch selected album and fetch streaming links and genres asynchronously
  createEffect(async () => {
    const album = props.album();
    setLinks({});
    setGenres([]);
    setArtistMbid(album?.artistMbid || '');
    if (!album) return;

    // Load instantly from IndexedDB cache if available
    if (album.genres && album.streamingLinks) {
      setGenres(album.genres);
      setLinks(album.streamingLinks);
      setLoadingLinks(false);
      return;
    }

    setLoadingLinks(true);
    try {
      // 1. Fetch details from MusicBrainz including relationships and genres
      const details = await getAlbumDetails(album.mbid);
      const directLinks = extractStreamingLinks(details);
      const genreNames = extractGenres(details);
      
      const finalGenres = genreNames.slice(0, 4);
      setGenres(finalGenres); // Show top 4 genres
      
      // Resolve and cache artist MBID if available and not already saved
      const artistCredit = details['artist-credit'] || [];
      const resolvedArtistMbid = artistCredit[0]?.artist?.id || '';
      if (resolvedArtistMbid) {
        setArtistMbid(resolvedArtistMbid);
      }
      let resolvedLinks = { ...directLinks };

      // 2. If we found a direct streaming URL, resolve with Odesli to get other platforms
      const sourceUrl = directLinks.spotify || directLinks.apple || directLinks.youtube;
      if (sourceUrl) {
        const odesliData = await fetchOdesliLinks(sourceUrl);
        if (odesliData) {
          const bp = odesliData.linksByPlatform || {};
          resolvedLinks = {
            spotify: bp.spotify?.url || directLinks.spotify || '',
            apple: bp.appleMusic?.url || directLinks.apple || '',
            youtube: bp.youtubeMusic?.url || bp.youtube?.url || directLinks.youtube || '',
            bandcamp: directLinks.bandcamp || '',
            discogs: directLinks.discogs || '',
            odesliPage: odesliData.pageUrl || ''
          };
        }
      }
      
      setLinks(resolvedLinks);

      // Cache details in database to avoid future network requests
      const updates = {
        genres: finalGenres,
        streamingLinks: resolvedLinks
      };
      if (resolvedArtistMbid && !album.artistMbid) {
        updates.artistMbid = resolvedArtistMbid;
      }
      db.albums.update(album.id, updates).catch(err => {
        console.warn('Failed to cache details in IndexedDB:', err);
      });
    } catch (e) {
      console.warn("Failed resolving links/genres:", e);
    } finally {
      setLoadingLinks(false);
    }
  });

  const formattedDate = (timestamp) => {
    if (!timestamp) return '';
    return new Date(timestamp).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Helper getters for playback links (returns direct resolved URL or fallback search URL)
  const getSpotifyUrl = (album) => {
    return links().spotify || `https://open.spotify.com/search/${encodeURIComponent(album.artist + ' ' + album.title)}`;
  };
  
  const getAppleUrl = (album) => {
    return links().apple || `https://music.apple.com/search?term=${encodeURIComponent(album.artist + ' ' + album.title)}`;
  };

  const getYoutubeUrl = (album) => {
    return links().youtube || `https://music.youtube.com/search?q=${encodeURIComponent(album.artist + ' ' + album.title)}`;
  };

  return (
    <div class="album-detail-card">
      <Show 
        when={props.album()} 
        fallback={
          <div class="no-selection">
            <span class="disc-icon-large">💿</span>
            <p>Select an album from your crate to view details</p>
          </div>
        }
      >
        {(album) => (
          <div class="detail-content">
            <div class="drawer-handle"></div>
            <div class="detail-header">
              <h2>Album Details</h2>
              <div class="detail-header-actions">
                <button onClick={handleDelete} class="btn-danger btn-sm">
                  Remove
                </button>
                <button onClick={props.onDelete} class="btn-secondary btn-sm mobile-close-btn">
                  Close
                </button>
              </div>
            </div>
            
            <div class="detail-body">
              {/* Cover Art and Title Header Group (Horizontal Layout) */}
              <div class="detail-header-info">
                <div class="detail-artwork-area">
                  <Show 
                    when={album().coverUrl} 
                    fallback={
                      <div class="detail-cover-placeholder">
                        <span class="placeholder-disc">💿</span>
                      </div>
                    }
                  >
                    <img 
                      src={album().coverUrl} 
                      alt={album().title} 
                      class="detail-cover-image" 
                    />
                  </Show>
                </div>
                
                <div class="detail-title-group">
                  <div class="title-and-year">
                    <a 
                      href={`https://musicbrainz.org/release-group/${album().mbid}`}
                      target="_blank" 
                      rel="noopener noreferrer"
                      class="title-link"
                      title="View on MusicBrainz"
                    >
                      <span class="value title-value">{album().title}</span>
                    </a>
                    <Show when={album().firstReleaseDate}>
                      <span class="detail-header-year">({album().firstReleaseDate.substring(0, 4)})</span>
                    </Show>
                  </div>
                  <a 
                    href={artistMbid() ? `https://musicbrainz.org/artist/${artistMbid()}` : `https://musicbrainz.org/search?query=artist%3A%22${encodeURIComponent(album().artist)}%22&type=artist`}
                    target="_blank" 
                    rel="noopener noreferrer"
                    class="artist-link"
                    title={artistMbid() ? "View Artist on MusicBrainz" : "Search Artist on MusicBrainz"}
                  >
                    <span class="value artist-value">by {album().artist}</span>
                  </a>
                </div>
              </div>

              {/* Genre Tags Block above listen links */}
              <Show when={genres().length > 0}>
                <div class="detail-genres-container">
                  <For each={genres()}>
                    {(genre) => (
                      <span 
                        onClick={() => props.onGenreClick?.(genre)} 
                        class="genre-tag"
                        title={`Filter crate by ${genre}`}
                      >
                        {genre}
                      </span>
                    )}
                  </For>
                </div>
              </Show>

              {/* Streaming Playback Services Section */}
              <div class="detail-playback-section">
                <h3>Listen On</h3>
                <Show when={loadingLinks()}>
                  <div class="loading-links">Resolving playback links...</div>
                </Show>
                
                <div class="playback-buttons">
                  <a 
                    href={getSpotifyUrl(album())} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    class={`play-btn spotify ${links().spotify ? 'direct' : 'search'}`}
                  >
                    <span class="service-icon"><i class="fa-brands fa-spotify"></i></span>
                    <span class="service-name">Spotify</span>
                    <span class="badge">{links().spotify ? 'Direct' : 'Search'}</span>
                  </a>

                  <a 
                    href={getAppleUrl(album())} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    class={`play-btn apple ${links().apple ? 'direct' : 'search'}`}
                  >
                    <span class="service-icon"><i class="fa-brands fa-apple"></i></span>
                    <span class="service-name">Apple Music</span>
                    <span class="badge">{links().apple ? 'Direct' : 'Search'}</span>
                  </a>

                  <a 
                    href={getYoutubeUrl(album())} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    class={`play-btn youtube ${links().youtube ? 'direct' : 'search'}`}
                  >
                    <span class="service-icon"><i class="fa-brands fa-youtube"></i></span>
                    <span class="service-name">YouTube Music</span>
                    <span class="badge">{links().youtube ? 'Direct' : 'Search'}</span>
                  </a>
                  
                  <Show when={links().bandcamp}>
                    <a 
                      href={links().bandcamp} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      class="play-btn bandcamp direct"
                    >
                      <span class="service-icon"><i class="fa-brands fa-bandcamp"></i></span>
                      <span class="service-name">Bandcamp</span>
                      <span class="badge">Direct</span>
                    </a>
                  </Show>
                  
                  <Show when={links().discogs}>
                    <a 
                      href={links().discogs} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      class="play-btn discogs direct"
                    >
                      <span class="service-icon"><i class="fa-solid fa-record-vinyl"></i></span>
                      <span class="service-name">Discogs</span>
                      <span class="badge">Info</span>
                    </a>
                  </Show>

                  <Show when={links().odesliPage}>
                    <a 
                      href={links().odesliPage} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      class="play-btn odesli direct"
                    >
                      <span class="service-icon"><i class="fa-solid fa-link"></i></span>
                      <span class="service-name">Odesli Page</span>
                      <span class="badge">All Links</span>
                    </a>
                  </Show>
                </div>
              </div>

              {/* Simple Footer String */}
              <footer class="detail-footer-info">
                Added to crate <strong>{formattedDate(album().addedAt)}</strong>
              </footer>
            </div>
          </div>
        )}
      </Show>
    </div>
  );
}
