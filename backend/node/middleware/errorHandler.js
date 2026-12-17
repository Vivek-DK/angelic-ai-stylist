const errorHandler = (
  err,
  req,
  res,
  next
) => {

  // Full details stay in the server log only.
  console.error(err);

  const statusCode =
    err.statusCode || err.status || 500;

  // P5.9A: only deliberate client errors (4xx raised with a status, e.g.
  // a malformed JSON body) keep their message. Server errors never expose
  // internal details such as Mongoose or AWS error text.
  const isClientError =
    statusCode >= 400 && statusCode < 500;

  res.status(statusCode).json({

    success: false,

    message:
      isClientError && err.message
        ? err.message
        : "Internal Server Error",
  });
};

module.exports = errorHandler;
