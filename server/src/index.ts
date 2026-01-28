import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import dotenv from 'dotenv';
import compression from 'compression';
import path from 'path';
import authRoutes from './routes/auth';
import paperRoutes from './routes/paper';
import projectRoutes from './routes/project';
import statsRoutes from './routes/stats';
import journalRoutes from './routes/journal';
import searchRoutes from './routes/search';
import notificationRoutes from './routes/notification';
import journalSelectionRoutes from './routes/journalSelection';

dotenv.config();

export const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(compression());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));
app.use(morgan('dev'));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/papers', paperRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/journals', journalRoutes);
app.use('/api/search', searchRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/journal-selections', journalSelectionRoutes);

// Serve static files from the React frontend app
const buildPath = path.join(__dirname, '../../dist');
app.use(express.static(buildPath));

// Anything that doesn't match the above, send back index.html
app.get('*', (req, res) => {
  res.sendFile(path.join(buildPath, 'index.html'));
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
  });
}
