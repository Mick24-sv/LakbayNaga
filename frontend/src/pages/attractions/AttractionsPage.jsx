import { useMemo, useRef, useState } from 'react';
import { accountRequest } from '../authentication/accountLogic.js';
import { attractionPhoto } from '../../components/media/imageUrls.js';
import { categories, useAttractions } from './attractionsLogic.js';
import './AttractionsPage.css';

const savedKey = userId => 'lakbaynaga.savedPlaces.v2.' + userId;

function readSaved(userId) {
  if (!userId) return [];
  try {
    const parsed = JSON.parse(localStorage.getItem(savedKey(userId)) || '[]');
    return Array.isArray(parsed) ? parsed.filter(item => item && typeof item.id === 'string') : [];
  } catch {
    return [];
  }
}

export default function AttractionsPage({ user, checkingSession, onNeedLogin }) {
  const [query, setQuery] = useState('');
  const { places, catalog, filters, loading, error, search, retry } = useAttractions();
  const counts = useMemo(() => {
    const result = new Map(categories.map(category => [category, 0]));
    for (const place of catalog) result.set(place.category, (result.get(place.category) || 0) + 1);
    return result;
  }, [catalog]);
  const featuredPlaces = places.filter(place => place.featured === true);
  const featuredIds = new Set(featuredPlaces.map(place => place.id));
  const morePlaces = places.filter(place => !featuredIds.has(place.id));

  function clear() {
    setQuery('');
    search('', '');
  }

  function submit(event) {
    event.preventDefault();
    search(query, filters.category);
  }

  return (
    <main className="attractions-page" data-navigation-loading={loading}>
      <header className="attractions-heading">
        <span className="attractions-eyebrow">NAGA CITY, CAMARINES SUR</span>
        <h1>Explore Naga</h1>
        <p>Find a place to visit, learn more, and keep it for later.</p>
      </header>

      <form className="attractions-search" onSubmit={submit}>
        <label htmlFor="attraction-search">
          Search places
          <span className="attractions-search-control">
            <SearchIcon />
            <input
              id="attraction-search"
              type="search"
              placeholder="Try a landmark or plaza"
              value={query}
              onChange={event => setQuery(event.target.value)}
            />
          </span>
        </label>

        <label htmlFor="attraction-category">
          Category
          <select
            id="attraction-category"
            value={filters.category}
            onChange={event => search(query, event.target.value)}
          >
            <option value="">All categories</option>
            {categories.map(category => <option key={category}>{category}</option>)}
          </select>
        </label>

        <button className="attractions-primary" type="submit">
          <SearchIcon /> Find places
        </button>
      </form>

      <div className="attractions-category-chips" role="group" aria-label="Filter places by category">
        <button type="button" aria-pressed={!filters.category}
          className={!filters.category ? 'is-selected' : ''} onClick={() => search(query, '')}>
          {!filters.category && <span aria-hidden="true">✓</span>} All places · {catalog.length}
        </button>
        {categories.map(category => (
          <button key={category} type="button" aria-pressed={filters.category === category}
            className={filters.category === category ? 'is-selected' : ''}
            onClick={() => search(query, category)}>
            {category} · {counts.get(category) || 0}
          </button>
        ))}
      </div>

      <section className="attractions-results" aria-label="Attraction results" aria-busy={loading}>
        {loading ? (
          <div className="attractions-state" role="status">Finding places for your visit...</div>
        ) : error ? (
          <div className="attractions-state">
            <p role="alert">{error}</p>
            <button className="attractions-secondary" type="button" onClick={retry}>Try again</button>
          </div>
        ) : places.length === 0 ? (
          <div className="attractions-state">
            <h2>No places found</h2>
            <p>Try another keyword or category.</p>
            <button className="attractions-secondary" type="button" onClick={clear}>Reset search</button>
          </div>
        ) : (
          <>
            {featuredPlaces.length > 0 && (
              <FeaturedCarousel key={featuredPlaces.map(place => place.id).join('|')} places={featuredPlaces}
                user={user} checkingSession={checkingSession} onNeedLogin={onNeedLogin} />
            )}
            <div className="attractions-results-heading">
              <h2 id="attraction-results-title">{featuredPlaces.length ? 'More places to discover' : 'Places to discover'}</h2>
              <p role="status">{featuredPlaces.length ? `${morePlaces.length} more places · ${places.length} in this collection` : `${places.length} ${places.length === 1 ? 'place' : 'places'} in this collection`}</p>
            </div>
            {morePlaces.length > 0 ? (
              <div className="attractions-grid">
                {morePlaces.map(place => <PlaceCard key={place.id} place={place} user={user}
                  checkingSession={checkingSession} onNeedLogin={onNeedLogin} />)}
              </div>
            ) : (
              <p className="attractions-single-result">This is the only place in this collection.</p>
            )}
          </>
        )}
      </section>
    </main>
  );
}

