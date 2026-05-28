import Dexie from 'dexie';

const db = new Dexie('RecordCrate');

// We index fields we might query or sort by:
// id: auto-increment primary key
// mbid: MusicBrainz ID (release-group ID) to check for duplicates
// title: album title
// artist: artist name
// addedAt: timestamp for sorting the crate backlog
db.version(1).stores({
  albums: '++id, mbid, title, artist, addedAt'
});

export default db;
