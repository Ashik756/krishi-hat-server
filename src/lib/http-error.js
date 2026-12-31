// Creates an Error with an HTTP status that the global error handler returns.
export function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}
