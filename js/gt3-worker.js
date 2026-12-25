// Builds the car's geometry off the main thread, so scrolling never waits for it.
import { modelCar } from "./gt3.js";
const m = modelCar();
postMessage(m, [m.verts.buffer, m.index.buffer]);
