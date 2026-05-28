import { createSignal, For, Show } from 'solid-js';
import db from '../db';
import { searchAlbums, getCoverArtUrl } from '../api';

export default function AddAlbum(props) {
  const [artist, setArtist] = createSignal('');
  const [title, setTitle] = createSignal('');
  const [results, setResults] = createSignal([]);
  const [loading, setLoading] = createSignal(false);
  const [error, setError] = createSignal('');
  const [successMsg, setSuccessMsg] = createSignal('');

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!artist().trim() && !title().trim()) {
      setError('Please enter at least an artist or an album title.');
      return;
    }

    setLoading(true);
    setError('');
    setSuccessMsg('');
    setResults([]);

    try {
      const searchResults = await searchAlbums(artist(), title());
      if (searchResults.length === 0) {
        setError('No albums found matching those terms.');
      } else {
        setResults(searchResults);
      }
    } catch (err) {
      setError(err.message || 'An error occurred during search.');
    } finally {
      setLoading(false);
    }
  };

  const handleAddAlbum = async (album) => {
    setError('');
    setSuccessMsg('');

    try {
      // Avoid adding duplicate MBIDs
      const exists = await db.albums.where('mbid').equals(album.mbid).first();
      if (exists) {
        setError(`"${album.title}" by ${album.artist} is already in your crate!`);
        return;
      }

      const coverUrl = await getCoverArtUrl(album.mbid);

      await db.albums.add({
        mbid: album.mbid,
        title: album.title,
        artist: album.artist,
        artistMbid: album.artistMbid || '',
        type: album.type,
        firstReleaseDate: album.firstReleaseDate,
        coverUrl: coverUrl || '',
        addedAt: Date.now()
      });

      setSuccessMsg(`Added "${album.title}" to your crate.`);
      
      // Clear inputs and search results
      setArtist('');
      setTitle('');
      setResults([]);

      // Automatically close modal after a short delay so user sees success message
      if (props.onClose) {
        setTimeout(() => {
          props.onClose();
        }, 800);
      }
    } catch (err) {
      setError('Failed to add album to the database.');
      console.error(err);
    }
  };

  return (
    <div class="add-album-card">
      <h2>Add to Crate</h2>
      <form onSubmit={handleSearch} class="search-form">
        <div class="input-group">
          <label for="artist">Artist</label>
          <input
            id="artist"
            type="text"
            placeholder="e.g. Joy Division"
            value={artist()}
            onInput={(e) => setArtist(e.target.value)}
          />
        </div>
        <div class="input-group">
          <label for="title">Album Title</label>
          <input
            id="title"
            type="text"
            placeholder="e.g. Unknown Pleasures"
            value={title()}
            onInput={(e) => setTitle(e.target.value)}
          />
        </div>
        <button type="submit" disabled={loading()} class="btn-primary">
          {loading() ? 'Searching...' : 'Search MusicBrainz'}
        </button>
      </form>

      <Show when={error()}>
        <div class="alert alert-error">{error()}</div>
      </Show>
      
      <Show when={successMsg()}>
        <div class="alert alert-success">{successMsg()}</div>
      </Show>

      <Show when={results().length > 0}>
        <div class="search-results">
          <h3>Search Results</h3>
          <ul class="results-list">
            <For each={results()}>
              {(album) => (
                <li class="result-item">
                  <div class="result-info">
                    <span class="result-title">{album.title}</span>
                    <span class="result-artist">by {album.artist}</span>
                    <span class="result-meta">
                      {album.type} • {album.firstReleaseDate.substring(0, 4)}
                    </span>
                  </div>
                  <button 
                    onClick={() => handleAddAlbum(album)} 
                    class="btn-secondary"
                  >
                    Add to Crate
                  </button>
                </li>
              )}
            </For>
          </ul>
        </div>
      </Show>
    </div>
  );
}
