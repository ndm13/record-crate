const BASE_URL = 'https://musicbrainz.org/ws/2';
const USER_AGENT = 'RecordCrate/1.0 (ndm0113@gmail.com)';

// Simple rate limiter: track last request time and delay if needed
let lastRequestTime = 0;
const MIN_DELAY_MS = 1050; // slightly more than 1s to be safe

async function rateLimitedFetch(url) {
  const now = Date.now();
  const timeSinceLast = now - lastRequestTime;
  if (timeSinceLast < MIN_DELAY_MS) {
    const delay = MIN_DELAY_MS - timeSinceLast;
    await new Promise(resolve => setTimeout(resolve, delay));
  }
  lastRequestTime = Date.now();

  const response = await fetch(url, {
    headers: {
      'User-Agent': USER_AGENT,
      'Accept': 'application/json'
    }
  });

  if (response.status === 503) {
    throw new Error('MusicBrainz rate limit exceeded. Please wait a moment and try again.');
  }

  if (!response.ok) {
    throw new Error(`MusicBrainz API error: ${response.statusText}`);
  }

  return response.json();
}

/**
 * Search MusicBrainz for release groups matching artist and/or album title.
 */
export async function searchAlbums(artist, title) {
  if (!artist && !title) return [];

  const queryParts = [];
  if (title) {
    // Escape Lucene special characters or quotes if necessary, but simple double quotes work well
    queryParts.push(`releasegroup:"${title.replace(/"/g, '\\"')}"`);
  }
  if (artist) {
    queryParts.push(`artist:"${artist.replace(/"/g, '\\"')}"`);
  }

  const query = encodeURIComponent(queryParts.join(' AND '));
  const url = `${BASE_URL}/release-group/?query=${query}&fmt=json&limit=10`;

  try {
    const data = await rateLimitedFetch(url);
    const releaseGroups = data['release-groups'] || [];
    
    return releaseGroups.map(rg => {
      const artistCredit = rg['artist-credit'] || [];
      const artistName = artistCredit.map(ac => ac.name).join(' ');
      const artistMbid = artistCredit[0]?.artist?.id || '';
      return {
        mbid: rg.id,
        title: rg.title,
        artist: artistName,
        artistMbid: artistMbid,
        type: rg['primary-type'] || 'Album',
        score: rg.score || 0,
        // Optional: date of first release
        firstReleaseDate: rg['first-release-date'] || 'Unknown Date'
      };
    });
  } catch (error) {
    console.error('Error searching MusicBrainz:', error);
    throw error;
  }
}

/**
 * Fetch detailed information for a release group, including URL relationships (streaming links) and genres.
 */
export async function getAlbumDetails(mbid) {
  const url = `${BASE_URL}/release-group/${mbid}?inc=url-rels+genres+artist-credits&fmt=json`;
  try {
    return await rateLimitedFetch(url);
  } catch (error) {
    console.error(`Error fetching release group details for ${mbid}:`, error);
    throw error;
  }
}

/**
 * Extract genres from MusicBrainz details object, sorted by weight.
 */
export function extractGenres(mbDetails) {
  const genres = mbDetails.genres || [];
  const sorted = [...genres].sort((a, b) => (b.count || 0) - (a.count || 0));
  return sorted.map(g => g.name);
}

/**
 * Check if cover art exists for a release group and return the front-500 image URL.
 * Returns null if no cover art is found.
 */
export async function getCoverArtUrl(mbid) {
  const url = `https://coverartarchive.org/release-group/${mbid}`;
  try {
    // CAA is hosted on Internet Archive and doesn't have the same strict rate limits,
    // so we can use standard fetch.
    const response = await fetch(url, { method: 'HEAD' });
    if (response.ok) {
      return `https://coverartarchive.org/release-group/${mbid}/front-500`;
    }
  } catch (error) {
    console.warn(`Cover Art Archive not found or returned error for MBID ${mbid}:`, error);
  }
  return null;
}

/**
 * Extract streaming relationships from MusicBrainz details object.
 */
export function extractStreamingLinks(mbDetails) {
  const relations = mbDetails.relations || [];
  const links = {};
  
  relations.forEach(rel => {
    const url = rel.url ? rel.url.resource : null;
    if (!url) return;
    
    if (url.includes('spotify.com')) {
      links.spotify = url;
    } else if (url.includes('music.apple.com')) {
      links.apple = url;
    } else if (url.includes('youtube.com') || url.includes('music.youtube.com')) {
      links.youtube = url;
    } else if (url.includes('bandcamp.com')) {
      links.bandcamp = url;
    } else if (url.includes('discogs.com')) {
      links.discogs = url;
    }
  });
  
  return links;
}

/**
 * Resolve streaming links for other platforms using Odesli.
 */
export async function fetchOdesliLinks(sourceUrl) {
  const url = `https://api.odesli.co/v1/links?url=${encodeURIComponent(sourceUrl)}`;
  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Odesli request failed: ${response.statusText}`);
    }
    return await response.json();
  } catch (error) {
    console.warn(`Odesli resolution failed for ${sourceUrl}:`, error);
    return null;
  }
}
