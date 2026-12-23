const express = require('express');
const router = express.Router();

function notImplemented(req, res) {
  res.status(501).json({ error: 'Not implemented' });
}

router.get('/:noteId', notImplemented);
router.post('/:noteId', notImplemented);

module.exports = router;
