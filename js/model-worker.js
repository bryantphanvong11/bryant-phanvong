// Fetches and unpacks a model off the main thread, so scrolling never waits for it.
import { readModel } from "./model.js";
onmessage = e => readModel(e.data).then(m => postMessage(m, [m.verts.buffer, m.index.buffer]), err => postMessage({ error: err.message }));
