// ES: Entry point health para Cloud Functions 2nd gen — esqueleto a extender.
// EN: health entry point for Cloud Functions 2nd gen — skeleton to extend.
const functions = require('@google-cloud/functions-framework');

functions.http('health', (req, res) => {
  res.json({ status: 'ok' });
});
