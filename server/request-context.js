const { AsyncLocalStorage } = require('node:async_hooks');

const requestContext = new AsyncLocalStorage();

function runWithRequestContext(context, callback) {
  requestContext.run(context, callback);
}

function isDemoBadAIOutput() {
  return requestContext.getStore()?.demoBadAIOutput === true;
}

module.exports = { runWithRequestContext, isDemoBadAIOutput };
