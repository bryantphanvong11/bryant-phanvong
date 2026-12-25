// Fetches and unpacks the car off the main thread, so scrolling never waits for it.
import { readCar } from "./gt3.js";
onmessage = e => readCar(e.data).then(m => postMessage(m, [m.verts.buffer, m.index.buffer]), err => postMessage({ error: err.message }));
