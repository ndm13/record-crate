import { from, For, Show, createSignal } from 'solid-js';
import { liveQuery } from 'dexie';
import db from '../db';
import { getCoverArtUrl } from '../api';

function CrateItem(props) {
  const { album } = props;
  const [cover, setCover] = createSignal(album.coverUrl);
  const [imgError, setImgError] = createSignal(false);

  // Lazy resolution for older records without coverUrl field
  if (album.coverUrl === undefined) {
    getCoverArtUrl(album.mbid).then(url => {
      const resolved = url || '';
      setCover(resolved);
      db.albums.update(album.id, { coverUrl: resolved });
    }).catch(err => {
      console.warn('Failed lazy cover lookup:', err);
    });
  }

  const isSelected = () => props.selectedId() === album.id;

  return (
    <div 
      class={`crate-item ${isSelected() ? 'selected' : ''}`}
      onClick={() => props.onSelect(album)}
    >
      <div class="crate-sleeve">
        <Show 
          when={cover() && !imgError()} 
          fallback={
            <div class="sleeve-placeholder">
              <span class="icon-disc">💿</span>
            </div>
          }
        >
          <img 
            src={cover()} 
            alt={album.title} 
            class="cover-image"
            onError={() => setImgError(true)}
          />
        </Show>
      </div>
      <div class="crate-item-meta">
        <span class="item-title">{album.title}</span>
        <span class="item-artist">{album.artist}</span>
      </div>
    </div>
  );
}

export default function AlbumList(props) {
  const albums = from(
    liveQuery(() => db.albums.orderBy('addedAt').toArray())
  );

  const getGenreCounts = () => {
    const list = albums();
    if (!list) return {};
    const counts = {};
    list.forEach(album => {
      if (album.genres) {
        album.genres.forEach(genre => {
          counts[genre] = (counts[genre] || 0) + 1;
        });
      }
    });
    return counts;
  };

  const getAlbumsList = () => {
    const list = albums();
    if (!list) return [];
    let result = [...list].reverse();
    if (props.activeGenre()) {
      result = result.filter(album => 
        album.genres && album.genres.some(g => g.toLowerCase() === props.activeGenre().toLowerCase())
      );
    }
    return result;
  };

  return (
    <div class="album-list-section">
      <div class="list-header-row">
        <h2>Your Crate</h2>
        <select 
          value={props.activeGenre() || ''} 
          onChange={(e) => {
            const val = e.target.value;
            if (val) {
              props.onGenreSelect(val);
            } else {
              props.onClearGenre();
            }
          }}
          class="genre-select-dropdown"
          title="Filter crate by genre"
        >
          <option value="">All Genres</option>
          <For each={Object.entries(getGenreCounts()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))}>
            {([genre, count]) => (
              <option value={genre}>{genre} ({count})</option>
            )}
          </For>
        </select>
      </div>
      
      <Show when={props.activeGenre()}>
        <div class="filter-status-bar">
          <span class="filter-label">Filter:</span>
          <span class="filter-value">{props.activeGenre()}</span>
          <button onClick={props.onClearGenre} class="btn-clear-filter" title="Clear Filter">
            <i class="fa-solid fa-xmark"></i>
          </button>
        </div>
      </Show>
      
      <Show 
        when={getAlbumsList().length > 0} 
        fallback={
          <div class="empty-crate">
            <Show 
              when={props.activeGenre()} 
              fallback={"Your crate is empty. Search and add some records above!"}
            >
              No records in your crate match the genre "{props.activeGenre()}"
            </Show>
          </div>
        }
      >
        <div class="crate-grid">
          <For each={getAlbumsList()}>
            {(album) => (
              <CrateItem 
                album={album}
                selectedId={props.selectedId}
                onSelect={props.onSelect}
              />
            )}
          </For>
        </div>
      </Show>
    </div>
  );
}
