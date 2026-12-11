export const errorHandler = (err, req, res, next) => {
  console.error('Error caught by global handler:', err);
  const statusCode = err.statusCode || err.status || 500;
  const message = err.message || 'An unexpected error occurred';
  const errorResponse = {
    success: false,
    message,
    statusCode,
    ...(process.env.NODE_ENV === 'development' && err.stack
      ? { error: err.stack }
      : err.code
        ? { error: err.code }
        : {})
  };
  res.status(statusCode).json(errorResponse);
};
