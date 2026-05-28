import { createSignal } from 'solid-js';
import AddAlbum from './components/AddAlbum';
import AlbumList from './components/AlbumList';
import AlbumDetail from './components/AlbumDetail';
import './App.css';

function App() {
  const [selectedAlbum, setSelectedAlbum] = createSignal(null);

  const handleSelectAlbum = (album) => {
    setSelectedAlbum(album);
  };

  const handleDeselect = () => {
    setSelectedAlbum(null);
  };

  return (
    <div class="app-container">
      <header class="app-header">
        <div class="logo-area">
          <span class="disc-spinner">💿</span>
          <h1>Record Crate</h1>
        </div>
        <p class="subtitle">Your personal vinyl backlog & album recommendations stack</p>
      </header>

      <main class="app-main">
        <div class="left-panel">
          <section class="section-card search-section">
            <AddAlbum />
          </section>

          <section class="section-card list-section">
            <AlbumList 
              onSelect={handleSelectAlbum} 
              selectedId={() => selectedAlbum() ? selectedAlbum().id : null} 
            />
          </section>
        </div>

        <div class="right-panel">
          <section class="section-card detail-section">
            <AlbumDetail 
              album={selectedAlbum} 
              onDelete={handleDeselect} 
            />
          </section>
        </div>
      </main>
      
      <footer class="app-footer">
        <p>Record Crate PWA • Local-first storage backed by Dexie.js & MusicBrainz</p>
      </footer>
    </div>
  );
}

export default App;
