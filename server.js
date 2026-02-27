const express = require('express');
const path = require('path');
const mysql = require('mysql2/promise');

const app = express();
const port = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const useMock = process.env.MOCK_DATA === 'true' || !process.env.DB_HOST;
const dbConfig = {
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  port: process.env.DB_PORT ? Number(process.env.DB_PORT) : 3306,
  connectionLimit: 10
};

let pool = null;
if (!useMock) {
  pool = mysql.createPool(dbConfig);
}

const mockState = {
  cocktails: [
    {
      id: 1,
      name: 'Mojito',
      description: 'Minty and refreshing',
      image_url: '/assets/sample-mojito.svg'
    },
    {
      id: 2,
      name: 'Pineapple Fizz',
      description: 'Tropical sparkle',
      image_url: '/assets/sample-pineapple.svg'
    },
    {
      id: 3,
      name: 'Berry Splash',
      description: 'Sweet and bright',
      image_url: '/assets/sample-berry.svg'
    }
  ],
  steps: {
    1: [
      { step_index: 0, ingredient: 'Rum', amount_ml: 40, duration_ms: 1200 },
      { step_index: 1, ingredient: 'Soda', amount_ml: 120, duration_ms: 2000 }
    ],
    2: [
      { step_index: 0, ingredient: 'Pineapple', amount_ml: 90, duration_ms: 1600 },
      { step_index: 1, ingredient: 'Lime', amount_ml: 20, duration_ms: 900 }
    ],
    3: [
      { step_index: 0, ingredient: 'Vodka', amount_ml: 45, duration_ms: 1400 },
      { step_index: 1, ingredient: 'Berry Mix', amount_ml: 80, duration_ms: 1500 }
    ]
  },
  jobs: new Map(),
  jobId: 1000,
  activeJobId: null
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const formatCocktailRow = (row) => ({
  id: row.id,
  name: row.name,
  description: row.description,
  image_url: row.image_path ? row.image_path : null
});

const ensureSingleJob = async () => {
  if (useMock) {
    if (mockState.activeJobId !== null) {
      const error = new Error('Another job is already running.');
      error.status = 409;
      throw error;
    }
    return;
  }

  const [rows] = await pool.query(
    "SELECT COUNT(*) AS active FROM jobs WHERE status IN ('queued', 'running')"
  );
  if (rows[0].active > 0) {
    const error = new Error('Another job is already running.');
    error.status = 409;
    throw error;
  }
};

const updateJobFields = async (jobId, fields) => {
  if (useMock) {
    const job = mockState.jobs.get(jobId);
    if (!job) {
      return;
    }
    Object.assign(job, fields);
    mockState.jobs.set(jobId, job);
    if (job.status === 'done' || job.status === 'error' || job.status === 'canceled') {
      mockState.activeJobId = null;
    }
    return;
  }

  const keys = Object.keys(fields);
  if (keys.length === 0) {
    return;
  }
  const updates = keys.map((key) => `${key} = ?`).join(', ');
  const values = keys.map((key) => fields[key]);
  values.push(jobId);
  await pool.query(`UPDATE jobs SET ${updates} WHERE id = ?`, values);
};

const getJobStatus = async (jobId) => {
  if (useMock) {
    return mockState.jobs.get(jobId);
  }
  const [rows] = await pool.query('SELECT * FROM jobs WHERE id = ?', [jobId]);
  return rows[0];
};

const getStepsForCocktail = async (cocktailId) => {
  if (useMock) {
    return mockState.steps[cocktailId] || [];
  }
  const [rows] = await pool.query(
    `SELECT cocktail_steps.step_index, ingredients.name AS ingredient, cocktail_steps.amount_ml,
      cocktail_steps.duration_ms
     FROM cocktail_steps
     JOIN ingredients ON ingredients.id = cocktail_steps.ingredient_id
     WHERE cocktail_steps.cocktail_id = ?
     ORDER BY cocktail_steps.step_index ASC`,
    [cocktailId]
  );
  return rows;
};

const runJob = async (jobId, cocktailId) => {
  try {
    const steps = await getStepsForCocktail(cocktailId);
    const totalSteps = steps.length || 1;
    await updateJobFields(jobId, {
      status: 'running',
      progress: 0,
      message: 'Preparing...'
    });

    for (let index = 0; index < steps.length; index += 1) {
      const step = steps[index];
      const durationMs = step.duration_ms || Math.max(800, step.amount_ml * 30);
      const message = `Dispensing ${step.ingredient} (${step.amount_ml}ml)`;
      await updateJobFields(jobId, { message });

      const startProgress = Math.round((index / totalSteps) * 100);
      const endProgress = Math.round(((index + 1) / totalSteps) * 100);
      const increments = 5;

      for (let chunk = 1; chunk <= increments; chunk += 1) {
        await sleep(durationMs / increments);
        const progress = Math.min(
          99,
          Math.round(startProgress + ((endProgress - startProgress) * chunk) / increments)
        );
        const currentJob = await getJobStatus(jobId);
        if (!currentJob || currentJob.status === 'canceled') {
          await updateJobFields(jobId, {
            status: 'canceled',
            message: 'Canceled',
            finished_at: new Date()
          });
          return;
        }
        await updateJobFields(jobId, { progress });
      }
    }

    await updateJobFields(jobId, {
      status: 'done',
      progress: 100,
      message: 'Done',
      finished_at: new Date()
    });
  } catch (error) {
    await updateJobFields(jobId, {
      status: 'error',
      message: 'Error during preparation',
      finished_at: new Date()
    });
  }
};

app.get('/api/cocktails', async (req, res) => {
  try {
    if (useMock) {
      res.json(mockState.cocktails);
      return;
    }
    const [rows] = await pool.query(
      'SELECT id, name, description, image_path FROM cocktails WHERE enabled = 1 ORDER BY name ASC'
    );
    res.json(rows.map(formatCocktailRow));
  } catch (error) {
    res.status(500).json({ error: 'Failed to load cocktails.' });
  }
});

app.get('/api/cocktails/:id', async (req, res) => {
  const cocktailId = Number(req.params.id);
  if (Number.isNaN(cocktailId)) {
    res.status(400).json({ error: 'Invalid cocktail id.' });
    return;
  }

  try {
    if (useMock) {
      const cocktail = mockState.cocktails.find((item) => item.id === cocktailId);
      if (!cocktail) {
        res.status(404).json({ error: 'Cocktail not found.' });
        return;
      }
      res.json({
        ...cocktail,
        steps: await getStepsForCocktail(cocktailId)
      });
      return;
    }

    const [cocktailRows] = await pool.query(
      'SELECT id, name, description, image_path FROM cocktails WHERE id = ? AND enabled = 1',
      [cocktailId]
    );
    if (cocktailRows.length === 0) {
      res.status(404).json({ error: 'Cocktail not found.' });
      return;
    }
    const steps = await getStepsForCocktail(cocktailId);
    res.json({
      ...formatCocktailRow(cocktailRows[0]),
      steps
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to load cocktail.' });
  }
});

app.post('/api/cocktails/:id/start', async (req, res) => {
  const cocktailId = Number(req.params.id);
  if (Number.isNaN(cocktailId)) {
    res.status(400).json({ error: 'Invalid cocktail id.' });
    return;
  }

  try {
    await ensureSingleJob();

    if (useMock) {
      const jobId = mockState.jobId + 1;
      mockState.jobId = jobId;
      mockState.activeJobId = jobId;
      mockState.jobs.set(jobId, {
        id: jobId,
        cocktail_id: cocktailId,
        status: 'queued',
        progress: 0,
        message: 'Queued',
        started_at: new Date()
      });
      runJob(jobId, cocktailId);
      res.json({ job_id: jobId });
      return;
    }

    const [result] = await pool.query(
      'INSERT INTO jobs (cocktail_id, status, progress, message, started_at) VALUES (?, ?, ?, ?, ?)',
      [cocktailId, 'queued', 0, 'Queued', new Date()]
    );
    const jobId = result.insertId;
    runJob(jobId, cocktailId);
    res.json({ job_id: jobId });
  } catch (error) {
    res.status(error.status || 500).json({ error: error.message || 'Unable to start job.' });
  }
});

app.get('/api/jobs/:job_id', async (req, res) => {
  const jobId = Number(req.params.job_id);
  if (Number.isNaN(jobId)) {
    res.status(400).json({ error: 'Invalid job id.' });
    return;
  }

  try {
    const job = await getJobStatus(jobId);
    if (!job) {
      res.status(404).json({ error: 'Job not found.' });
      return;
    }
    res.json({
      job_id: job.id,
      status: job.status,
      progress: job.progress,
      message: job.message
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to load job.' });
  }
});

app.post('/api/jobs/:job_id/cancel', async (req, res) => {
  const jobId = Number(req.params.job_id);
  if (Number.isNaN(jobId)) {
    res.status(400).json({ error: 'Invalid job id.' });
    return;
  }

  try {
    const job = await getJobStatus(jobId);
    if (!job) {
      res.status(404).json({ error: 'Job not found.' });
      return;
    }
    await updateJobFields(jobId, {
      status: 'canceled',
      message: 'Canceled by user',
      finished_at: new Date()
    });
    res.json({ status: 'canceled' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to cancel job.' });
  }
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(port, () => {
  console.log(`Cocktail UI running on port ${port}. Mock mode: ${useMock}`);
});
