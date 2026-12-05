// Every error leaves the API as RFC 7807 "problem details" (application/problem+json):
// { type, title, status, detail, instance, errors? }  -- the same shape for every endpoint.
class ApiError extends Error {
  constructor(status, title, detail, extra = {}) {
    super(detail);
    this.status = status;
    this.title = title;
    this.detail = detail;
    this.extra = extra;
  }
}

const badRequest = (detail, errors) => new ApiError(400, 'Bad Request', detail, errors ? { errors } : {});
const unauthorized = (detail) => new ApiError(401, 'Unauthorized', detail);
const forbidden = (detail) => new ApiError(403, 'Forbidden', detail);
const notFound = (detail) => new ApiError(404, 'Not Found', detail);
const conflict = (detail) => new ApiError(409, 'Conflict', detail);
const unavailable = (detail) => new ApiError(503, 'Service Unavailable', detail);

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

function notFoundHandler(req, res, next) {
  next(notFound(`There is no route for ${req.method} ${req.path}.`));
}

function errorHandler(err, req, res, next) {
  let e = err;
  if (!(e instanceof ApiError)) {
    if (e && e.type === 'entity.parse.failed') e = badRequest('Request body must be valid JSON.');
    else if (e && e.type === 'entity.too.large') e = new ApiError(413, 'Payload Too Large', 'The request body is too large.');
    else if (e && e.code === '23505') e = conflict('That record already exists.');
    else if (e && ['23514', '22P02', '22007', '22003', '23503'].includes(e.code)) e = badRequest('One of the submitted values is not valid.');
    else {
      console.error(err);
      e = new ApiError(500, 'Internal Server Error', 'An unexpected server error occurred. Please try again.');
    }
  }
  if (res.headersSent) return next(err);
  res.status(e.status).type('application/problem+json').json({
    type: 'about:blank', title: e.title, status: e.status, detail: e.detail, instance: req.originalUrl, ...e.extra
  });
}

module.exports = { ApiError, badRequest, unauthorized, forbidden, notFound, conflict, unavailable, wrap, notFoundHandler, errorHandler };
