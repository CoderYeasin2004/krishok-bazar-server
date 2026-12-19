import express, { type Request, type Response } from 'express';
import {getAllCrops} from './crop.controller.ts';
export const cropRouter = express.Router();

cropRouter.get('/', getAllCrops);


// mount the router on an app