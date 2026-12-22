export function extractApiError(error, fallback = "Something went wrong. Please try again.") {
  const data = error?.response?.data;
  if (!data) {
    return {
      message: error?.message || fallback,
      fieldErrors: {},
    };
  }

  const fieldErrors = {};
  if (Array.isArray(data.errors)) {
    for (const item of data.errors) {
      if (item?.field && item?.message) {
        fieldErrors[item.field] = item.message;
      }
    }
  }

  return {
    message: data.message || fallback,
    fieldErrors,
  };
}
