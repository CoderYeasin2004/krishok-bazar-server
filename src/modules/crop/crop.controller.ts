import type{ Request, Response } from "express";


 const getAllCrops = async(req: Request, res: Response) => {
    res.send({message: 'mango, litchi, banana'})
}

export { getAllCrops }