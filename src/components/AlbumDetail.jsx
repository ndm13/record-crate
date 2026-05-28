import { Show } from 'solid-js';
import db from '../db';

export default function AlbumDetail(props) {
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
            <div class="detail-header">
              <h2>Album Details</h2>
              <button onClick={handleDelete} class="btn-danger">
                Remove from Crate
              </button>
            </div>
            
            <div class="detail-body">
              {/* Cover Art Display in Details Panel */}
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

              <div class="detail-info-group">
                <div class="detail-row">
                  <span class="label">Title</span>
                  <span class="value title-value">{album().title}</span>
                </div>
                <div class="detail-row">
                  <span class="label">Artist</span>
                  <span class="value artist-value">{album().artist}</span>
                </div>
                <div class="detail-row">
                  <span class="label">Type</span>
                  <span class="value">{album().type || 'Album'}</span>
                </div>
                <div class="detail-row">
                  <span class="label">Release Date</span>
                  <span class="value">{album().firstReleaseDate || 'Unknown'}</span>
                </div>
                <div class="detail-row">
                  <span class="label">MusicBrainz ID (MBID)</span>
                  <span class="value code-value">{album().mbid}</span>
                </div>
                <div class="detail-row">
                  <span class="label">Added to Crate</span>
                  <span class="value">{formattedDate(album().addedAt)}</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </Show>
    </div>
  );
}
