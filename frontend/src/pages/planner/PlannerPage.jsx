import { useEffect, useRef, useState } from 'react';
import {
  BUDGET_MAX,
  BUDGET_SLIDER_MAX,
  CATEGORIES,
  PACE_OPTIONS,
  TRANSPORT_OPTIONS,
  formatPHP,
  minutesToTime,
  usePlannerForm,
} from './plannerLogic.js';
import PlannerRouteMap from './PlannerRouteMap.jsx';
import SavedItinerarySuccessDialog from '../../components/dialogs/SavedItinerarySuccessDialog.jsx';
import './PlannerPage.css';


export default function PlannerPage({ onNeedLogin }) {
  const [tripName, setTripName] = useState('My Naga trip');
  const [saveBusy, setSaveBusy] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(null);
  const [saveError, setSaveError] = useState('');
  const saveLock = useRef(false);
  const {
    values,
    update,
    togglePreference,
    generate,
    result,
    busy,
    error,
    savedTrip,
    acceptSavedTrip,
    removeStop,
  } = usePlannerForm();

  useEffect(() => {
    if (savedTrip?.name) setTripName(savedTrip.name);
  }, [savedTrip?.id]);

  function handleSubmit(event) {
    event.preventDefault();
    if (saveLock.current) return;
    setSaveSuccess(null);
    setSaveError('');
    generate(onNeedLogin);
  }

  async function saveItinerary(event) {
    event.preventDefault();
    if (saveLock.current || busy || !result?.stops?.length) return;
    saveLock.current = true;
    setSaveBusy(true);
    setSaveSuccess(null);
    setSaveError('');
    try {
      const response = await fetch('/api/itineraries' + (savedTrip?.id ? '/' + encodeURIComponent(savedTrip.id) : ''), {
        method: savedTrip?.id ? 'PUT' : 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: tripName.trim(), settings: result.settings }),
      });
      const data = response.status === 204 ? null : await response.json();
      if (!response.ok) {
        throw new Error(data?.error || (response.status === 401 ? 'Please log in to save this itinerary.' : 'Could not save your itinerary.'));
      }
      if (!data?.id || !data.plan?.settings || !Array.isArray(data.plan.stops) || !Array.isArray(data.plan.days)) {
        throw new Error('The server did not return a saved itinerary.');
      }
      acceptSavedTrip(data);
      setTripName(data.name);
      setSaveSuccess({ name: data.name, updated: Boolean(savedTrip?.id) });
    } catch (requestError) {
      setSaveError(requestError instanceof TypeError
        ? 'Unable to connect. Check your connection and try again.'
        : requestError.message);
    } finally {
      saveLock.current = false;
      setSaveBusy(false);
    }
  }

  const days    = Math.max(1, parseInt(values.days)   || 1);
  const people  = Math.max(1, parseInt(values.people) || 1);
  const budget  = parseFloat(values.budget) || 0;
  const minimumBudget = getMinimumBudget(values);

  return (
    <>
    <main className="planner-page">
      <div className="planner-shell">
        <header className="planner-heading">
          <span className="planner-eyebrow">— PLAN A VISIT</span>
          <h1>Plan your trip</h1>
          <p>Set your dates, budget, and preferences. Build a Naga trip at your pace.</p>
        </header>
        <div className="planner-layout">

        {/* ── LEFT: form ────────────────────────────────────────────────── */}
        <div className="planner-left">
          <form onSubmit={handleSubmit} noValidate>
            <fieldset className="planner-settings-fields" aria-label="Trip settings" disabled={saveBusy || busy}>

            {/* Budget & dates */}
            <section className="planner-card" aria-labelledby="planner-budget-heading">
              <h2 id="planner-budget-heading">Budget &amp; dates</h2>

              <div className="planner-field">
                <label htmlFor="planner-budget">Total group budget (₱)</label>
                <p className="planner-hint planner-budget-hint" id="planner-budget-hint">
                  This is for everyone and all trip days. Food, accommodation, admissions, and transport allowances count toward it.
                </p>
                <input
                  id="planner-budget"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  max={BUDGET_MAX}
                  step="0.01"
                  required
                  aria-describedby="planner-budget-hint planner-budget-breakdown"
                  value={values.budget}
                  onChange={e => update('budget', e.target.value)}
                />
                <input
                  aria-label="Adjust total group budget"
                  type="range"
                  className="planner-slider"
                  min="0"
                  max={BUDGET_SLIDER_MAX}
                  step="100"
                  value={Math.min(parseFloat(values.budget) || 0, BUDGET_SLIDER_MAX)}
                  onChange={e => update('budget', e.target.value)}
                />
                <BudgetBreakdown values={values} />
              </div>

              <div className="planner-field">
                <label htmlFor="planner-start-date">
                  Start date (optional)
                </label>
                <input
                  id="planner-start-date"
                  type="date"
                  value={values.startDate}
                  onChange={e => update('startDate', e.target.value)}
                />
              </div>

              <div className="planner-row-3">
                <div className="planner-field">
                  <label htmlFor="planner-days">Days</label>
                  <input
                    id="planner-days"
                    type="number"
                    inputMode="numeric"
                    min="1" max="7" step="1"
                    required
                    value={values.days}
                    onChange={e => update('days', e.target.value)}
                  />
                </div>

                <div className="planner-field">
                  <label htmlFor="planner-people">Travelers</label>
                  <input
                    id="planner-people"
                    type="number"
                    inputMode="numeric"
                    min="1" max="20" step="1"
                    required
                    value={values.people}
                    onChange={e => update('people', e.target.value)}
                  />
                </div>

                <div className="planner-field">
                  <label htmlFor="planner-hours">Hours per day</label>
                  <input
                    id="planner-hours"
                    type="number"
                    inputMode="numeric"
                    min="1" max="12" step="1"
                    required
                    value={values.hours}
                    onChange={e => update('hours', e.target.value)}
                  />
                </div>
              </div>
            </section>

            {/* Trip preferences */}
            <section className="planner-card" aria-labelledby="planner-prefs-heading">
              <h2 id="planner-prefs-heading">Trip preferences</h2>
              <p className="planner-hint">Leave interests blank to explore all categories.</p>

              <div className="planner-checkboxes">
                {CATEGORIES.map(cat => (
                  <label key={cat} className="planner-checkbox-label">
                    <input
                      type="checkbox"
                      checked={values.preferences.includes(cat)}
                      onChange={() => togglePreference(cat)}
                    />
                    {cat}
                  </label>
                ))}
              </div>

              <div className="planner-row-2">
                <div className="planner-field">
                  <label htmlFor="planner-pace">Pace</label>
                  <select
                    id="planner-pace"
                    value={values.pace}
                    onChange={e => update('pace', e.target.value)}
                  >
                    {PACE_OPTIONS.map(o => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                </div>

                <div className="planner-field">
                  <label htmlFor="planner-transport">Transport</label>
                  <select
                    id="planner-transport"
                    value={values.transport}
                    onChange={e => update('transport', e.target.value)}
                  >
                    {TRANSPORT_OPTIONS.map(o => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                  <p className="planner-hint planner-transport-hint">
                    The planner reserves an estimated PHP {values.transport === 'walk' ? '0' : values.transport === 'private' ? '100' : '50'} per traveler per stop for transport.
                  </p>
                </div>
              </div>
            </section>

            {/* Food & accommodation */}
            <section className="planner-card" aria-labelledby="planner-food-heading">
              <h2 id="planner-food-heading">Food &amp; accommodation</h2>

              <div className="planner-field">
                <label htmlFor="planner-food">
                  Food allowance / person / day (₱)
                </label>
                <input
                  id="planner-food"
                  type="number"
                  inputMode="decimal"
                  min="0" max="5000" step="0.01"
                  value={values.foodPerPersonDay}
                  onChange={e => update('foodPerPersonDay', e.target.value)}
                />
              </div>

              <div className="planner-field">
                <label htmlFor="planner-lodging">
                  Accommodation / group / night (₱)
                </label>
                <input
                  id="planner-lodging"
                  type="number"
                  inputMode="decimal"
                  min="0" max="100000" step="0.01"
                  value={values.lodgingPerNight}
                  onChange={e => update('lodgingPerNight', e.target.value)}
                />
              </div>

              <p className="planner-hint">
                Food is multiplied by travelers and days. Accommodation is a group allowance for days minus one nights. These are estimates, not quotes or bookings; enter 0 to set either allowance to zero.
              </p>
            </section>

            {error && (
              <div className="planner-error" role="alert">{error}</div>
            )}

            <button
              type="submit"
              className="planner-generate-btn"
              disabled={busy || budget < minimumBudget}
            >
              {busy ? 'Generating…' : '+ Generate Itinerary'}
            </button>
            </fieldset>
          </form>
        </div>

        {/* ── RIGHT: preview or results ─────────────────────────────────── */}
        <div className="planner-right">
          {!result ? (
            <TripPreview days={days} people={people} budget={budget} />
          ) : (
            <ItineraryResults
              key={JSON.stringify(result)}
              result={result}
              onRemoveStop={removeStop}
              saveItinerary={saveItinerary}
              tripName={tripName}
              setTripName={name => { setTripName(name); setSaveSuccess(null); setSaveError(''); }}
              saveBusy={saveBusy}
              savedTrip={savedTrip}
              saveError={saveError}
            />
          )}
        </div>

      </div>
      </div>
    </main>
    {saveSuccess && <SavedItinerarySuccessDialog
      name={saveSuccess.name}
      updated={saveSuccess.updated}
      onStay={() => setSaveSuccess(null)}
      onView={() => { setSaveSuccess(null); window.location.hash = 'trips'; }}
    />}
    </>
  );
}

function getMinimumBudget(values) {
  const people = Math.max(1, parseInt(values.people, 10) || 1);
  const days = Math.max(1, parseInt(values.days, 10) || 1);
  const foodCents = Math.round(Math.max(0, Number(values.foodPerPersonDay) || 0) * 100) * people * days;
  const lodgingCents = Math.round(Math.max(0, Number(values.lodgingPerNight) || 0) * 100) * (days - 1);
  const farePerTravelerCents = values.transport === 'private' ? 10000 : values.transport === 'public' ? 5000 : 0;
  return (foodCents + lodgingCents + farePerTravelerCents * people) / 100;
}

function BudgetBreakdown({ values }) {
  const budget = Number(values.budget);
  const people = Number(values.people) || 1;
  const days = Number(values.days) || 1;
  const food = Math.round((Number(values.foodPerPersonDay) || 0) * 100) * people * days / 100;
  const lodging = Math.round((Number(values.lodgingPerNight) || 0) * 100) * Math.max(0, days - 1) / 100;
  const transportPerTraveler = values.transport === 'private' ? 100 : values.transport === 'public' ? 50 : 0;
  const fixedAllowances = food + lodging;
  const suggestedFloor = fixedAllowances + transportPerTraveler * people;
  const remainder = Number.isFinite(budget) ? budget - fixedAllowances : 0;
  return (
    <p className="planner-hint planner-budget-breakdown" id="planner-budget-breakdown" aria-live="polite">
      Food + accommodation allowances: {formatPHP(fixedAllowances)}. {remainder >= 0
        ? `${formatPHP(remainder)} remains for admissions and transport.`
        : `These allowances exceed your budget by ${formatPHP(Math.abs(remainder))}.`}
      {' '}Minimum budget for one stop: {formatPHP(suggestedFloor)} before admission costs.
      {Number.isFinite(budget) && budget < suggestedFloor && (
        <> Increase the budget or choose a lower-cost transport option to generate a plan.</>
      )}
    </p>
  );
}


// ── Preview panel (before generation) ────────────────────────────────────────

function TripPreview({ days, people, budget }) {
  return (
    <div className="planner-preview-card">
      <span className="planner-preview-label">Your trip</span>
      <p className="planner-preview-title">
        {days} {days === 1 ? 'day' : 'days'} · {people}{' '}
        {people === 1 ? 'traveler' : 'travelers'}
      </p>
      <div className="planner-preview-budget">
        <span>Total budget</span>
        <strong>{formatPHP(budget)}</strong>
      </div>
      <p className="planner-preview-cta">
        Choose your preferences and generate your trip.
      </p>
    </div>
  );
}


// ── Results panel (after generation) ─────────────────────────────────────────

function ItineraryResults({ result, onRemoveStop, saveItinerary, tripName, setTripName, saveBusy, savedTrip, saveError }) {
  const [activeDay, setActiveDay] = useState(1);

  const { days, totals, notice, settings } = result;
  const hasStops = result.stops.length > 0;
  const currentDay = days.find(d => d.day === activeDay) ?? days[0];

  const totalStops  = result.stops.length;
  const totalMins   = totals.minutes;

  return (
    <div className="planner-results">

      {/* Header */}
      <div className="planner-results-header">
        <h2>
          {settings.days} {settings.days === 1 ? 'day' : 'days'} in Naga
        </h2>
        <p className="planner-results-meta">
          {totalStops} {totalStops === 1 ? 'stop' : 'stops'} · {totalMins} planned minutes
        </p>
      </div>

      {/* Day tabs */}
      {days.length > 1 && (
        <div className="planner-day-tabs" role="tablist" aria-label="Select day">
          {days.map(day => (
            <button
              key={day.day}
              role="tab"
              aria-selected={activeDay === day.day}
              className="planner-day-tab"
              onClick={() => setActiveDay(day.day)}
            >
              Day {day.day}{day.date ? ` · ${day.date}` : ''}
            </button>
          ))}
        </div>
      )}

      {days.length === 1 && (
        <div className="planner-day-tabs">
          <span className="planner-day-tab planner-day-tab--single" aria-current="true">
            Day 1{days[0].date ? ` · ${days[0].date}` : ''}
          </span>
        </div>
      )}

      {/* Stop list */}
      {!hasStops ? (
        <div className="planner-empty">
          <p>No stops fit the current budget and daily time limit.</p>
          <p className="planner-empty-hint">
            Your remaining attraction budget is {formatPHP(Math.max(0, settings.budget - totals.food - totals.lodging))}. {settings.transport === 'walk'
              ? 'Walking has no transport allowance in this planner.'
              : `${settings.transport === 'public' ? 'Public transport' : 'Private vehicle'} reserves PHP ${settings.transport === 'public' ? 50 : 100} per traveler per stop.`}
            {' '}Try increasing the group budget or hours, choosing walking, or clearing some interest filters.
          </p>
        </div>
      ) : currentDay.stops.length === 0 ? (
        <div className="planner-empty" role="status">
          <p>No stops are scheduled for this day.</p>
          <p className="planner-empty-hint">Choose another day to see its planned stops.</p>
        </div>
      ) : (
        <ol className="planner-stops">
          {currentDay.stops.map((stop, index) => (
            <StopRow
              key={stop.id + '-' + index}
              stop={stop}
              index={index}
              onRemove={() => onRemoveStop(stop.id)}
            />
          ))}
        </ol>
      )}

      {/* Map */}
      {currentDay.stops.length > 0 && (
        <PlannerMap stops={currentDay.stops} day={currentDay.day} transport={settings.transport} distanceKm={currentDay.distanceKm} />
      )}

      {/* Expense summary */}
      <section className="planner-expenses" aria-labelledby="planner-expenses-heading">
        <h3 id="planner-expenses-heading">Estimated expenses – whole trip</h3>
        <dl className="planner-expense-table">
          <div>
            <dt>Admissions</dt>
            <dd>{formatPHP(totals.admissions)}</dd>
          </div>
          <div>
            <dt>Transport allowance</dt>
            <dd>{formatPHP(totals.transportAllowance)}</dd>
          </div>
          <div>
            <dt>Food allowance</dt>
            <dd>{formatPHP(totals.food)}</dd>
          </div>
          <div>
            <dt>Accommodation allowance</dt>
            <dd>{formatPHP(totals.lodging)}</dd>
          </div>
          <div className="planner-expense-total">
            <dt>Total</dt>
            <dd>{formatPHP(totals.total)}</dd>
          </div>
          <div className="planner-expense-remaining">
            <dt>Remaining budget</dt>
            <dd>{formatPHP(totals.remaining)}</dd>
          </div>
        </dl>
      </section>

      {/* Backend notice */}
      {notice && (
        <p className="planner-notice">{notice}</p>
      )}
      <p className="planner-notice planner-time-note">
        Suggested times start at 9:00 AM and use estimated visit and transfer durations; they do not confirm attraction opening hours. Check current routes, fares, and opening times before you go.
      </p>

      {hasStops && (
        <form className="planner-save-form" onSubmit={saveItinerary}>
          <label htmlFor="planner-trip-name">Itinerary name</label>
          <input id="planner-trip-name" type="text" maxLength="100" required
            value={tripName} disabled={saveBusy} onChange={event => setTripName(event.target.value)} />
          <button type="submit" disabled={saveBusy}>
            {saveBusy ? 'Saving…' : savedTrip?.id ? 'Update saved itinerary' : 'Save itinerary'}
          </button>
          {saveError && <p role="alert">{saveError}</p>}
        </form>
      )}
    </div>
  );
}


// ── Stop row ──────────────────────────────────────────────────────────────────

function StopRow({ stop, index, onRemove }) {
  const startTime = minutesToTime(stop.startMinutes);

  return (
    <li className="planner-stop">
      <span className="planner-stop-num" aria-hidden="true">{index + 1}.</span>
      <div className="planner-stop-info">
        <span className="planner-stop-time">
          {startTime} · {stop.duration} minute visit
        </span>
        <strong className="planner-stop-name">{stop.name}</strong>
        {stop.area && (
          <span className="planner-stop-area">{stop.area}</span>
        )}
      </div>
      <button
        className="planner-stop-remove"
        type="button"
        aria-label={`Remove ${stop.name} from itinerary`}
        onClick={onRemove}
      >
        Remove
      </button>
    </li>
  );
}


// ── Map ───────────────────────────────────────────────────────────────────────

function PlannerMap({ stops, day, transport, distanceKm }) {
  const validStops = stops.filter(s => Number.isFinite(s.lat) && Number.isFinite(s.lng));

  const gmTravelMode = { walk: 'walking', public: 'transit', private: 'driving' }[transport] ?? 'transit';

  // Build Google Maps directions URL
  function gmapsUrl() {
    if (validStops.length === 0) return null;
    if (validStops.length === 1) {
      return `https://www.google.com/maps/search/?api=1&query=${validStops[0].lat},${validStops[0].lng}`;
    }
    const origin = `${validStops[0].lat},${validStops[0].lng}`;
    const dest   = `${validStops.at(-1).lat},${validStops.at(-1).lng}`;
    const wps    = validStops.slice(1, -1).map(s => `${s.lat},${s.lng}`).join('|');
    let url = `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${dest}&travelmode=${gmTravelMode}`;
    if (wps) url += `&waypoints=${encodeURIComponent(wps)}`;
    return url;
  }

  function namedStopsMapsUrl() {
    const namedStops = stops.filter(stop => stop.name).map(stop =>
      `${stop.name}, ${stop.area || 'Naga City'}, Camarines Sur, Philippines`);
    if (!namedStops.length) return null;
    if (namedStops.length === 1) {
      return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(namedStops[0])}`;
    }
    const url = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(namedStops[0])}` +
      `&destination=${encodeURIComponent(namedStops.at(-1))}&travelmode=${gmTravelMode}`;
    const waypoints = namedStops.slice(1, -1).map(encodeURIComponent).join('|');
    return waypoints ? `${url}&waypoints=${waypoints}` : url;
  }

  if (validStops.length === 0) {
    return (
      <div className="planner-map planner-map-empty">
        <p>These stops could not be plotted on the in-page map.</p>
        {namedStopsMapsUrl() && (
          <a href={namedStopsMapsUrl()} className="planner-gmaps-btn" target="_blank" rel="noreferrer">
            Open this day in Google Maps ↗
          </a>
        )}
      </div>
    );
  }

  const mapsLink = gmapsUrl();

  return (
    <div className="planner-map">
      <PlannerRouteMap stops={stops} day={day} />

      {mapsLink && (
        <a
          href={mapsLink}
          className="planner-gmaps-btn"
          target="_blank"
          rel="noreferrer"
        >
          Open directions in Google Maps ↗
        </a>
      )}

      <p className="planner-map-note">
        Dashed lines connect approximate locations; they are not actual road routes.
        {distanceKm > 0 && (
          <> {distanceKm} km straight-line between stops; not a road-distance estimate.</>
        )}
      </p>
    </div>
  );
}
