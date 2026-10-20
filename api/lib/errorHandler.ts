export const asyncHandler = (fn: (req: Request, res: Response) => Promise<any>) =>
  (req: Request, res: Response, next: (err?: any) => void) =>
    Promise.resolve(fn(req, res)).catch(next);
