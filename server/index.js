require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const express = require('express');
const path = require('path');
const cors = require('cors');

const celebrationRouter = require('./routes/celebration');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

app.use('/api/celebration', celebrationRouter);

app.get('/api/config', (req, res) => res.json({
  personName:           process.env.PERSON_NAME            || 'Celebration',
  personSubtitle:       process.env.PERSON_SUBTITLE         || '',
  personEmoji:          process.env.PERSON_EMOJI            || '🎉',
  photoIntervalSeconds: parseInt(process.env.PHOTO_INTERVAL_SECONDS) || 15,
}));

app.get('/api/health', (req, res) => res.json({ status: 'ok', ts: Date.now() }));

const clientBuild = path.join(__dirname, 'public');
app.use(express.static(clientBuild));
app.get('*', (req, res) => {
  res.sendFile(path.join(clientBuild, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Celebration Dashboard running on http://localhost:${PORT}`);
});