function FeaturedCarousel({ places, ...saveProps }) {
  const trackRef = useRef(null);
  const [activeSlide, setActiveSlide] = useState(0);

  function goTo(index) {
    const next = (index + places.length) % places.length;
    trackRef.current?.children[next]?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'start' });
    setActiveSlide(next);
  }

  function trackScroll(event) {
    const { scrollLeft, clientWidth } = event.currentTarget;
    if (clientWidth) setActiveSlide(Math.max(0, Math.min(places.length - 1, Math.round(scrollLeft / clientWidth))));
  }

  return (
    <section className={'attractions-featured-carousel' + (places.length > 1 ? ' has-multiple' : '')}
      aria-label="Featured places" aria-roledescription="carousel">
      <div className="attractions-featured-track" ref={trackRef} onScroll={trackScroll}>
        {places.map((place, index) => (
          <div className="attractions-featured-slide" key={place.id} role="group"
            aria-roledescription="slide" aria-label={`${index + 1} of ${places.length}: ${place.name}`}>
            <FeaturedPlace place={place} {...saveProps} />
          </div>
        ))}
      </div>
      {places.length > 1 && (
        <>
          <button type="button" className="attractions-featured-arrow attractions-featured-arrow--previous"
            aria-label="Previous featured place" onClick={() => goTo(activeSlide - 1)}>‹</button>
          <button type="button" className="attractions-featured-arrow attractions-featured-arrow--next"
            aria-label="Next featured place" onClick={() => goTo(activeSlide + 1)}>›</button>
          <div className="attractions-featured-dots" aria-label={`Slide ${activeSlide + 1} of ${places.length}`}>
            {places.map((place, index) => (
              <button key={place.id} type="button" aria-label={`Show featured place ${index + 1}: ${place.name}`}
                aria-current={activeSlide === index ? 'true' : undefined} onClick={() => goTo(index)} />
            ))}
          </div>
        </>
      )}
    </section>
  );
}

function FeaturedPlace({ place, ...saveProps }) {
  const photo = attractionPhoto(place.imageUrl);
  return (
    <article className="attractions-featured">
      <a className="attractions-featured-photo" href={'#place/' + encodeURIComponent(place.id)} aria-label={'View ' + place.name}>
        {photo ? <img src={photo} alt={place.name} /> : <span>{place.name}</span>}
      </a>
      <div className="attractions-featured-content">
        <span className="attractions-featured-badge">Featured place</span>
        <h2>{place.name}</h2>
        <p className="attractions-featured-meta">
          {place.category || 'Attraction'} · {place.area || 'Naga City'}
        </p>
        <p className="attractions-featured-description">{place.description || 'Discover a landmark of Naga.'}</p>
        <div className="attractions-featured-actions">
          <a className="attractions-primary" href={'#place/' + encodeURIComponent(place.id)}>
            <span aria-hidden="true">→</span> View place
          </a>
          <SavePlaceButton place={place} {...saveProps} />
        </div>
      </div>
    </article>
  );
}

function PlaceCard({ place, ...saveProps }) {
  const photo = attractionPhoto(place.imageUrl);
  return (
    <article className="attraction-card">
      <a className="attraction-card-photo" href={'#place/' + encodeURIComponent(place.id)} aria-label={'View ' + place.name}>
        {photo ? <img src={photo} alt={place.name} loading="lazy" /> : <span>{place.name}</span>}
      </a>
      <SavePlaceButton place={place} {...saveProps} compact />
      <div className="attraction-card-content">
        <span className="attraction-card-meta">
          {place.category || 'Attraction'} · {place.area || 'Naga City'}
        </span>
        <h3>{place.name}</h3>
        <p>{place.description || 'Discover a new stop for your next visit to Naga.'}</p>
        <a className="attraction-card-link" href={'#place/' + encodeURIComponent(place.id)}>View place <span aria-hidden="true">→</span></a>
      </div>
    </article>
  );
}

function SavePlaceButton({ place, user, checkingSession, onNeedLogin, compact = false }) {
  const [saved, setSaved] = useState(() => readSaved(user?.id).some(item => item.id === place.id));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [saveError, setSaveError] = useState('');

  async function toggleSaved() {
    if (saving || checkingSession) return;
    if (!user?.id) { onNeedLogin(); return; }
    setSaving(true);
    setMessage('');
    setSaveError('');
    try {
      const session = await accountRequest('/auth/me');
      if (!session?.user || session.user.id !== user.id) {
        setSaved(false);
        onNeedLogin();
        return;
      }
      const existing = readSaved(user.id);
      const wasSaved = existing.some(item => item.id === place.id);
      const next = wasSaved
        ? existing.filter(item => item.id !== place.id)
        : [{ id: place.id, at: Date.now() }, ...existing];
      localStorage.setItem(savedKey(user.id), JSON.stringify(next));
      setSaved(!wasSaved);
      setMessage(wasSaved ? 'Removed from saved places.' : 'Added to saved places.');
    } catch {
      setSaveError('Could not confirm your account or save this place. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <span className={compact ? 'attraction-save-wrap attraction-save-wrap--compact' : 'attraction-save-wrap'}>
      <button type="button" className={compact ? 'attraction-save-button attraction-save-button--compact' : 'attraction-save-button'}
        disabled={checkingSession || saving} aria-pressed={saved} onClick={toggleSaved}>
        <BookmarkIcon filled={saved} /> {saving ? 'Saving…' : saved ? 'Saved' : compact ? 'Save' : 'Save place'}
      </button>
      {!compact && message && <span className="attraction-save-message" role="status">{message}</span>}
      {saveError && <span className="attraction-save-error" role="alert">{saveError}</span>}
    </span>
  );
}

function SearchIcon() {
  return <svg aria-hidden="true" viewBox="0 0 20 20" width="17" height="17" fill="none">
    <circle cx="8.5" cy="8.5" r="5.5" stroke="currentColor" strokeWidth="1.8" />
    <path d="m12.5 12.5 4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
  </svg>;
}

function BookmarkIcon({ filled = false }) {
  return <svg aria-hidden="true" viewBox="0 0 18 18" width="16" height="16" fill={filled ? 'currentColor' : 'none'}>
    <path d="M4 2.5h10v13l-5-3.2-5 3.2v-13Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
  </svg>;
}
