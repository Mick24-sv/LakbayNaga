import './AttractionStoryCard.css';
import { attractionPhoto } from '../media/imageUrls.js';

export default function AttractionStoryCard({ place }) {
  const photo = attractionPhoto(place.imageUrl);
  const placeUrl = '#place/' + encodeURIComponent(place.id);
  return <article className={'story-card' + (!photo ? ' story-card-no-photo' : '')} data-place-card={place.id}>
    <a className="story-card-photo-link" href={placeUrl} aria-label={'View ' + place.name}>
      {photo ? <img className="story-card-photo" src={photo} alt={place.name} loading="lazy" />
        : <span className="story-card-photo-fallback">{place.name}</span>}
    </a>
    <div className="story-card-caption">
      <span className="story-card-kicker">{place.category || 'Discover Naga'} &middot; {place.area || 'Naga City'}</span>
      <h3>{place.name}</h3>
      <p>{place.description || 'Discover a new stop for your next visit to Naga.'}</p>
      <a className="story-card-read" href={placeUrl}>View place <span aria-hidden="true">&#8594;</span></a>
    </div>
  </article>;
}
