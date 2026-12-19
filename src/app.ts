import express, { type Express, type Request, type Response } from 'express';
import { cropRouter } from './modules/crop/crop.route.ts';
import router from './routes/index.ts';

const app: Express = express();

app.use('/api/v1', router)


app.get('/', (req: Request, res: Response) => {
  res.send('krishok bazar is open!');
});




export default app;