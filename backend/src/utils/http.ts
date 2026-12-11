export const ok = (res, data, message = '', status = 200) =>
  res.status(status).json({ success: true, data, ...(message ? { message } : {}) });

export const fail = (res, status, message) =>
  res.status(status).json({ success: false, message, statusCode: status });

// Wraps async handlers so rejected promises reach errorHandler. Mongoose validation/cast errors become 400.
export const wrap = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(err => {
    if (err && (err.name === 'ValidationError' || err.name === 'CastError')) {
      err.statusCode = 400;
    }
    if (err && err.code === 11000) {
      err.statusCode = 409;
      err.message = 'A record with the same unique value already exists';
    }
    next(err);
  });

export const pageParams = (query, maxLimit = 100) => {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(maxLimit, Math.max(1, parseInt(query.limit, 10) || 20));
  return { page, limit, skip: (page - 1) * limit };
};

export const pageMeta = (page, limit, total) => ({
  page,
  limit,
  total,
  pages: Math.max(1, Math.ceil(total / limit))
});

// Untyped scratch object for building queries and updates step by step
export const bag = () => JSON.parse('{}');
