const express = require('express');
const router = express.Router();

function notImplemented(req, res) {
  res.status(501).json({ error: 'Not implemented' });
}

router.post('/', notImplemented);
router.get('/:id', notImplemented);
router.post('/:id/explain', notImplemented);

module.exports = router;
