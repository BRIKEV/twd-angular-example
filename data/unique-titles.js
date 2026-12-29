// JSON Server accepts anything. This makes it answer 409 when a todo repeats a
// title, as the contract says.
const fs = require('fs');
const path = require('path');
const { bodyParser } = require('json-server');

const isTaken = (title) =>
  JSON.parse(fs.readFileSync(path.join(__dirname, 'data.json'), 'utf8')).todos.some(
    (todo) => todo.title.toLowerCase() === String(title).toLowerCase(),
  );

const rejectTakenTitles = (req, res, next) => {
  if (req.method === 'POST' && req.path === '/todos' && isTaken(req.body.title)) {
    res.status(409).json({ message: 'A todo with this title already exists', field: 'title' });
    return;
  }
  next();
};

module.exports = [bodyParser, rejectTakenTitles];
