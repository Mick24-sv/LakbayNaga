import AttractionStoryCard from '../../components/attractions/AttractionStoryCard.jsx';
import { useState } from 'react';
import { useHomeAttractions } from './homeLogic.js';
import HomeHero from './HomeHero.jsx';
import './HomePage.css';

const interests = [
  'All places',
  'Faith & heritage',
  'City spaces',
  'Culture & history',
  'Nature & outdoors',
  'Foods'
];

const benefits = [
  ['Discover places', 'Heritage, faith, and everyday favorites.', <ExploreIcon />],
  ['Know the costs', 'Prepare for your day with estimates.', '₱'],
  ['Plan your days', 'A day-by-day plan that fits your budget.', <CalendarIcon />]
];

export default function HomePage({ siteImages = {} }) {
  const [query, setQuery] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [showResults, setShowResults] = useState(false);

  const {
    places,
    loading,
    error,
    filters,
    search,
    retry
  } = useHomeAttractions();

  const visiblePlaces = showAll ? places : places.slice(0, 3);

  function submitSearch(event) {
    event.preventDefault();
    setShowAll(true);
    setShowResults(true);
    search(query.trim(), filters.category);
    requestAnimationFrame(() => document.getElementById('home-places')?.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
    }));
  }

  function chooseInterest(category) {
    setShowAll(true);
    setShowResults(true);
    search(query.trim(), category === 'All places' ? '' : category);
  }

  function clearFilters() {
    setQuery('');
    setShowAll(false);
    setShowResults(false);
    search('');
  }

  return (
    <div className="home-page" data-navigation-loading={loading}>
      <HomeHero siteImages={siteImages} query={query} onQueryChange={setQuery} onSubmit={submitSearch} />

      <div className="home-container home-content">
        <section className="home-benefits" aria-label="Why explore Naga">
          {benefits.map(([title, description, icon], index) => (
            <article key={title}>
              <span className={`home-benefit-icon home-benefit-icon-${index + 1}`} aria-hidden="true">
                {icon}
              </span>

              <div>
                <h2>{title}</h2>
                <p>{description}</p>
              </div>
            </article>
          ))}
        </section>

        <section className="home-interests" aria-labelledby="interest-title">
          <h2 id="interest-title">Browse by interest</h2>

          <div className="home-chips">
            {interests.map(category => {
              const value = category === 'All places' ? '' : category;

              return (
                <button
                  key={category}
                  type="button"
                  aria-pressed={filters.category === value}
                  onClick={() => chooseInterest(category)}
                >
                  {category}
                </button>
              );
            })}
          </div>
        </section>

        {showResults && <section id="home-places" className="home-places-section" aria-labelledby="places-title">
          <div className="home-section-heading">
            <div>
              <span className="home-kicker">Discover Naga</span>
              <h2 id="places-title">Places worth the trip</h2>
            </div>

            {places.length > 3 && (
              <button
                type="button"
                className="home-secondary-button"
                onClick={() => setShowAll(current => !current)}
              >
                {showAll ? 'Show fewer places' : 'Show all places'}
              </button>
            )}
          </div>

          <div aria-live="polite" aria-atomic="true">
            {loading && <p className="home-message">Loading places...</p>}

            {!loading && error && (
              <div className="home-message home-error">
                <p role="alert">{error}</p>
                <button
                  type="button"
                  className="home-secondary-button"
                  onClick={retry}
                >
                  Try again
                </button>
              </div>
            )}

            {!loading && !error && places.length === 0 && (
              <div className="home-message">
                <h3>No places found</h3>
                <p>Try another search or interest.</p>
                <button
                  type="button"
                  className="home-secondary-button"
                  onClick={clearFilters}
                >
                  Clear filters
                </button>
              </div>
            )}
          </div>

          {!loading && !error && places.length > 0 && (
            <>
              <div className="home-place-grid">
                {visiblePlaces.map(place => (
                  <AttractionStoryCard key={place.id} place={place} />
                ))}
              </div>

            </>
          )}
        </section>}

        <section className="home-planner-cta" aria-labelledby="home-planner-title">
          <div>
            <h2 id="home-planner-title">Have a budget? We’ll build the days.</h2>
            <p>Tell us your budget, available time, and interests.</p>
          </div>
          <a href="#planner">Plan my trip</a>
        </section>
      </div>
    </div>
  );
}

function ExploreIcon() {
  return <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 21s7-6.1 7-12a7 7 0 1 0-14 0c0 5.9 7 12 7 12Z" />
    <circle cx="12" cy="9" r="2.3" />
  </svg>;
}

function CalendarIcon() {
  return <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="4" y="5" width="16" height="15" rx="2" />
    <path d="M8 3v4M16 3v4M4 10h16" />
  </svg>;
}
