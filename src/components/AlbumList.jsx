import { from, For, Show } from 'solid-js';
import { liveQuery } from 'dexie';
import db from '../db';

export default function AlbumList(props) {
  // Use liveQuery to watch IndexedDB, and Solid's from() to unwrap it reactively.
  // We reverse the array to show the most recently added albums at the top.
  const albums = from(
    liveQuery(() => db.albums.orderBy('addedAt').toArray())
  );

  const getAlbumsList = () => {
    const list = albums();
    if (!list) return [];
    return [...list].reverse();
  };

  return (
    <div class="album-list-section">
      <h2>Your Crate</h2>
      
      <Show 
        when={getAlbumsList().length > 0} 
        fallback={<div class="empty-crate">Your crate is empty. Search and add some records above!</div>}
      >
        <div class="crate-grid">
          <For each={getAlbumsList()}>
            {(album) => {
              const isSelected = () => props.selectedId() === album.id;
              return (
                <div 
                  class={`crate-item ${isSelected() ? 'selected' : ''}`}
                  onClick={() => props.onSelect(album)}
                >
                  <div class="crate-sleeve">
                    {/* Cover art placeholder for Milestone 1 */}
                    <div class="sleeve-placeholder">
                      <span class="icon-disc">💿</span>
                    </div>
                  </div>
                  <div class="crate-item-meta">
                    <span class="item-title">{album.title}</span>
                    <span class="item-artist">{album.artist}</span>
                  </div>
                </div>
              );
            }}
          </For>
        </div>
      </Show>
    </div>
  );
}
