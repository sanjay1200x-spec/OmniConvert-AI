// language: JavaScript (ESM), file: backend/src/middleware/asyncHandler.js
// Express 4 does not catch rejected async handlers: a throw inside `async (req,res)`
// becomes an unhandled rejection, the request hangs, and on Node >= 15 the process
// dies. Wrapping routes sends any throw to the error middleware as a JSON 500.
// (Verified crash class: a RangeError in PUT /history killed the server pre-fix.)

export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);
