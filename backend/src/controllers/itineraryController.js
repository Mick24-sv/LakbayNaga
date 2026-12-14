import { InputError, planItinerary } from '../services/plannerService.js';
import { resolveAttractionLocations } from '../services/attractionGeocodingService.js';

export function createItineraryController(attractionRepository) {
  return {
    async generate(req, res) {
      try {
        const places = await resolveAttractionLocations(await attractionRepository.all(), attractionRepository);
        res.json(planItinerary(req.body, places));
      } catch (error) {
        if (error instanceof InputError) {
          return res.status(400).json({ error: error.message });
        }
        throw error;
      }
    }
  };
}
