    import dotenv from 'dotenv';
import {
  connectDatabase,
  disconnectDatabase
} from '../config/database.js';
import { makeAttractionRepository } from '../repositories/attractionRepository.js';
import { Attraction } from '../models/Attraction.js';
import { attractions } from '../data/attractions.js';

// Repair only the original approximate coordinates. If an administrator has
// already changed a location, the coordinate filter leaves that edit intact.
const coordinateCorrections = {
  basilica: { from: [13.6369, 123.1957], to: [13.63208, 123.19994] },
  cathedral: { from: [13.6256, 123.1875], to: [13.6282, 123.18725] },
  plaza: { from: [13.6218, 123.1857], to: [13.6245, 123.18592] },
  rizal: { from: [13.6214, 123.185], to: [13.62336, 123.18488] },
  museum: { from: [13.6227, 123.197], to: [13.62857, 123.19732] },
  ecology: { from: [13.652, 123.211], to: [13.64213, 123.21155] },
  panicuason: { from: [13.669, 123.299], to: [13.67191, 123.32054] }
};


dotenv.config({
  path: new URL('../../.env', import.meta.url)
});


try {
  await connectDatabase();


  const repository = makeAttractionRepository({
    persistent: true
  });


  await repository.initialize();


  const inserted = await repository.insertMissing(attractions);
  let corrected = 0;
  for (const [id, correction] of Object.entries(coordinateCorrections)) {
    const result = await Attraction.updateOne(
      { id, 'data.lat': correction.from[0], 'data.lng': correction.from[1] },
      { $set: { 'data.lat': correction.to[0], 'data.lng': correction.to[1] } }
    );
    corrected += result.modifiedCount || 0;
  }


  console.log('Attraction seed completed.');
  console.log('New records inserted: ' + inserted);
  console.log('Original approximate seed coordinates corrected: ' + corrected);
  console.log('Other existing attraction data was not overwritten.');
} catch (error) {
  console.error('Attraction seed failed. Error type: ' + error.name);
  console.error(
    'Check the database configuration and ensure attraction IDs are unique.'
  );
  process.exitCode = 1;
} finally {
  await disconnectDatabase();
}
