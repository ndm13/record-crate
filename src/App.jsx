import { createSignal, Show } from 'solid-js';
import db from './db';
import AddAlbum from './components/AddAlbum';
import AlbumList from './components/AlbumList';
import AlbumDetail from './components/AlbumDetail';
import './App.css';

function App() {
  const [selectedAlbum, setSelectedAlbum] = createSignal(null);
  const [showSearchModal, setShowSearchModal] = createSignal(false);

  const handleSelectAlbum = (album) => {
    setSelectedAlbum(album);
  };

  const handleDeselect = () => {
    setSelectedAlbum(null);
  };

  // Export crate as JSON file
  const handleExport = async () => {
    try {
      const albums = await db.albums.toArray();
      const dataStr = JSON.stringify(albums, null, 2);
      const blob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `record-crate-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      alert('Failed to export crate database: ' + err.message);
    }
  };

  // Import crate from JSON file (avoiding duplicates)
  const handleImport = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const albums = JSON.parse(event.target.result);
        if (!Array.isArray(albums)) {
          throw new Error('Data is not a valid list of albums.');
        }
        
        if (confirm(`Are you sure you want to import ${albums.length} albums? This will add them to your current crate.`)) {
          let addedCount = 0;
          for (const album of albums) {
            const exists = await db.albums.where('mbid').equals(album.mbid).first();
            if (!exists) {
              await db.albums.add({
                mbid: album.mbid,
                title: album.title,
                artist: album.artist,
                type: album.type || 'Album',
                firstReleaseDate: album.firstReleaseDate || '',
                coverUrl: album.coverUrl || '',
                addedAt: album.addedAt || Date.now()
              });
              addedCount++;
            }
          }
          alert(`Successfully imported ${addedCount} new albums!`);
        }
      } catch (err) {
        alert('Failed to import file. Make sure it is a valid record-crate JSON file. Error: ' + err.message);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div class="app-container">
      <header class="app-header">
        <div class="header-main">
          <div class="logo-area">
            <span class="disc-spinner">💿</span>
            <h1>Record Crate</h1>
          </div>
          <p class="subtitle">Your personal vinyl backlog & album recommendations stack</p>
        </div>
        
        <div class="header-actions">
          <button onClick={() => setShowSearchModal(true)} class="btn-primary btn-sm">
            <i class="fa-solid fa-plus"></i> Add to Crate
          </button>
          <button onClick={handleExport} class="btn-secondary btn-sm">
            <i class="fa-solid fa-download"></i> Export Crate
          </button>
          <label class="btn-secondary btn-sm file-input-label">
            <i class="fa-solid fa-upload"></i> Import Crate
            <input type="file" accept=".json" onChange={handleImport} class="hidden-file-input" />
          </label>
        </div>
      </header>

      <main class="app-main">
        <div class="left-panel">
          <section class="section-card list-section">
            <AlbumList 
              onSelect={handleSelectAlbum} 
              selectedId={() => selectedAlbum() ? selectedAlbum().id : null} 
            />
          </section>
        </div>

        {/* Mobile drawer backdrop */}
        <Show when={selectedAlbum()}>
          <div class="drawer-backdrop" onClick={handleDeselect}></div>
        </Show>

        <div class={`right-panel ${selectedAlbum() ? 'drawer-open' : ''}`}>
          <section class="section-card detail-section">
            <AlbumDetail 
              album={selectedAlbum} 
              onDelete={handleDeselect} 
            />
          </section>
        </div>
      </main>

      {/* Add Album Search Modal Popup Overlay */}
      <Show when={showSearchModal()}>
        <div class="modal-backdrop" onClick={() => setShowSearchModal(false)}>
          <div class="modal-content" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => setShowSearchModal(false)} class="modal-close-btn">
              <i class="fa-solid fa-xmark"></i>
            </button>
            <AddAlbum onClose={() => setShowSearchModal(false)} />
          </div>
        </div>
      </Show>
      
      <footer class="app-footer">
        <p>Record Crate PWA • Local-first storage backed by Dexie.js & MusicBrainz</p>
      </footer>
    </div>
  );
}

export default App;
